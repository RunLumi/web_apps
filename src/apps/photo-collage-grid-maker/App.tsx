import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconArrowsShuffle,
  IconCheck,
  IconDownload,
  IconFlipHorizontal,
  IconInfoCircle,
  IconLayoutGrid,
  IconPalette,
  IconPhoto,
  IconPhotoUp,
  IconRefresh,
  IconRotateClockwise2,
  IconShieldCheck,
  IconSparkles,
  IconTypography,
  IconUpload,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  ACCEPTED_PHOTO_EXTENSIONS,
  ACCEPTED_PHOTO_MIMES,
  ASPECT_PRESETS,
  BACKGROUND_PRESETS,
  buildCaptionFontCss,
  buildCollageFilename,
  CAPTION_FONTS,
  computeCellImageDrawRect,
  computeCellPixelRects,
  computeExportDimensions,
  computeLayoutMetricsSummary,
  computeScaledMetrics,
  createInitialTransforms,
  DEFAULT_CELL_TRANSFORM,
  DEFAULT_CUSTOM_BG_HEX,
  DEFAULT_QUALITY_PCT,
  DEFAULT_STYLE_SETTINGS,
  EXPORT_FORMATS,
  EXPORT_LONG_EDGES,
  findCellAtPoint,
  formatPanDeltaFromDrag,
  getAspectPreset,
  getBackgroundPreset,
  getCollageLayout,
  getLayoutsByCount,
  isDarkHexColor,
  isValidHexColor,
  MAX_CAPTION_LENGTH,
  MAX_GAP_PX,
  MAX_PADDING_PX,
  MAX_PAN,
  MAX_PHOTOS,
  MAX_QUALITY_PCT,
  MAX_RADIUS_PX,
  MAX_ZOOM,
  MIN_GAP_PX,
  MIN_PADDING_PX,
  MIN_PAN,
  MIN_QUALITY_PCT,
  MIN_RADIUS_PX,
  MIN_ZOOM,
  normalizeHexColor,
  rotateNext,
  shuffleIndices,
  swapArrayItems,
  validateImageFileMeta,
  type AspectRatioId,
  type BackgroundPresetId,
  type CaptionFontId,
  type CellTransform,
  type CollageLayout,
  type ExportFormat,
  type ExportLongEdge,
  type LayoutId,
  type PixelRect,
} from './collage';

type PhotoSlot = {
  id: string;
  labelKey?: string;
  customName?: string;
  width: number;
  height: number;
  source: HTMLCanvasElement | HTMLImageElement;
  thumbUrl: string;
  objectUrl: string;
  isDemo: boolean;
};

type DragState = {
  active: boolean;
  cellIndex: number;
  pointerId: number;
  startX: number;
  startY: number;
  startPanX: number;
  startPanY: number;
  maxOffsetX: number;
  maxOffsetY: number;
  canvasScaleX: number;
  canvasScaleY: number;
};

const DEMO_SIZE = 900;
const PREVIEW_MAX_EDGE = 960;

const PHOTO_COUNTS: readonly (2 | 3 | 4 | 5 | 6)[] = [2, 3, 4, 5, 6];

const LAYOUT_LABEL_KEYS: Record<LayoutId, string> = {
  'two-side-by-side': 'layoutTwoSideBySide',
  'two-top-bottom': 'layoutTwoTopBottom',
  'two-offset': 'layoutTwoOffset',
  'three-hero-left': 'layoutThreeHeroLeft',
  'three-hero-top': 'layoutThreeHeroTop',
  'three-columns': 'layoutThreeColumns',
  'four-grid-2x2': 'layoutFourGrid2x2',
  'four-bento': 'layoutFourBento',
  'four-hero-left-3': 'layoutFourHeroLeft3',
  'four-strips': 'layoutFourStrips',
  'five-center-hero': 'layoutFiveCenterHero',
  'five-magazine': 'layoutFiveMagazine',
  'six-grid-3x2': 'layoutSixGrid3x2',
  'six-grid-2x3': 'layoutSixGrid2x3',
};

const ASPECT_LABEL_KEYS: Record<AspectRatioId, string> = {
  '1:1': 'ratioSquare',
  '4:5': 'ratioPortrait',
  '16:9': 'ratioLandscape',
  '9:16': 'ratioStory',
  '3:2': 'ratioPrint',
  '1200x630': 'ratioSocial',
};

const BG_LABEL_KEYS: Record<BackgroundPresetId, string> = {
  'gallery-white': 'bgGalleryWhite',
  'warm-linen': 'bgWarmLinen',
  obsidian: 'bgObsidian',
  'slate-mist': 'bgSlateMist',
  'sand-sunset': 'bgSandSunset',
  'nordic-dusk': 'bgNordicDusk',
  'sage-studio': 'bgSageStudio',
  'rose-paper': 'bgRosePaper',
  custom: 'bgCustom',
};

const FONT_LABEL_KEYS: Record<CaptionFontId, string> = {
  serif: 'fontSerif',
  sans: 'fontSans',
  mono: 'fontMono',
};

const FORMAT_LABEL_KEYS: Record<ExportFormat, string> = {
  'image/png': 'formatPng',
  'image/jpeg': 'formatJpeg',
  'image/webp': 'formatWebp',
};

function formatPercent(lang: AppProps['lang'], fraction: number): string {
  try {
    return new Intl.NumberFormat(lang, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(fraction);
  } catch {
    return `${(fraction * 100).toFixed(1)}%`;
  }
}

function addSubtleGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  alpha = 0.045,
): void {
  const tile = 128;
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = tile;
  grainCanvas.height = tile;
  const gCtx = grainCanvas.getContext('2d');
  if (!gCtx) return;

  const img = gCtx.createImageData(tile, tile);
  let state = seed * 9301 + 49297;
  for (let i = 0; i < img.data.length; i += 4) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const v = (state >>> 24) & 0xff;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = Math.round(alpha * 255);
  }
  gCtx.putImageData(img, 0, 0);
  const pattern = ctx.createPattern(grainCanvas, 'repeat');
  if (!pattern) return;
  ctx.save();
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function makeThumbDataUrl(source: HTMLCanvasElement | HTMLImageElement, maxEdge = 128): string {
  const sw = source instanceof HTMLCanvasElement ? source.width : source.naturalWidth || 1;
  const sh = source instanceof HTMLCanvasElement ? source.height : source.naturalHeight || 1;
  const scale = Math.min(1, maxEdge / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * scale));
  c.height = Math.max(1, Math.round(sh * scale));
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(source, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.72);
}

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

function createDemoTerracottaArch(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = DEMO_SIZE;
  c.height = DEMO_SIZE;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const s = DEMO_SIZE;
  const sky = ctx.createLinearGradient(0, 0, 0, s);
  sky.addColorStop(0, '#D9C3B0');
  sky.addColorStop(0.55, '#E9D6C5');
  sky.addColorStop(1, '#F3E5D8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, s, s);

  // Inner courtyard warm wall
  const inner = ctx.createLinearGradient(0, s * 0.16, s, s);
  inner.addColorStop(0, '#C46F4B');
  inner.addColorStop(0.55, '#B15A39');
  inner.addColorStop(1, '#7D3B26');
  ctx.fillStyle = inner;
  ctx.fillRect(0, s * 0.08, s, s * 0.92);

  // Arch cutout showing pale afternoon sky
  const ax = s * 0.5;
  const archW = s * 0.48;
  const springY = s * 0.43;
  const archSky = ctx.createLinearGradient(ax, s * 0.18, ax, s * 0.88);
  archSky.addColorStop(0, '#6B8CA6');
  archSky.addColorStop(0.55, '#BDD0DA');
  archSky.addColorStop(1, '#F5E7D2');
  ctx.fillStyle = archSky;
  ctx.beginPath();
  ctx.moveTo(ax - archW / 2, s * 0.92);
  ctx.lineTo(ax - archW / 2, springY);
  ctx.arc(ax, springY, archW / 2, Math.PI, 0, false);
  ctx.lineTo(ax + archW / 2, s * 0.92);
  ctx.closePath();
  ctx.fill();

  // Architectural inner wall depth
  ctx.fillStyle = '#E8BE9F';
  ctx.beginPath();
  ctx.moveTo(ax - archW / 2, s * 0.92);
  ctx.lineTo(ax - archW / 2, springY);
  ctx.arc(ax, springY, archW / 2, Math.PI, Math.PI * 1.48, false);
  ctx.lineTo(ax - archW * 0.18, s * 0.92);
  ctx.closePath();
  ctx.fill();

  // Floor plane & crisp diagonal shadow
  ctx.fillStyle = '#E6D4C2';
  ctx.fillRect(0, s * 0.82, s, s * 0.18);
  ctx.fillStyle = 'rgba(65, 30, 18, 0.28)';
  ctx.beginPath();
  ctx.moveTo(0, s * 0.62);
  ctx.lineTo(s * 0.62, s);
  ctx.lineTo(0, s);
  ctx.closePath();
  ctx.fill();

  addSubtleGrain(ctx, s, s, 11, 0.042);
  return c;
}

function createDemoCoastalHorizon(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = DEMO_SIZE;
  c.height = DEMO_SIZE;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const s = DEMO_SIZE;
  const horizonY = s * 0.57;

  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, '#1D3551');
  sky.addColorStop(0.42, '#4A6E8C');
  sky.addColorStop(0.78, '#D7B09E');
  sky.addColorStop(1, '#F7D7B2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, s, horizonY + 2);

  // Soft low sun disc
  const sunX = s * 0.64;
  const sunY = horizonY - s * 0.11;
  const halo = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, s * 0.34);
  halo.addColorStop(0, 'rgba(255, 244, 218, 0.95)');
  halo.addColorStop(0.22, 'rgba(255, 224, 178, 0.45)');
  halo.addColorStop(1, 'rgba(255, 224, 178, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, s, horizonY + 20);

  ctx.fillStyle = '#FFF3D9';
  ctx.beginPath();
  ctx.arc(sunX, sunY, s * 0.075, 0, Math.PI * 2);
  ctx.fill();

  // Distant headland silhouette
  ctx.fillStyle = '#334D66';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.quadraticCurveTo(s * 0.16, horizonY - s * 0.09, s * 0.38, horizonY - s * 0.025);
  ctx.lineTo(s * 0.46, horizonY);
  ctx.closePath();
  ctx.fill();

  // Sea plane
  const sea = ctx.createLinearGradient(0, horizonY, 0, s);
  sea.addColorStop(0, '#8A9AA8');
  sea.addColorStop(0.22, '#355670');
  sea.addColorStop(0.68, '#1B3448');
  sea.addColorStop(1, '#0F202E');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizonY, s, s - horizonY);

  // Subtle vertical sun shimmer stripes
  for (let i = 0; i < 34; i++) {
    const t = i / 33;
    const y = horizonY + 8 + Math.pow(t, 1.38) * (s - horizonY - 24);
    const w = s * (0.04 + 0.19 * Math.abs(Math.sin(i * 1.4)));
    ctx.fillStyle = `rgba(255, 232, 194, ${(0.42 * (1 - t * 0.72)).toFixed(3)})`;
    ctx.fillRect(sunX - w / 2 + Math.sin(i * 2.1) * 14, y, w, 2 + t * 2.2);
  }

  addSubtleGrain(ctx, s, s, 23, 0.04);
  return c;
}

function createDemoBotanicalStudy(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = DEMO_SIZE;
  c.height = DEMO_SIZE;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const s = DEMO_SIZE;
  const bg = ctx.createLinearGradient(0, 0, s, s);
  bg.addColorStop(0, '#EAE7DF');
  bg.addColorStop(0.6, '#D9DDD3');
  bg.addColorStop(1, '#C1CCC1');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);

  // Soft sunlight diagonal band
  ctx.fillStyle = 'rgba(255, 252, 240, 0.42)';
  ctx.beginPath();
  ctx.moveTo(s * 0.2, 0);
  ctx.lineTo(s * 0.78, 0);
  ctx.lineTo(s, s * 0.72);
  ctx.lineTo(s * 0.36, s);
  ctx.closePath();
  ctx.fill();

  const drawLeaf = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    angle: number,
    fill: string,
    veinColor: string,
  ): void => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.bezierCurveTo(rx * 1.15, ry * 0.35, rx * 1.05, -ry * 0.55, 0, -ry);
    ctx.bezierCurveTo(-rx * 1.05, -ry * 0.55, -rx * 1.15, ry * 0.35, 0, ry);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = veinColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, ry * 0.92);
    ctx.lineTo(0, -ry * 0.85);
    for (let i = -3; i <= 3; i++) {
      const y = i * ry * 0.2;
      ctx.moveTo(0, y + 18);
      ctx.lineTo(rx * 0.65, y - 16);
      ctx.moveTo(0, y + 18);
      ctx.lineTo(-rx * 0.65, y - 16);
    }
    ctx.stroke();
    ctx.restore();
  };

  // Shadow foliage
  drawLeaf(s * 0.68, s * 0.62, s * 0.2, s * 0.34, 0.45, 'rgba(62, 86, 68, 0.16)', 'rgba(255,255,255,0)');
  // Primary botanical fronds
  drawLeaf(s * 0.34, s * 0.66, s * 0.19, s * 0.34, -0.34, '#4C6B55', 'rgba(220, 232, 220, 0.45)');
  drawLeaf(s * 0.66, s * 0.48, s * 0.18, s * 0.32, 0.42, '#2F4A3B', 'rgba(182, 206, 188, 0.35)');
  drawLeaf(s * 0.52, s * 0.28, s * 0.12, s * 0.21, 0.08, '#7A9980', 'rgba(235, 244, 235, 0.42)');

  addSubtleGrain(ctx, s, s, 37, 0.045);
  return c;
}

function createDemoNordicGlass(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = DEMO_SIZE;
  c.height = DEMO_SIZE;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const s = DEMO_SIZE;
  const sky = ctx.createLinearGradient(0, 0, s, s);
  sky.addColorStop(0, '#1D293B');
  sky.addColorStop(0.5, '#3E5B79');
  sky.addColorStop(1, '#A4B8C9');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, s, s);

  // Geometric glass monolith facade
  const left = s * 0.18;
  const facadeW = s * 0.68;
  const facadeTop = s * 0.14;
  const facade = ctx.createLinearGradient(left, facadeTop, left + facadeW, s);
  facade.addColorStop(0, '#1C2B3A');
  facade.addColorStop(0.55, '#344F68');
  facade.addColorStop(1, '#6C87A1');
  ctx.fillStyle = facade;
  ctx.fillRect(left, facadeTop, facadeW, s - facadeTop);

  // Window grid rhythm
  const cols = 5;
  const rows = 8;
  const pad = 16;
  const cellW = (facadeW - pad * (cols + 1)) / cols;
  const cellH = (s - facadeTop - pad * (rows + 1)) / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const wx = left + pad + col * (cellW + pad);
      const wy = facadeTop + pad + r * (cellH + pad);
      const tint = (r * 7 + col * 3) % 5;
      ctx.fillStyle =
        tint === 0
          ? 'rgba(218, 232, 245, 0.56)'
          : tint === 1
            ? 'rgba(130, 165, 196, 0.34)'
            : 'rgba(20, 34, 48, 0.45)';
      ctx.fillRect(wx, wy, cellW, cellH);
    }
  }

  // Diagonal sky reflection across facade
  ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
  ctx.beginPath();
  ctx.moveTo(left, facadeTop + s * 0.24);
  ctx.lineTo(left + facadeW, facadeTop);
  ctx.lineTo(left + facadeW, facadeTop + s * 0.26);
  ctx.lineTo(left, facadeTop + s * 0.52);
  ctx.closePath();
  ctx.fill();

  addSubtleGrain(ctx, s, s, 53, 0.038);
  return c;
}

function createDemoAlpineMist(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = DEMO_SIZE;
  c.height = DEMO_SIZE;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const s = DEMO_SIZE;
  const sky = ctx.createLinearGradient(0, 0, 0, s);
  sky.addColorStop(0, '#CFD9E2');
  sky.addColorStop(0.42, '#EAEFF3');
  sky.addColorStop(1, '#F6F4F0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, s, s);

  // Soft pale moon / morning sun
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(s * 0.32, s * 0.28, s * 0.085, 0, Math.PI * 2);
  ctx.fill();

  const ridges: { points: [number, number][]; top: string; bottom: string }[] = [
    {
      points: [
        [0, 0.56],
        [0.2, 0.4],
        [0.39, 0.52],
        [0.64, 0.33],
        [0.86, 0.48],
        [1, 0.42],
      ],
      top: '#95A7B8',
      bottom: '#DAE2E9',
    },
    {
      points: [
        [0, 0.68],
        [0.18, 0.52],
        [0.44, 0.64],
        [0.72, 0.46],
        [1, 0.61],
      ],
      top: '#607488',
      bottom: '#C3CFD9',
    },
    {
      points: [
        [0, 0.78],
        [0.28, 0.62],
        [0.54, 0.74],
        [0.82, 0.58],
        [1, 0.72],
      ],
      top: '#324457',
      bottom: '#7C8E9E',
    },
    {
      points: [
        [0, 0.88],
        [0.35, 0.77],
        [0.66, 0.86],
        [1, 0.79],
      ],
      top: '#182430',
      bottom: '#2C3B4B',
    },
  ];

  for (const ridge of ridges) {
    const grad = ctx.createLinearGradient(0, s * 0.35, 0, s);
    grad.addColorStop(0, ridge.top);
    grad.addColorStop(1, ridge.bottom);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, s);
    for (const [px, py] of ridge.points) {
      ctx.lineTo(px * s, py * s);
    }
    ctx.lineTo(s, s);
    ctx.closePath();
    ctx.fill();
  }

  addSubtleGrain(ctx, s, s, 67, 0.044);
  return c;
}

function createDemoDesertDunes(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = DEMO_SIZE;
  c.height = DEMO_SIZE;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const s = DEMO_SIZE;
  const sky = ctx.createLinearGradient(0, 0, 0, s * 0.56);
  sky.addColorStop(0, '#5E7C94');
  sky.addColorStop(0.55, '#CBB8A6');
  sky.addColorStop(1, '#F2D6B8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, s, s * 0.6);

  // Back sunlit dune
  const dune1 = ctx.createLinearGradient(0, s * 0.42, s, s * 0.76);
  dune1.addColorStop(0, '#F0CAA0');
  dune1.addColorStop(1, '#D39767');
  ctx.fillStyle = dune1;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.55);
  ctx.bezierCurveTo(s * 0.28, s * 0.4, s * 0.58, s * 0.58, s, s * 0.45);
  ctx.lineTo(s, s);
  ctx.lineTo(0, s);
  ctx.closePath();
  ctx.fill();

  // Foreground dramatic S-curve ridge
  const dune2Lit = ctx.createLinearGradient(0, s * 0.52, s * 0.7, s);
  dune2Lit.addColorStop(0, '#E8BA88');
  dune2Lit.addColorStop(1, '#C98350');
  ctx.fillStyle = dune2Lit;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.72);
  ctx.bezierCurveTo(s * 0.34, s * 0.5, s * 0.58, s * 0.74, s, s * 0.58);
  ctx.lineTo(s, s);
  ctx.lineTo(0, s);
  ctx.closePath();
  ctx.fill();

  // Deep shadow face along ridge curve
  const duneShadow = ctx.createLinearGradient(s * 0.15, s * 0.55, s * 0.85, s);
  duneShadow.addColorStop(0, '#9B562F');
  duneShadow.addColorStop(1, '#5E3018');
  ctx.fillStyle = duneShadow;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.72);
  ctx.bezierCurveTo(s * 0.24, s * 0.65, s * 0.46, s * 0.88, s * 0.78, s);
  ctx.lineTo(0, s);
  ctx.closePath();
  ctx.fill();

  addSubtleGrain(ctx, s, s, 89, 0.046);
  return c;
}

function buildDemoSlots(): PhotoSlot[] {
  const builders: { fn: () => HTMLCanvasElement; key: string }[] = [
    { fn: createDemoTerracottaArch, key: 'demoPhoto1' },
    { fn: createDemoCoastalHorizon, key: 'demoPhoto2' },
    { fn: createDemoBotanicalStudy, key: 'demoPhoto3' },
    { fn: createDemoNordicGlass, key: 'demoPhoto4' },
    { fn: createDemoAlpineMist, key: 'demoPhoto5' },
    { fn: createDemoDesertDunes, key: 'demoPhoto6' },
  ];
  return builders.map((item, idx) => {
    const canvas = item.fn();
    return {
      id: `demo-${idx + 1}`,
      labelKey: item.key,
      width: DEMO_SIZE,
      height: DEMO_SIZE,
      source: canvas,
      thumbUrl: makeThumbDataUrl(canvas),
      objectUrl: '',
      isDemo: true,
    };
  });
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

function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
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

function triggerDownload(blob: Blob, filename: string): void {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(href), 20000);
}

function renderCollageToCanvas(
  canvas: HTMLCanvasElement,
  targetWidth: number,
  targetHeight: number,
  layout: CollageLayout,
  slots: readonly PhotoSlot[],
  transforms: readonly CellTransform[],
  options: {
    paddingPx: number;
    gapPx: number;
    radiusPx: number;
    backgroundPreset: BackgroundPresetId;
    customBgHex: string;
    showCellBorder: boolean;
    showCaptionBar: boolean;
    captionTitle: string;
    captionDate: string;
    captionFont: CaptionFontId;
    selectedCellIndex?: number;
    swapSourceIndex?: number | null;
    drawSelectionOverlay?: boolean;
  },
): PixelRect[] {
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  const scaled = computeScaledMetrics(
    targetWidth,
    targetHeight,
    options.paddingPx,
    options.gapPx,
    options.radiusPx,
    options.showCaptionBar,
  );

  // Fill background (solid or curated linear gradient)
  let isDarkBg = false;
  if (options.backgroundPreset === 'custom') {
    const hex = normalizeHexColor(options.customBgHex, DEFAULT_CUSTOM_BG_HEX);
    isDarkBg = isDarkHexColor(hex);
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  } else {
    const preset = getBackgroundPreset(options.backgroundPreset);
    isDarkBg = preset.isDark;
    if (preset.kind === 'gradient') {
      const grad = ctx.createLinearGradient(0, 0, targetWidth, targetHeight);
      grad.addColorStop(0, preset.startHex);
      grad.addColorStop(1, preset.endHex);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = preset.startHex;
    }
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  }

  const rects = computeCellPixelRects(
    targetWidth,
    targetHeight,
    scaled.paddingPx,
    scaled.gapPx,
    scaled.captionBarHeightPx,
    layout,
  );

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  rects.forEach((rect, idx) => {
    const slot = slots[idx % Math.max(1, slots.length)];
    const transform = transforms[idx] ?? DEFAULT_CELL_TRANSFORM;

    ctx.save();
    drawRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, scaled.radiusPx);
    ctx.clip();

    if (slot) {
      const plan = computeCellImageDrawRect(rect, slot.width, slot.height, transform);
      ctx.save();
      ctx.translate(plan.centerX, plan.centerY);
      if (transform.flipH) ctx.scale(-1, 1);
      if (transform.rotationDeg !== 0) {
        ctx.rotate((transform.rotationDeg * Math.PI) / 180);
      }
      ctx.drawImage(
        slot.source,
        -plan.rawDrawWidth / 2,
        -plan.rawDrawHeight / 2,
        plan.rawDrawWidth,
        plan.rawDrawHeight,
      );
      ctx.restore();
    } else {
      ctx.fillStyle = isDarkBg ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    }

    ctx.restore();

    if (options.showCellBorder) {
      ctx.save();
      drawRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, scaled.radiusPx);
      ctx.lineWidth = scaled.borderWidthPx;
      ctx.strokeStyle = isDarkBg ? 'rgba(255, 255, 255, 0.22)' : 'rgba(15, 23, 42, 0.14)';
      ctx.stroke();
      ctx.restore();
    }

    // Selection overlay strictly for interactive live preview (never rendered on export)
    if (options.drawSelectionOverlay) {
      const isSelected = options.selectedCellIndex === idx;
      const isSwapSource = options.swapSourceIndex === idx;
      if (isSelected || isSwapSource) {
        ctx.save();
        drawRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, scaled.radiusPx);
        ctx.lineWidth = Math.max(2.5, scaled.scale * 3.5);
        ctx.strokeStyle = isSwapSource ? '#f59e0b' : '#2563eb';
        if (isSwapSource) {
          ctx.setLineDash([10, 6]);
        }
        ctx.stroke();
        ctx.restore();
      }
    }
  });

  // Optional bottom editorial caption bar
  if (options.showCaptionBar && scaled.captionBarHeightPx > 0) {
    const barTop = targetHeight - scaled.captionBarHeightPx - Math.max(0, scaled.paddingPx * 0.25);
    const midY = barTop + scaled.captionBarHeightPx * 0.5;
    const textColor = isDarkBg ? '#F8FAFC' : '#1E293B';
    const subColor = isDarkBg ? 'rgba(248, 250, 252, 0.68)' : 'rgba(30, 41, 59, 0.62)';
    const title = options.captionTitle.trim();
    const date = options.captionDate.trim();
    const leftX = Math.max(16, scaled.paddingPx);
    const rightX = targetWidth - leftX;

    ctx.save();
    ctx.textBaseline = 'middle';
    if (title) {
      ctx.fillStyle = textColor;
      ctx.font = buildCaptionFontCss(options.captionFont, 26 * scaled.scale, false);
      ctx.textAlign = date ? 'left' : 'center';
      ctx.fillText(title, date ? leftX : targetWidth / 2, midY, Math.max(40, rightX - leftX));
    }
    if (date) {
      ctx.fillStyle = subColor;
      ctx.font = buildCaptionFontCss(
        options.captionFont === 'serif' ? 'mono' : options.captionFont,
        17 * scaled.scale,
        true,
      );
      ctx.textAlign = title ? 'right' : 'center';
      ctx.fillText(date, title ? rightX : targetWidth / 2, midY, Math.max(40, (rightX - leftX) * 0.5));
    }
    ctx.restore();
  }

  return rects;
}

function LayoutMiniSvg({ layout }: { layout: CollageLayout }) {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0 }}
    >
      {layout.cells.map((cell, i) => (
        <rect
          key={i}
          x={cell.x * 28 + 2.6}
          y={cell.y * 28 + 2.6}
          width={Math.max(1, cell.w * 28 - 1.2)}
          height={Math.max(1, cell.h * 28 - 1.2)}
          rx={1.5}
          fill="currentColor"
          opacity={i === 0 ? 0.92 : 0.52}
        />
      ))}
    </svg>
  );
}

export default function App({ lang, ui }: AppProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const singleFileInputRef = useRef<HTMLInputElement | null>(null);
  const batchFileInputRef = useRef<HTMLInputElement | null>(null);
  const slotsRef = useRef<PhotoSlot[]>([]);
  const lastPreviewRectsRef = useRef<PixelRect[]>([]);
  const dragRef = useRef<DragState>({
    active: false,
    cellIndex: -1,
    pointerId: -1,
    startX: 0,
    startY: 0,
    startPanX: 0,
    startPanY: 0,
    maxOffsetX: 0,
    maxOffsetY: 0,
    canvasScaleX: 1,
    canvasScaleY: 1,
  });

  const [slots, setSlots] = useState<PhotoSlot[]>([]);
  const [transforms, setTransforms] = useState<CellTransform[]>(() => createInitialTransforms());

  const [aspectId, setAspectId] = useState<AspectRatioId>(DEFAULT_STYLE_SETTINGS.aspectId);
  const [photoCount, setPhotoCount] = useState<2 | 3 | 4 | 5 | 6>(4);
  const [layoutId, setLayoutId] = useState<LayoutId>(DEFAULT_STYLE_SETTINGS.layoutId);
  const [paddingPx, setPaddingPx] = useState<number>(DEFAULT_STYLE_SETTINGS.paddingPx);
  const [gapPx, setGapPx] = useState<number>(DEFAULT_STYLE_SETTINGS.gapPx);
  const [radiusPx, setRadiusPx] = useState<number>(DEFAULT_STYLE_SETTINGS.radiusPx);
  const [backgroundPreset, setBackgroundPreset] = useState<BackgroundPresetId>(
    DEFAULT_STYLE_SETTINGS.backgroundPreset,
  );
  const [customBgHex, setCustomBgHex] = useState<string>(DEFAULT_STYLE_SETTINGS.customBgHex);
  const [showCellBorder, setShowCellBorder] = useState<boolean>(DEFAULT_STYLE_SETTINGS.showCellBorder);
  const [showCaptionBar, setShowCaptionBar] = useState<boolean>(DEFAULT_STYLE_SETTINGS.showCaptionBar);
  const [captionTitle, setCaptionTitle] = useState<string>(ui.defaultCaptionTitle);
  const [captionDate, setCaptionDate] = useState<string>(ui.defaultCaptionDate);
  const [captionFont, setCaptionFont] = useState<CaptionFontId>(DEFAULT_STYLE_SETTINGS.captionFont);

  const [selectedCell, setSelectedCell] = useState<number>(0);
  const [swapMode, setSwapMode] = useState<boolean>(false);
  const [shuffleSeed, setShuffleSeed] = useState<number>(17);

  const [exportLongEdge, setExportLongEdge] = useState<ExportLongEdge>(2000);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('image/jpeg');
  const [qualityPct, setQualityPct] = useState<number>(DEFAULT_QUALITY_PCT);

  const [alertMessage, setAlertMessage] = useState<string>('');
  const [exportStatus, setExportStatus] = useState<'idle' | 'working' | 'done'>('idle');
  const [lastExportName, setLastExportName] = useState<string>('');

  slotsRef.current = slots;

  const activeLayout = useMemo(() => getCollageLayout(layoutId), [layoutId]);
  const layoutsForCount = useMemo(() => getLayoutsByCount(photoCount), [photoCount]);
  const activeAspect = useMemo(() => getAspectPreset(aspectId), [aspectId]);
  const customHexValid = isValidHexColor(customBgHex);

  const exportDims = useMemo(
    () => computeExportDimensions(aspectId, exportLongEdge),
    [aspectId, exportLongEdge],
  );
  const previewDims = useMemo(
    () => computeExportDimensions(aspectId, PREVIEW_MAX_EDGE as ExportLongEdge),
    [aspectId],
  );
  const exportScaled = useMemo(
    () =>
      computeScaledMetrics(
        exportDims.width,
        exportDims.height,
        paddingPx,
        gapPx,
        radiusPx,
        showCaptionBar,
      ),
    [exportDims.width, exportDims.height, paddingPx, gapPx, radiusPx, showCaptionBar],
  );
  const exportRects = useMemo(
    () =>
      computeCellPixelRects(
        exportDims.width,
        exportDims.height,
        exportScaled.paddingPx,
        exportScaled.gapPx,
        exportScaled.captionBarHeightPx,
        activeLayout,
      ),
    [
      exportDims.width,
      exportDims.height,
      exportScaled.paddingPx,
      exportScaled.gapPx,
      exportScaled.captionBarHeightPx,
      activeLayout,
    ],
  );
  const summary = useMemo(
    () =>
      computeLayoutMetricsSummary(
        exportRects,
        exportDims.width,
        exportDims.height,
        exportScaled.paddingPx,
        exportScaled.captionBarHeightPx,
      ),
    [
      exportRects,
      exportDims.width,
      exportDims.height,
      exportScaled.paddingPx,
      exportScaled.captionBarHeightPx,
    ],
  );
  const outputFilename = useMemo(
    () => buildCollageFilename(layoutId, aspectId, exportLongEdge, exportFormat),
    [layoutId, aspectId, exportLongEdge, exportFormat],
  );

  // Initialize built-in editorial demo photo set immediately (zero upload needed)
  useEffect(() => {
    setSlots(buildDemoSlots());
    return () => {
      for (const s of slotsRef.current) {
        if (s.objectUrl) URL.revokeObjectURL(s.objectUrl);
      }
    };
  }, []);

  // Clamp selected cell if layout shrinks
  useEffect(() => {
    if (selectedCell >= activeLayout.photoCount) {
      setSelectedCell(0);
    }
  }, [activeLayout.photoCount, selectedCell]);

  // Redraw live preview canvas whenever any control changes
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || slots.length === 0) return;

    const rects = renderCollageToCanvas(
      canvas,
      previewDims.width,
      previewDims.height,
      activeLayout,
      slots,
      transforms,
      {
        paddingPx,
        gapPx,
        radiusPx,
        backgroundPreset,
        customBgHex,
        showCellBorder,
        showCaptionBar,
        captionTitle,
        captionDate,
        captionFont,
        selectedCellIndex: selectedCell,
        swapSourceIndex: swapMode ? selectedCell : null,
        drawSelectionOverlay: true,
      },
    );
    lastPreviewRectsRef.current = rects;
  }, [
    slots,
    transforms,
    previewDims.width,
    previewDims.height,
    activeLayout,
    paddingPx,
    gapPx,
    radiusPx,
    backgroundPreset,
    customBgHex,
    showCellBorder,
    showCaptionBar,
    captionTitle,
    captionDate,
    captionFont,
    selectedCell,
    swapMode,
  ]);

  const handlePhotoCountChange = useCallback(
    (count: 2 | 3 | 4 | 5 | 6) => {
      setPhotoCount(count);
      const group = getLayoutsByCount(count);
      if (group.length > 0 && !group.some((l) => l.id === layoutId)) {
        setLayoutId(group[0].id);
      }
      setSwapMode(false);
    },
    [layoutId],
  );

  const handleRestoreDemo = useCallback(() => {
    for (const s of slotsRef.current) {
      if (s.objectUrl) URL.revokeObjectURL(s.objectUrl);
    }
    setSlots(buildDemoSlots());
    setTransforms(createInitialTransforms());
    setSelectedCell(0);
    setSwapMode(false);
    setAlertMessage('');
    setExportStatus('idle');
  }, []);

  const handleResetAll = useCallback(() => {
    setAspectId(DEFAULT_STYLE_SETTINGS.aspectId);
    setPhotoCount(4);
    setLayoutId(DEFAULT_STYLE_SETTINGS.layoutId);
    setPaddingPx(DEFAULT_STYLE_SETTINGS.paddingPx);
    setGapPx(DEFAULT_STYLE_SETTINGS.gapPx);
    setRadiusPx(DEFAULT_STYLE_SETTINGS.radiusPx);
    setBackgroundPreset(DEFAULT_STYLE_SETTINGS.backgroundPreset);
    setCustomBgHex(DEFAULT_STYLE_SETTINGS.customBgHex);
    setShowCellBorder(DEFAULT_STYLE_SETTINGS.showCellBorder);
    setShowCaptionBar(DEFAULT_STYLE_SETTINGS.showCaptionBar);
    setCaptionTitle(ui.defaultCaptionTitle);
    setCaptionDate(ui.defaultCaptionDate);
    setCaptionFont(DEFAULT_STYLE_SETTINGS.captionFont);
    setTransforms(createInitialTransforms());
    setSwapMode(false);
    setAlertMessage('');
    setExportStatus('idle');
  }, [ui.defaultCaptionDate, ui.defaultCaptionTitle]);

  const updateSelectedTransform = useCallback(
    (updater: (prev: CellTransform) => CellTransform) => {
      setTransforms((prev) =>
        prev.map((item, idx) => (idx === selectedCell ? updater(item) : item)),
      );
    },
    [selectedCell],
  );

  const handleSwapCells = useCallback((idxA: number, idxB: number) => {
    if (idxA === idxB) return;
    setSlots((prev) => swapArrayItems(prev, idxA, idxB));
    setTransforms((prev) => swapArrayItems(prev, idxA, idxB));
    setSelectedCell(idxB);
    setSwapMode(false);
  }, []);

  const handleShuffle = useCallback(() => {
    const count = activeLayout.photoCount;
    const nextSeed = shuffleSeed + 31;
    setShuffleSeed(nextSeed);
    const perm = shuffleIndices(count, nextSeed);
    setSlots((prev) => {
      const next = prev.slice();
      for (let i = 0; i < count; i++) {
        next[i] = prev[perm[i]];
      }
      return next;
    });
    setTransforms((prev) => {
      const next = prev.slice();
      for (let i = 0; i < count; i++) {
        next[i] = prev[perm[i]];
      }
      return next;
    });
    setSwapMode(false);
  }, [activeLayout.photoCount, shuffleSeed]);

  const handleCellClick = useCallback(
    (idx: number) => {
      if (swapMode && idx !== selectedCell) {
        handleSwapCells(selectedCell, idx);
      } else {
        setSelectedCell(idx);
      }
    },
    [swapMode, selectedCell, handleSwapCells],
  );

  const handleReplaceSingleFile = useCallback(
    async (file: File | null) => {
      if (!file) return;
      setAlertMessage('');
      const check = validateImageFileMeta(file.name, file.type, file.size);
      if (!check.ok) {
        if (check.error === 'empty') setAlertMessage(ui.errorFileEmpty);
        else if (check.error === 'too_large') setAlertMessage(ui.errorFileTooLarge);
        else setAlertMessage(ui.errorFileType);
        return;
      }
      try {
        const loaded = await loadImageFile(file);
        const newSlot: PhotoSlot = {
          id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          customName: file.name,
          width: loaded.img.naturalWidth || 1000,
          height: loaded.img.naturalHeight || 1000,
          source: loaded.img,
          thumbUrl: makeThumbDataUrl(loaded.img),
          objectUrl: loaded.objectUrl,
          isDemo: false,
        };
        setSlots((prev) => {
          const old = prev[selectedCell];
          if (old?.objectUrl) URL.revokeObjectURL(old.objectUrl);
          return prev.map((item, idx) => (idx === selectedCell ? newSlot : item));
        });
        setTransforms((prev) =>
          prev.map((t, idx) => (idx === selectedCell ? { ...DEFAULT_CELL_TRANSFORM } : t)),
        );
      } catch {
        setAlertMessage(ui.errorFileDecode);
      }
    },
    [selectedCell, ui.errorFileDecode, ui.errorFileEmpty, ui.errorFileTooLarge, ui.errorFileType],
  );

  const handleBatchUpload = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).slice(0, MAX_PHOTOS);
      if (files.length === 0) return;
      setAlertMessage('');
      const loadedSlots: PhotoSlot[] = [];
      let firstError = '';

      for (const file of files) {
        const check = validateImageFileMeta(file.name, file.type, file.size);
        if (!check.ok) {
          if (!firstError) {
            if (check.error === 'empty') firstError = ui.errorFileEmpty;
            else if (check.error === 'too_large') firstError = ui.errorFileTooLarge;
            else firstError = ui.errorFileType;
          }
          continue;
        }
        try {
          const loaded = await loadImageFile(file);
          loadedSlots.push({
            id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            customName: file.name,
            width: loaded.img.naturalWidth || 1000,
            height: loaded.img.naturalHeight || 1000,
            source: loaded.img,
            thumbUrl: makeThumbDataUrl(loaded.img),
            objectUrl: loaded.objectUrl,
            isDemo: false,
          });
        } catch {
          if (!firstError) firstError = ui.errorFileDecode;
        }
      }

      if (loadedSlots.length > 0) {
        setSlots((prev) => {
          const next = prev.slice();
          for (let i = 0; i < loadedSlots.length && i < MAX_PHOTOS; i++) {
            if (next[i]?.objectUrl) URL.revokeObjectURL(next[i].objectUrl);
            next[i] = loadedSlots[i];
          }
          return next;
        });
        setTransforms((prev) =>
          prev.map((t, i) => (i < loadedSlots.length ? { ...DEFAULT_CELL_TRANSFORM } : t)),
        );
        if (loadedSlots.length >= 2 && loadedSlots.length <= 6) {
          const count = loadedSlots.length as 2 | 3 | 4 | 5 | 6;
          setPhotoCount(count);
          const group = getLayoutsByCount(count);
          if (group.length > 0) setLayoutId(group[0].id);
        }
        setSelectedCell(0);
        setSwapMode(false);
      }

      if (firstError) {
        setAlertMessage(firstError);
      }
    },
    [ui.errorFileDecode, ui.errorFileEmpty, ui.errorFileTooLarge, ui.errorFileType],
  );

  // Pointer drag-to-pan directly on the live collage canvas
  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const x = (e.clientX - rect.left) * scaleX;
      const y = (e.clientY - rect.top) * scaleY;

      const hit = findCellAtPoint(lastPreviewRectsRef.current, x, y);
      if (hit < 0) return;

      if (swapMode && hit !== selectedCell) {
        handleSwapCells(selectedCell, hit);
        return;
      }

      setSelectedCell(hit);
      const cellRect = lastPreviewRectsRef.current[hit];
      const slot = slots[hit];
      const transform = transforms[hit] ?? DEFAULT_CELL_TRANSFORM;
      if (!cellRect || !slot) return;

      const plan = computeCellImageDrawRect(cellRect, slot.width, slot.height, transform);
      canvas.setPointerCapture(e.pointerId);
      dragRef.current = {
        active: true,
        cellIndex: hit,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startPanX: transform.panX,
        startPanY: transform.panY,
        maxOffsetX: plan.maxOffsetX,
        maxOffsetY: plan.maxOffsetY,
        canvasScaleX: scaleX,
        canvasScaleY: scaleY,
      };
    },
    [swapMode, selectedCell, handleSwapCells, slots, transforms],
  );

  const handleCanvasPointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const dx = (e.clientX - drag.startX) * drag.canvasScaleX;
    const dy = (e.clientY - drag.startY) * drag.canvasScaleY;
    const nextPan = formatPanDeltaFromDrag(
      dx,
      dy,
      drag.maxOffsetX,
      drag.maxOffsetY,
      drag.startPanX,
      drag.startPanY,
    );
    setTransforms((prev) =>
      prev.map((item, idx) =>
        idx === drag.cellIndex ? { ...item, panX: nextPan.panX, panY: nextPan.panY } : item,
      ),
    );
  }, []);

  const handleCanvasPointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    dragRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release failures when pointer capture was lost
    }
  }, []);

  const handleExport = useCallback(async () => {
    if (slots.length === 0) return;
    setAlertMessage('');
    setExportStatus('working');
    try {
      const exportCanvas = document.createElement('canvas');
      renderCollageToCanvas(
        exportCanvas,
        exportDims.width,
        exportDims.height,
        activeLayout,
        slots,
        transforms,
        {
          paddingPx,
          gapPx,
          radiusPx,
          backgroundPreset,
          customBgHex,
          showCellBorder,
          showCaptionBar,
          captionTitle,
          captionDate,
          captionFont,
          drawSelectionOverlay: false,
        },
      );
      const blob = await canvasToBlob(exportCanvas, exportFormat, qualityPct);
      triggerDownload(blob, outputFilename);
      setLastExportName(outputFilename);
      setExportStatus('done');
    } catch {
      setAlertMessage(ui.errorExport);
      setExportStatus('idle');
    }
  }, [
    slots,
    exportDims.width,
    exportDims.height,
    activeLayout,
    transforms,
    paddingPx,
    gapPx,
    radiusPx,
    backgroundPreset,
    customBgHex,
    showCellBorder,
    showCaptionBar,
    captionTitle,
    captionDate,
    captionFont,
    exportFormat,
    qualityPct,
    outputFilename,
    ui.errorExport,
  ]);

  const activeTransform = transforms[selectedCell] ?? DEFAULT_CELL_TRANSFORM;
  const activeSlot = slots[selectedCell];
  const activeSlotName = activeSlot
    ? activeSlot.labelKey
      ? ui[activeSlot.labelKey]
      : activeSlot.customName || `${ui.cellLabelPrefix} ${selectedCell + 1}`
    : `${ui.cellLabelPrefix} ${selectedCell + 1}`;

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      {alertMessage && (
        <div
          role="alert"
          className="panel row"
          style={{
            borderColor: '#dc2626',
            background: 'rgba(220, 38, 38, 0.08)',
            color: '#991b1b',
            gap: '0.6rem',
            justifyContent: 'flex-start',
          }}
        >
          <IconAlertTriangle size={18} aria-hidden />
          <span>{alertMessage}</span>
        </div>
      )}

      <div className="split" style={{ alignItems: 'start' }}>
        {/* Controls Column */}
        <div className="stack" style={{ minWidth: 0 }}>
          {/* Photo Count & Layout Picker */}
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconLayoutGrid size={18} aria-hidden />
                {ui.layoutHeading}
              </strong>
              <span className="meta" dir="ltr">
                {activeLayout.photoCount} {ui.photoCountSuffix}
              </span>
            </div>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <span className="meta">{ui.photoCountHeading}</span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                {PHOTO_COUNTS.map((count) => (
                  <button
                    key={count}
                    type="button"
                    className={`btn${photoCount === count ? ' primary' : ''}`}
                    aria-pressed={photoCount === count}
                    onClick={() => handlePhotoCountChange(count)}
                    style={{ minWidth: '2.75rem', justifyContent: 'center' }}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(128px, 1fr))',
                gap: '0.5rem',
              }}
            >
              {layoutsForCount.map((layout) => {
                const selected = layout.id === layoutId;
                return (
                  <button
                    key={layout.id}
                    type="button"
                    className={`btn${selected ? ' primary' : ''}`}
                    aria-pressed={selected}
                    onClick={() => {
                      setLayoutId(layout.id);
                      setSwapMode(false);
                    }}
                    style={{
                      justifyContent: 'flex-start',
                      gap: '0.5rem',
                      padding: '0.45rem 0.6rem',
                      textAlign: 'start',
                      whiteSpace: 'normal',
                      lineHeight: 1.2,
                    }}
                  >
                    <LayoutMiniSvg layout={layout} />
                    <span style={{ fontSize: '0.82rem' }}>{ui[LAYOUT_LABEL_KEYS[layout.id]]}</span>
                  </button>
                );
              })}
            </div>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <span className="meta">{ui.aspectHeading}</span>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))',
                  gap: '0.45rem',
                }}
              >
                {ASPECT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`btn${aspectId === preset.id ? ' primary' : ''}`}
                    aria-pressed={aspectId === preset.id}
                    onClick={() => setAspectId(preset.id)}
                    style={{ justifyContent: 'center', fontSize: '0.82rem', padding: '0.42rem 0.5rem' }}
                  >
                    {ui[ASPECT_LABEL_KEYS[preset.id]]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Frame, Backdrop & Caption Styling */}
          <div className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconPalette size={18} aria-hidden />
              {ui.styleHeading}
            </strong>

            <Range
              label={ui.paddingLabel}
              value={paddingPx}
              min={MIN_PADDING_PX}
              max={MAX_PADDING_PX}
              unit={ui.pxUnit}
              onChange={setPaddingPx}
            />
            <Range
              label={ui.gapLabel}
              value={gapPx}
              min={MIN_GAP_PX}
              max={MAX_GAP_PX}
              unit={ui.pxUnit}
              onChange={setGapPx}
            />
            <Range
              label={ui.radiusLabel}
              value={radiusPx}
              min={MIN_RADIUS_PX}
              max={MAX_RADIUS_PX}
              unit={ui.pxUnit}
              onChange={setRadiusPx}
            />

            <div className="stack" style={{ gap: '0.45rem' }}>
              <span className="meta">{ui.backgroundLabel}</span>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(116px, 1fr))',
                  gap: '0.45rem',
                }}
              >
                {BACKGROUND_PRESETS.map((bg) => {
                  const active = backgroundPreset === bg.id;
                  const swatchCss =
                    bg.kind === 'gradient'
                      ? `linear-gradient(135deg, ${bg.startHex}, ${bg.endHex})`
                      : bg.startHex;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      className={`btn${active ? ' primary' : ''}`}
                      aria-pressed={active}
                      onClick={() => setBackgroundPreset(bg.id)}
                      style={{
                        justifyContent: 'flex-start',
                        gap: '0.45rem',
                        fontSize: '0.8rem',
                        padding: '0.38rem 0.55rem',
                      }}
                    >
                      <span
                        aria-hidden
                        style={{
                          width: '14px',
                          height: '14px',
                          borderRadius: '999px',
                          background: swatchCss,
                          border: '1px solid rgba(15,23,42,0.28)',
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {ui[BG_LABEL_KEYS[bg.id]]}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className={`btn${backgroundPreset === 'custom' ? ' primary' : ''}`}
                  aria-pressed={backgroundPreset === 'custom'}
                  onClick={() => setBackgroundPreset('custom')}
                  style={{ justifyContent: 'flex-start', gap: '0.45rem', fontSize: '0.8rem', padding: '0.38rem 0.55rem' }}
                >
                  <IconSparkles size={14} aria-hidden />
                  <span>{ui.bgCustom}</span>
                </button>
              </div>
            </div>

            {backgroundPreset === 'custom' && (
              <label className="stack" style={{ gap: '0.3rem' }}>
                <span className="meta">{ui.customBgHexLabel}</span>
                <div className="row" style={{ gap: '0.5rem' }}>
                  <input
                    type="color"
                    aria-label={ui.customBgHexLabel}
                    value={normalizeHexColor(customBgHex, DEFAULT_CUSTOM_BG_HEX)}
                    onChange={(e) => setCustomBgHex(e.target.value.toUpperCase())}
                    style={{ width: '44px', height: '38px', padding: 0, border: 'none', background: 'transparent' }}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    value={customBgHex}
                    placeholder={ui.customBgHexPlaceholder}
                    onChange={(e) => setCustomBgHex(e.target.value)}
                    style={{ flex: 1 }}
                  />
                </div>
                {!customHexValid && (
                  <span role="alert" style={{ color: '#b91c1c', fontSize: '0.82rem' }}>
                    {ui.hexInvalidError}
                  </span>
                )}
              </label>
            )}

            <div className="stack" style={{ gap: '0.45rem' }}>
              <label className="row" style={{ justifyContent: 'flex-start', gap: '0.55rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={showCellBorder}
                  onChange={(e) => setShowCellBorder(e.target.checked)}
                />
                <span>{ui.cellBorderLabel}</span>
              </label>
              <label className="row" style={{ justifyContent: 'flex-start', gap: '0.55rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={showCaptionBar}
                  onChange={(e) => setShowCaptionBar(e.target.checked)}
                />
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <IconTypography size={16} aria-hidden />
                  {ui.captionBarLabel}
                </span>
              </label>
            </div>

            {showCaptionBar && (
              <div className="stack" style={{ gap: '0.6rem', paddingTop: '0.25rem' }}>
                <div className="pair">
                  <label className="stack" style={{ gap: '0.25rem' }}>
                    <span className="meta">{ui.captionTitleLabel}</span>
                    <input
                      type="text"
                      maxLength={MAX_CAPTION_LENGTH}
                      value={captionTitle}
                      placeholder={ui.captionTitlePlaceholder}
                      onChange={(e) => setCaptionTitle(e.target.value)}
                    />
                  </label>
                  <label className="stack" style={{ gap: '0.25rem' }}>
                    <span className="meta">{ui.captionDateLabel}</span>
                    <input
                      type="text"
                      maxLength={MAX_CAPTION_LENGTH}
                      value={captionDate}
                      placeholder={ui.captionDatePlaceholder}
                      onChange={(e) => setCaptionDate(e.target.value)}
                    />
                  </label>
                </div>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                  <span className="meta" style={{ marginInlineEnd: '0.25rem' }}>
                    {ui.captionFontLabel}:
                  </span>
                  {CAPTION_FONTS.map((font) => (
                    <button
                      key={font}
                      type="button"
                      className={`btn${captionFont === font ? ' primary' : ''}`}
                      aria-pressed={captionFont === font}
                      onClick={() => setCaptionFont(font)}
                    >
                      {ui[FONT_LABEL_KEYS[font]]}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Export Panel */}
          <div className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconDownload size={18} aria-hidden />
              {ui.exportHeading}
            </strong>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.resolutionLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                {EXPORT_LONG_EDGES.map((edge) => (
                  <button
                    key={edge}
                    type="button"
                    className={`btn${exportLongEdge === edge ? ' primary' : ''}`}
                    aria-pressed={exportLongEdge === edge}
                    onClick={() => setExportLongEdge(edge)}
                    dir="ltr"
                  >
                    {edge}
                    {ui.pxUnit}
                  </button>
                ))}
              </div>
            </div>

            <label className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta">{ui.formatLabel}</span>
              <select
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
              >
                {EXPORT_FORMATS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {ui[FORMAT_LABEL_KEYS[fmt]]}
                  </option>
                ))}
              </select>
            </label>

            {exportFormat !== 'image/png' && (
              <Range
                label={ui.qualityLabel}
                value={qualityPct}
                min={MIN_QUALITY_PCT}
                max={MAX_QUALITY_PCT}
                unit={ui.percentUnit}
                onChange={setQualityPct}
              />
            )}

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                disabled={exportStatus === 'working' || slots.length === 0}
                onClick={() => void handleExport()}
              >
                <IconDownload size={17} aria-hidden />
                {exportStatus === 'working' ? ui.exportingStatus : ui.downloadButton}
              </button>
              <button type="button" className="btn" onClick={handleResetAll}>
                <IconRefresh size={16} aria-hidden />
                {ui.resetAllButton}
              </button>
            </div>

            {exportStatus === 'done' && lastExportName && (
              <div
                aria-live="polite"
                className="row"
                style={{ justifyContent: 'flex-start', gap: '0.4rem', fontSize: '0.88rem' }}
              >
                <IconCheck size={16} aria-hidden />
                <span>{ui.exportDoneStatus}:</span>
                <code className="output" dir="ltr" style={{ padding: '0.1rem 0.35rem' }}>
                  {lastExportName}
                </code>
              </div>
            )}
          </div>
        </div>

        {/* Live Canvas & Cell Editor Column */}
        <div className="stack" style={{ minWidth: 0 }}>
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconPhoto size={18} aria-hidden />
                {ui.previewHeading}
              </strong>
              <span className="meta" dir="ltr">
                {activeAspect.id} · {exportDims.width} × {exportDims.height}
                {ui.pxUnit}
              </span>
            </div>

            <div
              style={{
                borderRadius: '0.65rem',
                border: '1px solid var(--line, #cbd5e1)',
                overflow: 'hidden',
                background: 'repeating-conic-gradient(#e2e8f0 0% 25%, #f8fafc 0% 50%) 50% / 16px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0.5rem',
              }}
            >
              <canvas
                ref={previewCanvasRef}
                aria-label={ui.previewCanvasAria}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  maxHeight: '620px',
                  height: 'auto',
                  objectFit: 'contain',
                  display: 'block',
                  touchAction: 'none',
                  cursor: swapMode ? 'crosshair' : 'grab',
                }}
              />
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <IconInfoCircle size={15} aria-hidden />
                {swapMode ? ui.swapModeHint : ui.previewHint}
              </span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => batchFileInputRef.current?.click()}
                >
                  <IconPhotoUp size={16} aria-hidden />
                  {ui.batchUploadButton}
                </button>
                <button type="button" className="btn" onClick={handleShuffle}>
                  <IconArrowsShuffle size={16} aria-hidden />
                  {ui.shuffleButton}
                </button>
                <button type="button" className="btn" onClick={handleRestoreDemo}>
                  <IconRefresh size={16} aria-hidden />
                  {ui.restoreDemoButton}
                </button>
              </div>
              <input
                ref={batchFileInputRef}
                type="file"
                multiple
                accept={[...ACCEPTED_PHOTO_MIMES, ...ACCEPTED_PHOTO_EXTENSIONS].join(',')}
                hidden
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void handleBatchUpload(e.target.files);
                  }
                  e.target.value = '';
                }}
              />
            </div>

            {/* Active Layout Cell Strip */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))',
                gap: '0.5rem',
              }}
            >
              {Array.from({ length: activeLayout.photoCount }, (_, idx) => {
                const slot = slots[idx];
                const isSelected = selectedCell === idx;
                const label = slot?.labelKey ? ui[slot.labelKey] : slot?.customName || `${idx + 1}`;
                return (
                  <button
                    key={slot?.id ?? idx}
                    type="button"
                    onClick={() => handleCellClick(idx)}
                    aria-pressed={isSelected}
                    aria-label={`${ui.cellLabelPrefix} ${idx + 1}: ${label}`}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.25rem',
                      padding: '0.28rem',
                      borderRadius: '0.5rem',
                      border: isSelected
                        ? swapMode
                          ? '2px dashed #f59e0b'
                          : '2px solid var(--accent, #2563eb)'
                        : '1px solid var(--line, #cbd5e1)',
                      background: 'var(--panel, #fff)',
                      cursor: 'pointer',
                    }}
                  >
                    {slot?.thumbUrl && (
                      <img
                        src={slot.thumbUrl}
                        alt=""
                        style={{
                          width: '100%',
                          aspectRatio: '1 / 1',
                          objectFit: 'cover',
                          borderRadius: '0.35rem',
                          display: 'block',
                        }}
                      />
                    )}
                    <span className="meta" dir="ltr" style={{ fontSize: '0.75rem' }}>
                      #{idx + 1}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Cell Editor */}
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconAdjustments size={18} aria-hidden />
                {ui.cellEditorHeading}: {ui.cellLabelPrefix} {selectedCell + 1}
              </strong>
              <span className="meta">
                {activeSlotName}
                {activeSlot?.isDemo ? ` (${ui.demoBadge})` : ''}
              </span>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              <button
                type="button"
                className="btn primary"
                onClick={() => singleFileInputRef.current?.click()}
              >
                <IconUpload size={16} aria-hidden />
                {ui.replaceCellButton}
              </button>
              <button
                type="button"
                className={`btn${swapMode ? ' primary' : ''}`}
                aria-pressed={swapMode}
                onClick={() => setSwapMode((prev) => !prev)}
              >
                <IconArrowsExchange size={16} aria-hidden />
                {swapMode ? ui.cancelSwapButton : ui.swapModeButton}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() =>
                  updateSelectedTransform((t) => ({
                    ...t,
                    rotationDeg: rotateNext(t.rotationDeg),
                  }))
                }
              >
                <IconRotateClockwise2 size={16} aria-hidden />
                {ui.rotateButton}
              </button>
              <button
                type="button"
                className={`btn${activeTransform.flipH ? ' primary' : ''}`}
                aria-pressed={activeTransform.flipH}
                onClick={() =>
                  updateSelectedTransform((t) => ({
                    ...t,
                    flipH: !t.flipH,
                  }))
                }
              >
                <IconFlipHorizontal size={16} aria-hidden />
                {ui.flipHButton}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => updateSelectedTransform(() => ({ ...DEFAULT_CELL_TRANSFORM }))}
              >
                <IconRefresh size={16} aria-hidden />
                {ui.resetCellButton}
              </button>
              <input
                ref={singleFileInputRef}
                type="file"
                accept={[...ACCEPTED_PHOTO_MIMES, ...ACCEPTED_PHOTO_EXTENSIONS].join(',')}
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  void handleReplaceSingleFile(file);
                  e.target.value = '';
                }}
              />
            </div>

            <div className="pair">
              <Range
                label={ui.zoomLabel}
                value={activeTransform.zoom}
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={0.05}
                unit={ui.zoomUnit}
                onChange={(val) => updateSelectedTransform((t) => ({ ...t, zoom: val }))}
              />
              <Range
                label={ui.panXLabel}
                value={activeTransform.panX}
                min={MIN_PAN}
                max={MAX_PAN}
                unit={ui.percentUnit}
                onChange={(val) => updateSelectedTransform((t) => ({ ...t, panX: val }))}
              />
            </div>
            <Range
              label={ui.panYLabel}
              value={activeTransform.panY}
              min={MIN_PAN}
              max={MAX_PAN}
              unit={ui.percentUnit}
              onChange={(val) => updateSelectedTransform((t) => ({ ...t, panY: val }))}
            />
          </div>
        </div>
      </div>

      {/* Live Export Metrics & Geometry Table */}
      <div className="panel stack">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: '0.75rem',
          }}
        >
          <div className="stat">
            <span className="meta">{ui.statExportSize}</span>
            <strong dir="ltr">
              {exportDims.width} × {exportDims.height}
              {ui.pxUnit}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statCells}</span>
            <strong dir="ltr">
              {summary.cellCount} · {ui[LAYOUT_LABEL_KEYS[layoutId]]}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statCoverage}</span>
            <strong dir="ltr">{formatPercent(lang, summary.coverageRatio)}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statOutputName}</span>
            <code className="output" dir="ltr" style={{ fontSize: '0.8rem', wordBreak: 'break-all' }}>
              {outputFilename}
            </code>
          </div>
        </div>

        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong>{ui.geometryHeading}</strong>
          <span className="meta" dir="ltr">
            {ui.rowScaledMetrics}: {ui.labelPadding} {exportScaled.paddingPx}
            {ui.pxUnit} · {ui.labelGap} {exportScaled.gapPx}
            {ui.pxUnit} · {ui.labelRadius} {exportScaled.radiusPx}
            {ui.pxUnit}
            {showCaptionBar ? ` · ${ui.labelCaption} ${exportScaled.captionBarHeightPx}${ui.pxUnit}` : ''}
          </span>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colCell}</th>
                <th>{ui.colPosition}</th>
                <th>{ui.colSize}</th>
                <th>{ui.colTransform}</th>
              </tr>
            </thead>
            <tbody>
              {exportRects.map((rect, idx) => {
                const t = transforms[idx] ?? DEFAULT_CELL_TRANSFORM;
                return (
                  <tr key={idx}>
                    <td>
                      {ui.cellLabelPrefix} {idx + 1}
                    </td>
                    <td dir="ltr">
                      ({Math.round(rect.x)}, {Math.round(rect.y)})
                    </td>
                    <td dir="ltr">
                      {Math.round(rect.w)} × {Math.round(rect.h)}
                      {ui.pxUnit}
                    </td>
                    <td dir="ltr">
                      {t.zoom.toFixed(2)}
                      {ui.zoomUnit} · {t.rotationDeg}
                      {ui.degUnit}
                      {t.flipH ? ` · ${ui.flippedLabel}` : ''}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div
          className="meta"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
        >
          <IconShieldCheck size={16} aria-hidden />
          <span>{ui.localPrivacyNote}</span>
        </div>
      </div>
    </div>
  );
}
