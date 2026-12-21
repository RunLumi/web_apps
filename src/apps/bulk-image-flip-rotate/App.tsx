import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconColumns,
  IconDownload,
  IconEye,
  IconFileDownload,
  IconFlipHorizontal,
  IconFlipVertical,
  IconFocusCentered,
  IconLayoutGrid,
  IconPhotoUp,
  IconRestore,
  IconRotate,
  IconRotate2,
  IconRotateClockwise2,
  IconScissors,
  IconShieldCheck,
  IconStack2,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCEPTED_IMAGE_EXTENSIONS,
  ACCEPTED_IMAGE_MIMES,
  buildOutputFilename,
  buildStoreZipBytes,
  buildTransformMatrix,
  clampQualityPct,
  clampStraightenDeg,
  computeExportGeometry,
  dedupeFilenames,
  DEFAULT_QUALITY_PCT,
  DEFAULT_SUFFIX,
  DEFAULT_TRANSFORM,
  formatByteSize,
  isTransformModified,
  MAX_BATCH_FILES,
  MAX_STRAIGHTEN_DEG,
  MAX_SUFFIX_LENGTH,
  MIN_QUALITY_PCT,
  MAX_QUALITY_PCT,
  MIN_STRAIGHTEN_DEG,
  OUTPUT_FORMATS,
  resolveOutputMime,
  rotateTransformBy180,
  rotateTransformBy90,
  sanitizeSuffix,
  STRAIGHTEN_STEP_DEG,
  summarizeTransformBadges,
  toggleFlipHorizontal,
  toggleFlipVertical,
  validateBatchAdmission,
  validateImageFileMeta,
  type EditScope,
  type FillMode,
  type ImageTransform,
  type OutputFormat,
  type ResolvedMime,
} from './transform';

type QueueItem = {
  id: string;
  name: string;
  mime: ResolvedMime;
  width: number;
  height: number;
  sizeBytes: number;
  source: HTMLCanvasElement | HTMLImageElement;
  thumbUrl: string;
  objectUrl: string;
  isDemo: boolean;
  transform: ImageTransform;
};

type ExportProgress = {
  active: boolean;
  done: number;
  total: number;
  mode: 'single' | 'zip' | null;
  finished: boolean;
};

const QUICK_STRAIGHTEN_ANGLES = [-15, -5, -2, 0, 2, 5, 15] as const;
const MAX_PREVIEW_EDGE = 960;

// ---------------------------------------------------------------------------
// Procedural Studio Demo Cards (100% local, zero network requests)
// ---------------------------------------------------------------------------

function makeCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
}

function createCompassDemoCard(): HTMLCanvasElement {
  const w = 1200;
  const h = 800;
  const { canvas, ctx } = makeCanvas(w, h);
  if (!ctx) return canvas;

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#0F1B2B');
  bg.addColorStop(0.55, '#1B2D44');
  bg.addColorStop(1, '#263B54');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural drafting grid
  ctx.strokeStyle = 'rgba(203, 224, 244, 0.09)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= w; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Asymmetric left color bar accent
  ctx.fillStyle = '#E05A47';
  ctx.fillRect(48, 48, 16, h - 96);
  ctx.fillStyle = '#F2C14E';
  ctx.fillRect(72, 48, 8, h * 0.42);

  // Corner index numeral (01 top-left)
  ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
  ctx.font = '700 54px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('01', 102, 54);

  // Compass dial centered slightly right for obvious mirror flips
  const cx = w * 0.56;
  const cy = h * 0.52;
  const r = 248;

  ctx.save();
  ctx.translate(cx, cy);

  // Soft outer ring glow
  const glow = ctx.createRadialGradient(0, 0, r * 0.72, 0, 0, r * 1.24);
  glow.addColorStop(0, 'rgba(242, 193, 78, 0.22)');
  glow.addColorStop(1, 'rgba(242, 193, 78, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2);
  ctx.fill();

  // Dial disk
  ctx.fillStyle = '#F5F0E6';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#D9B15F';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Degree tick marks
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const isMid = deg % 15 === 0;
    const inner = r - (isMajor ? 28 : isMid ? 18 : 11);
    ctx.strokeStyle = deg === 270 ? '#D94B3D' : isMajor ? '#1B2D44' : 'rgba(27, 45, 68, 0.45)';
    ctx.lineWidth = isMajor ? 3.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(rad) * inner, Math.sin(rad) * inner);
    ctx.lineTo(Math.cos(rad) * (r - 6), Math.sin(rad) * (r - 6));
    ctx.stroke();
  }

  // Cardinal letters (universal orientation landmarks)
  ctx.font = '800 38px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#D94B3D';
  ctx.fillText('N', 0, -r + 54);
  ctx.fillStyle = '#1B2D44';
  ctx.fillText('S', 0, r - 54);
  ctx.fillText('E', r - 54, 0);
  ctx.fillText('W', -r + 54, 0);

  // Asymmetric compass needle pointing North (red) + South (navy)
  ctx.beginPath();
  ctx.moveTo(0, -162);
  ctx.lineTo(28, 0);
  ctx.lineTo(-28, 0);
  ctx.closePath();
  ctx.fillStyle = '#E05A47';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, 148);
  ctx.lineTo(28, 0);
  ctx.lineTo(-28, 0);
  ctx.closePath();
  ctx.fillStyle = '#1B2D44';
  ctx.fill();

  // Secondary East directional pointer for instant Flip H visibility
  ctx.beginPath();
  ctx.moveTo(132, 0);
  ctx.lineTo(42, -16);
  ctx.lineTo(42, 16);
  ctx.closePath();
  ctx.fillStyle = '#2B7A78';
  ctx.fill();

  // Center pivot cap
  ctx.fillStyle = '#F2C14E';
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1B2D44';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.restore();

  // Right-pointing arrow banner in lower-left quadrant
  ctx.fillStyle = '#3AAFA9';
  ctx.beginPath();
  ctx.moveTo(118, h - 134);
  ctx.lineTo(256, h - 134);
  ctx.lineTo(256, h - 166);
  ctx.lineTo(314, h - 114);
  ctx.lineTo(256, h - 62);
  ctx.lineTo(256, h - 94);
  ctx.lineTo(118, h - 94);
  ctx.closePath();
  ctx.fill();

  // Subtle registration crosshair bottom-right
  ctx.strokeStyle = 'rgba(242, 193, 78, 0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w - 110, h - 64);
  ctx.lineTo(w - 50, h - 64);
  ctx.moveTo(w - 80, h - 94);
  ctx.lineTo(w - 80, h - 34);
  ctx.stroke();

  return canvas;
}

function createHorizonLighthouseDemoCard(): HTMLCanvasElement {
  const w = 1200;
  const h = 800;
  const { canvas, ctx } = makeCanvas(w, h);
  if (!ctx) return canvas;

  // Draw slightly tilted scene (-4.5°) so straightening + auto-crop shine immediately
  ctx.fillStyle = '#1D2C3A';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate((-4.5 * Math.PI) / 180);

  const sw = w * 1.25;
  const sh = h * 1.25;
  const horizonY = sh * 0.08;

  // Sunset sky gradient
  const sky = ctx.createLinearGradient(0, -sh / 2, 0, horizonY);
  sky.addColorStop(0, '#213D5A');
  sky.addColorStop(0.5, '#59829D');
  sky.addColorStop(0.84, '#E8B384');
  sky.addColorStop(1, '#F8D9A0');
  ctx.fillStyle = sky;
  ctx.fillRect(-sw / 2, -sh / 2, sw, sh / 2 + horizonY);

  // Warm sun off-center right
  const sunX = 270;
  const sunY = horizonY - 120;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 240);
  sunGlow.addColorStop(0, 'rgba(255, 245, 214, 0.96)');
  sunGlow.addColorStop(0.35, 'rgba(252, 211, 141, 0.45)');
  sunGlow.addColorStop(1, 'rgba(252, 211, 141, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 240, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFF3CC';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 58, 0, Math.PI * 2);
  ctx.fill();

  // Ocean water plane (crisp horizon datum)
  const sea = ctx.createLinearGradient(0, horizonY, 0, sh / 2);
  sea.addColorStop(0, '#2A627A');
  sea.addColorStop(0.42, '#1D475C');
  sea.addColorStop(1, '#102A3A');
  ctx.fillStyle = sea;
  ctx.fillRect(-sw / 2, horizonY, sw, sh / 2 - horizonY);

  // Crisp bright horizon shimmer line
  ctx.fillStyle = 'rgba(255, 232, 184, 0.65)';
  ctx.fillRect(-sw / 2, horizonY - 2, sw, 4);

  // Horizontal ocean shimmer ripples under sun
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const rw = 64 + Math.sin(i * 1.9) * 32 + t * 140;
    const ry = horizonY + 18 + t * 210;
    ctx.fillStyle = `rgba(255, 230, 179, ${(0.42 - t * 0.28).toFixed(3)})`;
    ctx.fillRect(sunX - rw / 2, ry, rw, 3 + t * 2);
  }

  // Asymmetric rocky headland on the LEFT third
  ctx.fillStyle = '#2B3A42';
  ctx.beginPath();
  ctx.moveTo(-sw / 2, horizonY + 260);
  ctx.lineTo(-sw / 2, horizonY - 58);
  ctx.lineTo(-420, horizonY - 76);
  ctx.lineTo(-270, horizonY - 56);
  ctx.lineTo(-140, horizonY + 4);
  ctx.lineTo(-80, horizonY + 62);
  ctx.lineTo(-220, horizonY + 260);
  ctx.closePath();
  ctx.fill();

  // Lighthouse tower with red/white bands
  const lx = -318;
  const baseY = horizonY - 64;
  ctx.fillStyle = '#F7F3EB';
  ctx.beginPath();
  ctx.moveTo(lx - 30, baseY);
  ctx.lineTo(lx - 18, baseY - 210);
  ctx.lineTo(lx + 18, baseY - 210);
  ctx.lineTo(lx + 30, baseY);
  ctx.closePath();
  ctx.fill();

  // Red stripes
  ctx.fillStyle = '#D94B3D';
  for (const band of [
    [baseY - 46, baseY - 88],
    [baseY - 130, baseY - 168],
  ]) {
    const t0 = (baseY - band[0]) / 210;
    const t1 = (baseY - band[1]) / 210;
    const hw0 = 30 - 12 * t0;
    const hw1 = 30 - 12 * t1;
    ctx.beginPath();
    ctx.moveTo(lx - hw0, band[0]);
    ctx.lineTo(lx - hw1, band[1]);
    ctx.lineTo(lx + hw1, band[1]);
    ctx.lineTo(lx + hw0, band[0]);
    ctx.closePath();
    ctx.fill();
  }

  // Lantern room & cap
  ctx.fillStyle = '#FFE89E';
  ctx.fillRect(lx - 16, baseY - 234, 32, 22);
  ctx.fillStyle = '#1E2A36';
  ctx.fillRect(lx - 24, baseY - 212, 48, 8);
  ctx.beginPath();
  ctx.moveTo(lx - 22, baseY - 234);
  ctx.lineTo(lx, baseY - 262);
  ctx.lineTo(lx + 22, baseY - 234);
  ctx.closePath();
  ctx.fill();

  // Light beam shooting right
  const beam = ctx.createLinearGradient(lx + 16, baseY - 223, lx + 420, baseY - 185);
  beam.addColorStop(0, 'rgba(255, 240, 178, 0.55)');
  beam.addColorStop(1, 'rgba(255, 240, 178, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(lx + 16, baseY - 232);
  ctx.lineTo(lx + 460, baseY - 275);
  ctx.lineTo(lx + 460, baseY - 140);
  ctx.lineTo(lx + 16, baseY - 214);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Crisp subtle numeral badge top-left
  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.fillRect(36, 36, 76, 56);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 32px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('02', 74, 65);

  return canvas;
}

function createPosterArrowDemoCard(): HTMLCanvasElement {
  const w = 900;
  const h = 1200;
  const { canvas, ctx } = makeCanvas(w, h);
  if (!ctx) return canvas;

  // Warm Swiss editorial paper
  ctx.fillStyle = '#F4EFE6';
  ctx.fillRect(0, 0, w, h);

  // Subtle top stripe framing
  ctx.fillStyle = '#1C2430';
  ctx.fillRect(60, 60, w - 120, 12);

  // Stepped diagonal bars (top-left quadrant)
  const barColors = ['#1D5B9B', '#2F7EC7', '#E8A838', '#D94B3D'];
  for (let i = 0; i < barColors.length; i++) {
    ctx.fillStyle = barColors[i];
    ctx.fillRect(60 + i * 28, 120 + i * 54, 420 - i * 48, 34);
  }

  // Large terracotta circle anchored right-center
  ctx.fillStyle = '#D95D39';
  ctx.beginPath();
  ctx.arc(540, 610, 265, 0, Math.PI * 2);
  ctx.fill();

  // Inner cream cutout arc
  ctx.fillStyle = '#F4EFE6';
  ctx.beginPath();
  ctx.arc(590, 560, 118, 0, Math.PI * 2);
  ctx.fill();

  // Bold right-pointing cobalt chevron arrow cutting across the poster
  ctx.fillStyle = '#173F5F';
  ctx.beginPath();
  ctx.moveTo(86, 565);
  ctx.lineTo(548, 565);
  ctx.lineTo(436, 442);
  ctx.lineTo(548, 442);
  ctx.lineTo(748, 636);
  ctx.lineTo(548, 830);
  ctx.lineTo(436, 830);
  ctx.lineTo(548, 707);
  ctx.lineTo(86, 707);
  ctx.closePath();
  ctx.fill();

  // Upward pointer top-right
  ctx.fillStyle = '#1C2430';
  ctx.beginPath();
  ctx.moveTo(760, 118);
  ctx.lineTo(824, 212);
  ctx.lineTo(784, 212);
  ctx.lineTo(784, 304);
  ctx.lineTo(736, 304);
  ctx.lineTo(736, 212);
  ctx.lineTo(696, 212);
  ctx.closePath();
  ctx.fill();

  // Bottom bar & crisp poster number
  ctx.fillStyle = '#1C2430';
  ctx.fillRect(60, h - 130, w - 120, 6);

  ctx.fillStyle = '#1C2430';
  ctx.font = '800 96px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('03', w - 64, h - 148);

  // Small gold dot bottom-left
  ctx.fillStyle = '#E8A838';
  ctx.beginPath();
  ctx.arc(108, h - 196, 42, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

function createArchitecturalStairsDemoCard(): HTMLCanvasElement {
  const w = 1200;
  const h = 900;
  const { canvas, ctx } = makeCanvas(w, h);
  if (!ctx) return canvas;

  // Crisp Mediterranean sky
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#1B4965');
  sky.addColorStop(0.58, '#3B7EA1');
  sky.addColorStop(1, '#7DB0C9');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Warm sun disc upper-left
  ctx.fillStyle = '#FCE6B8';
  ctx.beginPath();
  ctx.arc(210, 190, 92, 0, Math.PI * 2);
  ctx.fill();

  // Stepped modernist architectural staircase rising bottom-left to top-right
  const steps = 8;
  const startX = 110;
  const stepW = (w - 110) / steps;
  const bottomY = h;

  for (let i = 0; i < steps; i++) {
    const x = startX + i * stepW;
    const topY = bottomY - (i + 1) * 90;

    // Front cream facade
    ctx.fillStyle = i % 2 === 0 ? '#F2EAE0' : '#E7DCCE';
    ctx.fillRect(x, topY, stepW + 2, bottomY - topY);

    // Deep cobalt cast shadow bevel on left edge
    ctx.fillStyle = 'rgba(27, 73, 101, 0.24)';
    ctx.fillRect(x, topY, 22, bottomY - topY);

    // Warm sunlit top tread lip
    ctx.fillStyle = '#FFF9F0';
    ctx.fillRect(x, topY, stepW + 2, 16);
  }

  // Terracotta geometric arch on the highest landing (right side)
  ctx.fillStyle = '#C8553D';
  ctx.beginPath();
  ctx.arc(w - 110, 226, 68, Math.PI, 0, false);
  ctx.lineTo(w - 42, 340);
  ctx.lineTo(w - 178, 340);
  ctx.closePath();
  ctx.fill();

  // Bright signal marker dot top-right
  ctx.fillStyle = '#F2C14E';
  ctx.beginPath();
  ctx.arc(w - 110, 96, 30, 0, Math.PI * 2);
  ctx.fill();

  // Corner index numeral bottom-left (dark badge)
  ctx.fillStyle = '#142B3B';
  ctx.fillRect(36, h - 104, 86, 68);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 36px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('04', 79, h - 68);

  return canvas;
}

function createThumbDataUrl(
  source: HTMLCanvasElement | HTMLImageElement,
  maxEdge = 220,
): string {
  const sw = source instanceof HTMLCanvasElement ? source.width : source.naturalWidth || 1;
  const sh = source instanceof HTMLCanvasElement ? source.height : source.naturalHeight || 1;
  const scale = Math.min(1, maxEdge / Math.max(sw, sh));
  const tw = Math.max(1, Math.round(sw * scale));
  const th = Math.max(1, Math.round(sh * scale));
  const { canvas, ctx } = makeCanvas(tw, th);
  if (!ctx) return '';
  ctx.drawImage(source, 0, 0, tw, th);
  return canvas.toDataURL('image/png');
}

function buildDemoQueue(): QueueItem[] {
  const specs: Array<{
    id: string;
    name: string;
    build: () => HTMLCanvasElement;
    initialTransform: ImageTransform;
  }> = [
    {
      id: 'demo-compass-01',
      name: '01-compass-dial.png',
      build: createCompassDemoCard,
      initialTransform: DEFAULT_TRANSFORM,
    },
    {
      id: 'demo-horizon-02',
      name: '02-coastal-horizon.png',
      build: createHorizonLighthouseDemoCard,
      initialTransform: { ...DEFAULT_TRANSFORM, straightenDeg: 4.5 },
    },
    {
      id: 'demo-poster-03',
      name: '03-arrow-poster.png',
      build: createPosterArrowDemoCard,
      initialTransform: DEFAULT_TRANSFORM,
    },
    {
      id: 'demo-stairs-04',
      name: '04-sunlit-stairs.png',
      build: createArchitecturalStairsDemoCard,
      initialTransform: DEFAULT_TRANSFORM,
    },
  ];

  return specs.map((spec) => {
    const canvas = spec.build();
    return {
      id: spec.id,
      name: spec.name,
      mime: 'image/png',
      width: canvas.width,
      height: canvas.height,
      sizeBytes: 0,
      source: canvas,
      thumbUrl: createThumbDataUrl(canvas),
      objectUrl: '',
      isDemo: true,
      transform: spec.initialTransform,
    };
  });
}

// ---------------------------------------------------------------------------
// Canvas Rendering & Blob Helpers
// ---------------------------------------------------------------------------

function loadImageFromFile(
  file: File,
): Promise<{ img: HTMLImageElement; objectUrl: string }> {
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

function renderTransformedToCanvas(
  canvas: HTMLCanvasElement,
  item: QueueItem,
  autoCrop: boolean,
  fillMode: FillMode,
  targetMime: ResolvedMime,
  maxEdge: number | null,
): { outW: number; outH: number; scale: number } {
  const geom = computeExportGeometry(item.width, item.height, item.transform, autoCrop);
  const scale =
    maxEdge && Math.max(geom.outputWidth, geom.outputHeight) > maxEdge
      ? maxEdge / Math.max(geom.outputWidth, geom.outputHeight)
      : 1;
  const outW = Math.max(1, Math.round(geom.outputWidth * scale));
  const outH = Math.max(1, Math.round(geom.outputHeight * scale));

  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { outW, outH, scale };

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, outW, outH);

  // Fill background when requested or when exporting to JPEG (no alpha support)
  if (fillMode === 'white' || (targetMime === 'image/jpeg' && fillMode === 'transparent')) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);
  } else if (fillMode === 'black') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, outW, outH);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const matrix = buildTransformMatrix(
    item.width,
    item.height,
    outW / scale,
    outH / scale,
    item.transform,
  );
  ctx.setTransform(
    matrix.a * scale,
    matrix.b * scale,
    matrix.c * scale,
    matrix.d * scale,
    matrix.e * scale,
    matrix.f * scale,
  );
  ctx.drawImage(item.source, 0, 0, item.width, item.height);
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  return { outW, outH, scale };
}

function renderOriginalToCanvas(
  canvas: HTMLCanvasElement,
  item: QueueItem,
  maxEdge: number,
): void {
  const scale =
    Math.max(item.width, item.height) > maxEdge
      ? maxEdge / Math.max(item.width, item.height)
      : 1;
  const ow = Math.max(1, Math.round(item.width * scale));
  const oh = Math.max(1, Math.round(item.height * scale));
  canvas.width = ow;
  canvas.height = oh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, ow, oh);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(item.source, 0, 0, ow, oh);
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: ResolvedMime,
  qualityPct: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const q = mime === 'image/png' ? undefined : clampQualityPct(qualityPct) / 100;
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('blob_failed'));
      },
      mime,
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

const CHECKERBOARD_STYLE = {
  backgroundColor: '#e9ecef',
  backgroundImage:
    'linear-gradient(45deg, #d8dee4 25%, transparent 25%), linear-gradient(-45deg, #d8dee4 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d8dee4 75%), linear-gradient(-45deg, transparent 75%, #d8dee4 75%)',
  backgroundSize: '16px 16px',
  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
} as const;

export default function App({ lang, ui }: AppProps) {
  const dir = getLocale(lang).dir;
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const transformedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const queueRef = useRef<QueueItem[]>([]);

  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [dragOver, setDragOver] = useState<boolean>(false);

  const [editScope, setEditScope] = useState<EditScope>('all');
  const [viewMode, setViewMode] = useState<'side' | 'result'>('side');
  const [showLevelGrid, setShowLevelGrid] = useState<boolean>(true);
  const [autoCrop, setAutoCrop] = useState<boolean>(true);
  const [fillMode, setFillMode] = useState<FillMode>('white');

  const [outputFormat, setOutputFormat] = useState<OutputFormat>('original');
  const [qualityPct, setQualityPct] = useState<number>(DEFAULT_QUALITY_PCT);
  const [suffix, setSuffix] = useState<string>(DEFAULT_SUFFIX);

  const [alertMessage, setAlertMessage] = useState<string>('');
  const [exportProgress, setExportProgress] = useState<ExportProgress>({
    active: false,
    done: 0,
    total: 0,
    mode: null,
    finished: false,
  });

  queueRef.current = queue;

  const loadDemoCards = useCallback(() => {
    for (const item of queueRef.current) {
      if (item.objectUrl) URL.revokeObjectURL(item.objectUrl);
    }
    const demos = buildDemoQueue();
    setQueue(demos);
    setSelectedId(demos[1]?.id ?? demos[0]?.id ?? '');
    setEditScope('selected');
    setAlertMessage('');
    setExportProgress({ active: false, done: 0, total: 0, mode: null, finished: false });
  }, []);

  useEffect(() => {
    loadDemoCards();
    return () => {
      for (const item of queueRef.current) {
        if (item.objectUrl) URL.revokeObjectURL(item.objectUrl);
      }
    };
  }, [loadDemoCards]);

  const activeItem = useMemo(
    () => queue.find((item) => item.id === selectedId) ?? queue[0] ?? null,
    [queue, selectedId],
  );

  const modifiedCount = useMemo(
    () => queue.filter((item) => isTransformModified(item.transform)).length,
    [queue],
  );

  const activeGeometry = useMemo(() => {
    if (!activeItem) return null;
    return computeExportGeometry(
      activeItem.width,
      activeItem.height,
      activeItem.transform,
      autoCrop,
    );
  }, [activeItem, autoCrop]);

  const activeBadges = useMemo(
    () => (activeItem ? summarizeTransformBadges(activeItem.transform) : null),
    [activeItem],
  );

  const activeOutputMime: ResolvedMime = useMemo(
    () => resolveOutputMime(activeItem?.mime ?? 'image/png', outputFormat),
    [activeItem?.mime, outputFormat],
  );

  const activeOutputName = useMemo(() => {
    if (!activeItem) return '';
    return buildOutputFilename(activeItem.name, suffix, activeOutputMime);
  }, [activeItem, suffix, activeOutputMime]);

  const flipStateText = useMemo(() => {
    if (!activeItem) return ui.flipStateNone;
    const { flipH, flipV } = activeItem.transform;
    if (flipH && flipV) return ui.flipStateBoth;
    if (flipH) return ui.flipStateH;
    if (flipV) return ui.flipStateV;
    return ui.flipStateNone;
  }, [activeItem, ui]);

  const formatMimeLabel = useCallback((mime: ResolvedMime): string => {
    if (mime === 'image/png') return 'PNG';
    if (mime === 'image/webp') return 'WebP';
    return 'JPEG';
  }, []);

  // Redraw original & transformed live preview canvases
  useEffect(() => {
    if (!activeItem) return;
    if (viewMode === 'side' && originalCanvasRef.current) {
      renderOriginalToCanvas(originalCanvasRef.current, activeItem, MAX_PREVIEW_EDGE);
    }
    if (transformedCanvasRef.current) {
      renderTransformedToCanvas(
        transformedCanvasRef.current,
        activeItem,
        autoCrop,
        fillMode,
        activeOutputMime,
        MAX_PREVIEW_EDGE,
      );
    }
  }, [activeItem, autoCrop, fillMode, activeOutputMime, viewMode]);

  const applyTransformUpdate = useCallback(
    (updater: (prev: ImageTransform) => ImageTransform) => {
      setExportProgress((prev) =>
        prev.finished ? { active: false, done: 0, total: 0, mode: null, finished: false } : prev,
      );
      setQueue((prev) =>
        prev.map((item) => {
          if (editScope === 'all' || item.id === activeItem?.id) {
            return { ...item, transform: updater(item.transform) };
          }
          return item;
        }),
      );
    },
    [editScope, activeItem?.id],
  );

  const handleRotateCcw = useCallback(
    () => applyTransformUpdate((t) => rotateTransformBy90(t, 'ccw')),
    [applyTransformUpdate],
  );
  const handleRotateCw = useCallback(
    () => applyTransformUpdate((t) => rotateTransformBy90(t, 'cw')),
    [applyTransformUpdate],
  );
  const handleRotate180 = useCallback(
    () => applyTransformUpdate((t) => rotateTransformBy180(t)),
    [applyTransformUpdate],
  );
  const handleFlipH = useCallback(
    () => applyTransformUpdate((t) => toggleFlipHorizontal(t)),
    [applyTransformUpdate],
  );
  const handleFlipV = useCallback(
    () => applyTransformUpdate((t) => toggleFlipVertical(t)),
    [applyTransformUpdate],
  );
  const handleResetTransform = useCallback(
    () => applyTransformUpdate(() => ({ ...DEFAULT_TRANSFORM })),
    [applyTransformUpdate],
  );
  const handleStraightenChange = useCallback(
    (deg: number) =>
      applyTransformUpdate((t) => ({ ...t, straightenDeg: clampStraightenDeg(deg) })),
    [applyTransformUpdate],
  );

  const handleAddFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;
      setAlertMessage('');

      const existingRealCount = queueRef.current.filter((item) => !item.isDemo).length;
      const admission = validateBatchAdmission(existingRealCount, files.length, MAX_BATCH_FILES);
      const batch = files.slice(0, admission.acceptedCount);
      const errors: string[] = [];

      if (admission.rejectedCount > 0) {
        errors.push(ui.errorBatchLimit);
      }

      const added: QueueItem[] = [];
      for (const file of batch) {
        const meta = validateImageFileMeta(file.name, file.type, file.size);
        if (!meta.ok) {
          if (meta.error === 'empty') errors.push(ui.errorEmpty);
          else if (meta.error === 'too_large') errors.push(ui.errorTooLarge);
          else errors.push(ui.errorUnsupportedType);
          continue;
        }
        try {
          const loaded = await loadImageFromFile(file);
          const item: QueueItem = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: file.name,
            mime: meta.mime,
            width: loaded.img.naturalWidth || 1,
            height: loaded.img.naturalHeight || 1,
            sizeBytes: file.size,
            source: loaded.img,
            thumbUrl: createThumbDataUrl(loaded.img),
            objectUrl: loaded.objectUrl,
            isDemo: false,
            transform: { ...DEFAULT_TRANSFORM },
          };
          added.push(item);
        } catch {
          errors.push(ui.errorDecode);
        }
      }

      if (added.length > 0) {
        setQueue((prev) => {
          const existingReal = prev.filter((item) => !item.isDemo);
          return [...existingReal, ...added].slice(0, MAX_BATCH_FILES);
        });
        setSelectedId(added[0].id);
        setEditScope('all');
        setExportProgress({ active: false, done: 0, total: 0, mode: null, finished: false });
      }

      if (errors.length > 0) {
        setAlertMessage(errors[0]);
      }
    },
    [ui.errorBatchLimit, ui.errorDecode, ui.errorEmpty, ui.errorTooLarge, ui.errorUnsupportedType],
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
    },
    [selectedId],
  );

  const handleClearAll = useCallback(() => {
    for (const item of queueRef.current) {
      if (item.objectUrl) URL.revokeObjectURL(item.objectUrl);
    }
    setQueue([]);
    setSelectedId('');
    setAlertMessage('');
    setExportProgress({ active: false, done: 0, total: 0, mode: null, finished: false });
  }, []);

  const handleDownloadSelected = useCallback(async () => {
    if (!activeItem) return;
    setAlertMessage('');
    setExportProgress({ active: true, done: 0, total: 1, mode: 'single', finished: false });
    try {
      const workCanvas = document.createElement('canvas');
      const targetMime = resolveOutputMime(activeItem.mime, outputFormat);
      renderTransformedToCanvas(workCanvas, activeItem, autoCrop, fillMode, targetMime, null);
      const blob = await canvasToBlob(workCanvas, targetMime, qualityPct);
      const filename = buildOutputFilename(activeItem.name, suffix, targetMime);
      triggerBlobDownload(blob, filename);
      setExportProgress({ active: false, done: 1, total: 1, mode: 'single', finished: true });
    } catch {
      setAlertMessage(ui.errorExport);
      setExportProgress({ active: false, done: 0, total: 0, mode: null, finished: false });
    }
  }, [activeItem, autoCrop, fillMode, outputFormat, qualityPct, suffix, ui.errorExport]);

  const handleDownloadZip = useCallback(async () => {
    if (queue.length === 0) return;
    setAlertMessage('');
    setExportProgress({
      active: true,
      done: 0,
      total: queue.length,
      mode: 'zip',
      finished: false,
    });
    try {
      const rawNames = queue.map((item) =>
        buildOutputFilename(item.name, suffix, resolveOutputMime(item.mime, outputFormat)),
      );
      const dedupedNames = dedupeFilenames(rawNames);
      const workCanvas = document.createElement('canvas');
      const entries: Array<{ name: string; data: Uint8Array; mtime: Date }> = [];
      const now = new Date();

      for (let i = 0; i < queue.length; i++) {
        const item = queue[i];
        const targetMime = resolveOutputMime(item.mime, outputFormat);
        renderTransformedToCanvas(workCanvas, item, autoCrop, fillMode, targetMime, null);
        const blob = await canvasToBlob(workCanvas, targetMime, qualityPct);
        const buffer = await blob.arrayBuffer();
        entries.push({
          name: dedupedNames[i],
          data: new Uint8Array(buffer),
          mtime: now,
        });
        setExportProgress({
          active: true,
          done: i + 1,
          total: queue.length,
          mode: 'zip',
          finished: false,
        });
      }

      const zipBytes = buildStoreZipBytes(entries);
      const zipArrayBuffer = new ArrayBuffer(zipBytes.byteLength);
      new Uint8Array(zipArrayBuffer).set(zipBytes);
      const zipBlob = new Blob([zipArrayBuffer], { type: 'application/zip' });
      triggerBlobDownload(zipBlob, ui.zipFilename);

      setExportProgress({
        active: false,
        done: queue.length,
        total: queue.length,
        mode: 'zip',
        finished: true,
      });
    } catch {
      setAlertMessage(ui.errorExport);
      setExportProgress({ active: false, done: 0, total: 0, mode: null, finished: false });
    }
  }, [autoCrop, fillMode, outputFormat, qualityPct, queue, suffix, ui.errorExport, ui.zipFilename]);

  const showQualitySlider =
    outputFormat === 'image/jpeg' ||
    outputFormat === 'image/webp' ||
    (outputFormat === 'original' &&
      queue.some((item) => item.mime === 'image/jpeg' || item.mime === 'image/webp'));

  const showJpegTransparencyWarning =
    !autoCrop &&
    fillMode === 'transparent' &&
    activeGeometry !== null &&
    activeItem !== null &&
    activeItem.transform.straightenDeg !== 0 &&
    (outputFormat === 'image/jpeg' ||
      (outputFormat === 'original' && queue.some((item) => item.mime === 'image/jpeg')));

  const cropOverlayRect = useMemo(() => {
    if (!activeGeometry || autoCrop || !activeItem || activeItem.transform.straightenDeg === 0) {
      return null;
    }
    const { rotatedWidth, rotatedHeight, cropRect } = activeGeometry;
    if (rotatedWidth <= 0 || rotatedHeight <= 0) return null;
    return {
      x: (cropRect.x / rotatedWidth) * 100,
      y: (cropRect.y / rotatedHeight) * 100,
      w: (cropRect.width / rotatedWidth) * 100,
      h: (cropRect.height / rotatedHeight) * 100,
    };
  }, [activeGeometry, autoCrop, activeItem]);

  return (
    <div className="split" dir={dir}>
      {/* ---------------- Primary Preview & Queue Column ---------------- */}
      <div className="stack" style={{ minWidth: 0 }}>
        {alertMessage && (
          <div
            role="alert"
            className="panel"
            style={{
              borderColor: 'var(--bad, #c92a2a)',
              background: 'rgba(201, 42, 42, 0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              <IconAlertTriangle size={18} aria-hidden />
              <span>{alertMessage}</span>
            </span>
            <button
              type="button"
              className="btn"
              onClick={() => setAlertMessage('')}
              aria-label={ui.removeImageAria}
              style={{ padding: '0.25rem 0.5rem', minHeight: 'auto' }}
            >
              <IconX size={16} aria-hidden />
            </button>
          </div>
        )}

        {/* Comparison Canvas Panel */}
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconEye size={18} aria-hidden />
              {ui.previewHeading}
            </strong>
            <div className="actions" style={{ gap: '0.4rem' }}>
              <button
                type="button"
                className={viewMode === 'side' ? 'btn primary' : 'btn'}
                onClick={() => setViewMode('side')}
                style={{ padding: '0.35rem 0.65rem', minHeight: 'auto', fontSize: '0.85rem' }}
              >
                <IconColumns size={15} aria-hidden />
                {ui.viewSideBySide}
              </button>
              <button
                type="button"
                className={viewMode === 'result' ? 'btn primary' : 'btn'}
                onClick={() => setViewMode('result')}
                style={{ padding: '0.35rem 0.65rem', minHeight: 'auto', fontSize: '0.85rem' }}
              >
                <IconFocusCentered size={15} aria-hidden />
                {ui.viewTransformedOnly}
              </button>
              <button
                type="button"
                className={showLevelGrid ? 'btn primary' : 'btn'}
                onClick={() => setShowLevelGrid((v) => !v)}
                aria-pressed={showLevelGrid}
                style={{ padding: '0.35rem 0.65rem', minHeight: 'auto', fontSize: '0.85rem' }}
              >
                <IconLayoutGrid size={15} aria-hidden />
                {ui.levelGridToggle}
              </button>
            </div>
          </div>

          {!activeItem ? (
            <div
              style={{
                padding: '2.5rem 1rem',
                textAlign: 'center',
                border: '1px dashed var(--line, #cbd5e1)',
                borderRadius: '0.75rem',
                display: 'grid',
                gap: '0.75rem',
                justifyItems: 'center',
              }}
            >
              <p className="meta" style={{ margin: 0 }}>
                {ui.noImageSelected}
              </p>
              <div className="actions">
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <IconPhotoUp size={17} aria-hidden />
                  {ui.addImagesButton}
                </button>
                <button type="button" className="btn" onClick={loadDemoCards}>
                  <IconRestore size={17} aria-hidden />
                  {ui.loadDemosButton}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns:
                    viewMode === 'side' ? 'repeat(auto-fit, minmax(220px, 1fr))' : '1fr',
                  gap: '0.85rem',
                  alignItems: 'stretch',
                }}
              >
                {viewMode === 'side' && (
                  <figure
                    style={{
                      margin: 0,
                      display: 'grid',
                      gridTemplateRows: 'auto 1fr',
                      gap: '0.4rem',
                      minWidth: 0,
                    }}
                  >
                    <figcaption className="row meta" style={{ fontSize: '0.82rem' }}>
                      <strong>{ui.originalLabel}</strong>
                      <span dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {activeItem.width} × {activeItem.height}
                        {ui.pxUnit}
                      </span>
                    </figcaption>
                    <div
                      style={{
                        ...CHECKERBOARD_STYLE,
                        borderRadius: '0.65rem',
                        border: '1px solid var(--line, rgba(15, 23, 42, 0.14))',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '0.5rem',
                        minHeight: '200px',
                        overflow: 'hidden',
                      }}
                    >
                      <canvas
                        ref={originalCanvasRef}
                        aria-label={ui.originalCanvasAria}
                        style={{
                          maxWidth: '100%',
                          maxHeight: '340px',
                          width: 'auto',
                          height: 'auto',
                          display: 'block',
                          borderRadius: '0.25rem',
                        }}
                      />
                    </div>
                  </figure>
                )}

                <figure
                  style={{
                    margin: 0,
                    display: 'grid',
                    gridTemplateRows: 'auto 1fr',
                    gap: '0.4rem',
                    minWidth: 0,
                  }}
                >
                  <figcaption
                    className="row meta"
                    style={{ fontSize: '0.82rem', flexWrap: 'wrap', gap: '0.35rem' }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      <strong>{ui.transformedLabel}</strong>
                      {activeBadges?.rotationLabel && (
                        <span
                          dir="ltr"
                          style={{
                            padding: '0.08rem 0.4rem',
                            borderRadius: '999px',
                            background: 'var(--accent, #2563eb)',
                            color: '#ffffff',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {activeBadges.rotationLabel}
                        </span>
                      )}
                      {activeBadges?.straightenLabel && (
                        <span
                          dir="ltr"
                          style={{
                            padding: '0.08rem 0.4rem',
                            borderRadius: '999px',
                            background: '#0f766e',
                            color: '#ffffff',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {activeBadges.straightenLabel}
                        </span>
                      )}
                      {activeBadges?.hasFlipH && (
                        <span
                          style={{
                            padding: '0.08rem 0.4rem',
                            borderRadius: '999px',
                            background: '#7c3aed',
                            color: '#ffffff',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                          }}
                        >
                          ⇄
                        </span>
                      )}
                      {activeBadges?.hasFlipV && (
                        <span
                          style={{
                            padding: '0.08rem 0.4rem',
                            borderRadius: '999px',
                            background: '#b45309',
                            color: '#ffffff',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                          }}
                        >
                          ⇅
                        </span>
                      )}
                    </span>
                    {activeGeometry && (
                      <span dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {activeGeometry.outputWidth} × {activeGeometry.outputHeight}
                        {ui.pxUnit}
                      </span>
                    )}
                  </figcaption>
                  <div
                    style={{
                      ...CHECKERBOARD_STYLE,
                      position: 'relative',
                      borderRadius: '0.65rem',
                      border: '1px solid var(--line, rgba(15, 23, 42, 0.14))',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '0.5rem',
                      minHeight: '200px',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        position: 'relative',
                        display: 'inline-flex',
                        maxWidth: '100%',
                        maxHeight: viewMode === 'side' ? '340px' : '460px',
                      }}
                    >
                      <canvas
                        ref={transformedCanvasRef}
                        aria-label={ui.transformedCanvasAria}
                        style={{
                          maxWidth: '100%',
                          maxHeight: viewMode === 'side' ? '340px' : '460px',
                          width: 'auto',
                          height: 'auto',
                          display: 'block',
                          borderRadius: '0.25rem',
                        }}
                      />

                      {(showLevelGrid || cropOverlayRect) && (
                        <svg
                          viewBox="0 0 100 100"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                          style={{
                            position: 'absolute',
                            inset: 0,
                            width: '100%',
                            height: '100%',
                            pointerEvents: 'none',
                          }}
                        >
                          {showLevelGrid && (
                            <g stroke="rgba(255, 255, 255, 0.78)" strokeWidth="0.45">
                              <line x1="33.33" y1="0" x2="33.33" y2="100" strokeDasharray="1.8 1.5" />
                              <line x1="66.67" y1="0" x2="66.67" y2="100" strokeDasharray="1.8 1.5" />
                              <line x1="0" y1="33.33" x2="100" y2="33.33" strokeDasharray="1.8 1.5" />
                              <line x1="0" y1="66.67" x2="100" y2="66.67" strokeDasharray="1.8 1.5" />
                              <line
                                x1="0"
                                y1="50"
                                x2="100"
                                y2="50"
                                stroke="#f59e0b"
                                strokeWidth="0.65"
                              />
                              <line
                                x1="50"
                                y1="0"
                                x2="50"
                                y2="100"
                                stroke="#f59e0b"
                                strokeWidth="0.45"
                                strokeOpacity="0.65"
                              />
                            </g>
                          )}
                          {cropOverlayRect && (
                            <rect
                              x={cropOverlayRect.x}
                              y={cropOverlayRect.y}
                              width={cropOverlayRect.w}
                              height={cropOverlayRect.h}
                              fill="none"
                              stroke="#22c55e"
                              strokeWidth="0.85"
                              strokeDasharray="2.4 1.6"
                            />
                          )}
                          {showLevelGrid && activeItem.transform.straightenDeg !== 0 && (
                            <text
                              x="97"
                              y="6"
                              textAnchor="end"
                              fill="#f59e0b"
                              fontSize="4.6"
                              fontWeight="700"
                              style={{ fontVariantNumeric: 'tabular-nums' }}
                            >
                              {activeItem.transform.straightenDeg > 0 ? '+' : ''}
                              {activeItem.transform.straightenDeg}
                              {ui.degUnit}
                            </text>
                          )}
                        </svg>
                      )}
                    </div>
                  </div>
                </figure>
              </div>

              {cropOverlayRect && (
                <p className="meta" style={{ margin: 0, fontSize: '0.8rem' }}>
                  <span style={{ color: '#16a34a', fontWeight: 700 }}>---</span>{' '}
                  {ui.cropPreviewLegend}
                </p>
              )}

              {activeGeometry && (
                <div
                  className="pair"
                  style={{
                    gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                  }}
                >
                  <div className="stat">
                    <span className="meta">{ui.statOutputSize}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {activeGeometry.outputWidth} × {activeGeometry.outputHeight}
                    </strong>
                    <span className="meta" style={{ fontSize: '0.76rem' }}>
                      {activeGeometry.autoCropped ? ui.statCropBadge : ui.statFullBoundsBadge}
                    </span>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.statTotalAngle}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {activeGeometry.totalAngleDeg > 0 ? '+' : ''}
                      {activeGeometry.totalAngleDeg}
                      {ui.degUnit}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.statAreaRetained}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatPercent(lang, activeGeometry.areaRetainedFraction)}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.statModifiedCount}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {modifiedCount} / {queue.length}
                    </strong>
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        {/* Thumbnail Strip & Dropzone */}
        <section
          className="panel stack"
          style={{
            minWidth: 0,
            borderStyle: dragOver ? 'dashed' : undefined,
            borderColor: dragOver ? 'var(--accent, #2563eb)' : undefined,
            background: dragOver ? 'rgba(37, 99, 235, 0.05)' : undefined,
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (e.dataTransfer.files?.length) {
              void handleAddFiles(e.dataTransfer.files);
            }
          }}
        >
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconStack2 size={18} aria-hidden />
              {ui.queueHeading}{' '}
              <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                ({queue.length}/{MAX_BATCH_FILES} {ui.queueCountSuffix})
              </span>
            </strong>
            <div className="actions" style={{ gap: '0.4rem' }}>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={[...ACCEPTED_IMAGE_MIMES, ...ACCEPTED_IMAGE_EXTENSIONS].join(',')}
                style={{ display: 'none' }}
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void handleAddFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
              />
              <button
                type="button"
                className="btn primary"
                onClick={() => fileInputRef.current?.click()}
                style={{ padding: '0.35rem 0.7rem', minHeight: 'auto', fontSize: '0.85rem' }}
              >
                <IconUpload size={15} aria-hidden />
                {ui.addImagesButton}
              </button>
              <button
                type="button"
                className="btn"
                onClick={loadDemoCards}
                style={{ padding: '0.35rem 0.7rem', minHeight: 'auto', fontSize: '0.85rem' }}
              >
                <IconRestore size={15} aria-hidden />
                {ui.loadDemosButton}
              </button>
              {queue.length > 0 && (
                <button
                  type="button"
                  className="btn"
                  onClick={handleClearAll}
                  style={{ padding: '0.35rem 0.7rem', minHeight: 'auto', fontSize: '0.85rem' }}
                >
                  <IconTrash size={15} aria-hidden />
                  {ui.clearQueueButton}
                </button>
              )}
            </div>
          </div>

          <p className="meta" style={{ margin: 0, fontSize: '0.8rem' }}>
            {dragOver ? ui.dropPrompt : ui.queueLimitHint}
          </p>

          {queue.length > 0 && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(128px, 1fr))',
                gap: '0.6rem',
                maxHeight: '300px',
                overflowY: 'auto',
                paddingBlockEnd: '0.15rem',
              }}
            >
              {queue.map((item) => {
                const isSelected = activeItem?.id === item.id;
                const badges = summarizeTransformBadges(item.transform);
                const totalDeg = item.transform.rotationDeg + item.transform.straightenDeg;
                const sx = item.transform.flipH ? -1 : 1;
                const sy = item.transform.flipV ? -1 : 1;
                return (
                  <div
                    key={item.id}
                    style={{
                      position: 'relative',
                      borderRadius: '0.6rem',
                      border: isSelected
                        ? '2px solid var(--accent, #2563eb)'
                        : '1px solid var(--line, rgba(15, 23, 42, 0.14))',
                      padding: '0.35rem',
                      display: 'grid',
                      gap: '0.3rem',
                      background: isSelected ? 'rgba(37, 99, 235, 0.06)' : undefined,
                      minWidth: 0,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      aria-label={`${ui.selectImageAria}: ${item.name}`}
                      aria-pressed={isSelected}
                      style={{
                        border: 'none',
                        padding: 0,
                        background: 'transparent',
                        cursor: 'pointer',
                        display: 'grid',
                        gap: '0.3rem',
                        textAlign: 'start',
                        color: 'inherit',
                        minWidth: 0,
                      }}
                    >
                      <div
                        style={{
                          ...CHECKERBOARD_STYLE,
                          position: 'relative',
                          height: '78px',
                          borderRadius: '0.4rem',
                          overflow: 'hidden',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <img
                          src={item.thumbUrl}
                          alt={item.name}
                          style={{
                            maxWidth: '86%',
                            maxHeight: '86%',
                            objectFit: 'contain',
                            transform: `rotate(${totalDeg}deg) scale(${sx}, ${sy})`,
                            transition: 'transform 120ms ease',
                            display: 'block',
                          }}
                        />
                        {item.isDemo && (
                          <span
                            style={{
                              position: 'absolute',
                              insetBlockStart: '4px',
                              insetInlineStart: '4px',
                              padding: '0.05rem 0.32rem',
                              borderRadius: '999px',
                              background: 'rgba(15, 23, 42, 0.72)',
                              color: '#ffffff',
                              fontSize: '0.62rem',
                              fontWeight: 700,
                            }}
                          >
                            {ui.demoBadge}
                          </span>
                        )}
                      </div>

                      <div
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                        dir="ltr"
                        title={item.name}
                      >
                        {item.name}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '0.2rem',
                          alignItems: 'center',
                          minHeight: '1.1rem',
                        }}
                      >
                        {!badges.isModified ? (
                          <span className="meta" style={{ fontSize: '0.66rem' }}>
                            {ui.badgeOriginal}
                          </span>
                        ) : (
                          <>
                            {badges.rotationLabel && (
                              <span
                                dir="ltr"
                                style={{
                                  padding: '0.02rem 0.3rem',
                                  borderRadius: '0.25rem',
                                  background: 'var(--accent, #2563eb)',
                                  color: '#ffffff',
                                  fontSize: '0.64rem',
                                  fontWeight: 700,
                                  fontVariantNumeric: 'tabular-nums',
                                }}
                              >
                                {badges.rotationLabel}
                              </span>
                            )}
                            {badges.straightenLabel && (
                              <span
                                dir="ltr"
                                style={{
                                  padding: '0.02rem 0.3rem',
                                  borderRadius: '0.25rem',
                                  background: '#0f766e',
                                  color: '#ffffff',
                                  fontSize: '0.64rem',
                                  fontWeight: 700,
                                  fontVariantNumeric: 'tabular-nums',
                                }}
                              >
                                {badges.straightenLabel}
                              </span>
                            )}
                            {badges.hasFlipH && (
                              <span
                                title={ui.badgeFlipH}
                                style={{
                                  padding: '0.02rem 0.3rem',
                                  borderRadius: '0.25rem',
                                  background: '#7c3aed',
                                  color: '#ffffff',
                                  fontSize: '0.64rem',
                                  fontWeight: 700,
                                }}
                              >
                                ⇄
                              </span>
                            )}
                            {badges.hasFlipV && (
                              <span
                                title={ui.badgeFlipV}
                                style={{
                                  padding: '0.02rem 0.3rem',
                                  borderRadius: '0.25rem',
                                  background: '#b45309',
                                  color: '#ffffff',
                                  fontSize: '0.64rem',
                                  fontWeight: 700,
                                }}
                              >
                                ⇅
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.id)}
                      aria-label={`${ui.removeImageAria}: ${item.name}`}
                      style={{
                        position: 'absolute',
                        insetBlockStart: '6px',
                        insetInlineEnd: '6px',
                        width: '20px',
                        height: '20px',
                        borderRadius: '999px',
                        border: 'none',
                        background: 'rgba(15, 23, 42, 0.72)',
                        color: '#ffffff',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 0,
                      }}
                    >
                      <IconX size={12} aria-hidden />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Active Image Geometry Table */}
        {activeItem && activeGeometry && (
          <section className="panel stack" style={{ minWidth: 0 }}>
            <strong>{ui.detailsHeading}</strong>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colProperty}</th>
                    <th>{ui.colValue}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{ui.rowSourceFile}</td>
                    <td dir="ltr">
                      {activeItem.name}
                      {activeItem.sizeBytes > 0 ? ` (${formatByteSize(activeItem.sizeBytes)})` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowSourceDims}</td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {activeItem.width} × {activeItem.height}
                      {ui.pxUnit}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowQuarterTurn}</td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {activeItem.transform.rotationDeg}
                      {ui.degUnit}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowStraighten}</td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {activeItem.transform.straightenDeg > 0 ? '+' : ''}
                      {activeItem.transform.straightenDeg}
                      {ui.degUnit}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowFlipState}</td>
                    <td>{flipStateText}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowFullBounds}</td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {activeGeometry.rotatedWidth} × {activeGeometry.rotatedHeight}
                      {ui.pxUnit}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowCropBounds}</td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {activeGeometry.cropRect.roundedWidth} ×{' '}
                      {activeGeometry.cropRect.roundedHeight}
                      {ui.pxUnit} ({formatPercent(lang, activeGeometry.cropRect.areaRetainedFraction)})
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowFinalDims}</td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      <strong>
                        {activeGeometry.outputWidth} × {activeGeometry.outputHeight}
                        {ui.pxUnit}
                      </strong>
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowOutputMime}</td>
                    <td dir="ltr">{formatMimeLabel(activeOutputMime)}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowOutputName}</td>
                    <td>
                      <code className="output" dir="ltr">
                        {activeOutputName}
                      </code>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>

      {/* ---------------- Controls & Export Column ---------------- */}
      <div className="stack" style={{ minWidth: 0 }}>
        {/* Scope + Quick Actions */}
        <section className="panel stack">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconAdjustments size={18} aria-hidden />
            {ui.scopeHeading}
          </strong>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '0.45rem',
            }}
          >
            <button
              type="button"
              className={editScope === 'all' ? 'btn primary' : 'btn'}
              aria-pressed={editScope === 'all'}
              onClick={() => setEditScope('all')}
              style={{ justifyContent: 'center', fontSize: '0.88rem' }}
            >
              {ui.scopeAll}
            </button>
            <button
              type="button"
              className={editScope === 'selected' ? 'btn primary' : 'btn'}
              aria-pressed={editScope === 'selected'}
              onClick={() => setEditScope('selected')}
              style={{ justifyContent: 'center', fontSize: '0.88rem' }}
            >
              {ui.scopeSelected}
            </button>
          </div>
          <p className="meta" style={{ margin: 0, fontSize: '0.8rem' }}>
            {editScope === 'all' ? ui.scopeAllHint : ui.scopeSelectedHint}
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: '0.45rem',
            }}
          >
            <button
              type="button"
              className="btn"
              disabled={!activeItem}
              onClick={handleRotateCcw}
              style={{ justifyContent: 'center' }}
            >
              <IconRotate2 size={17} aria-hidden />
              {ui.btnRotateCcw}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!activeItem}
              onClick={handleRotateCw}
              style={{ justifyContent: 'center' }}
            >
              <IconRotateClockwise2 size={17} aria-hidden />
              {ui.btnRotateCw}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!activeItem}
              onClick={handleRotate180}
              style={{ justifyContent: 'center' }}
            >
              <IconRotate size={17} aria-hidden />
              {ui.btnRotate180}
            </button>
            <button
              type="button"
              className={activeItem?.transform.flipH ? 'btn primary' : 'btn'}
              disabled={!activeItem}
              aria-pressed={Boolean(activeItem?.transform.flipH)}
              onClick={handleFlipH}
              style={{ justifyContent: 'center' }}
            >
              <IconFlipHorizontal size={17} aria-hidden />
              {ui.btnFlipH}
            </button>
            <button
              type="button"
              className={activeItem?.transform.flipV ? 'btn primary' : 'btn'}
              disabled={!activeItem}
              aria-pressed={Boolean(activeItem?.transform.flipV)}
              onClick={handleFlipV}
              style={{ justifyContent: 'center' }}
            >
              <IconFlipVertical size={17} aria-hidden />
              {ui.btnFlipV}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!activeItem}
              onClick={handleResetTransform}
              style={{ justifyContent: 'center' }}
            >
              <IconRestore size={17} aria-hidden />
              {ui.btnResetTransform}
            </button>
          </div>
        </section>

        {/* Straighten & Auto-Crop */}
        <section className="panel stack">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconScissors size={18} aria-hidden />
            {ui.straightenHeading}
          </strong>

          <Range
            label={ui.straightenSliderLabel}
            value={activeItem?.transform.straightenDeg ?? 0}
            min={MIN_STRAIGHTEN_DEG}
            max={MAX_STRAIGHTEN_DEG}
            step={STRAIGHTEN_STEP_DEG}
            unit={ui.degUnit}
            onChange={handleStraightenChange}
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
            <span className="meta" style={{ fontSize: '0.78rem', marginInlineEnd: '0.2rem' }}>
              {ui.straightenNudgeLabel}
            </span>
            {QUICK_STRAIGHTEN_ANGLES.map((deg) => {
              const isActive = (activeItem?.transform.straightenDeg ?? 0) === deg;
              return (
                <button
                  key={deg}
                  type="button"
                  disabled={!activeItem}
                  className={isActive ? 'btn primary' : 'btn'}
                  onClick={() => handleStraightenChange(deg)}
                  dir="ltr"
                  style={{
                    padding: '0.22rem 0.5rem',
                    minHeight: 'auto',
                    fontSize: '0.78rem',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {deg > 0 ? `+${deg}` : deg}
                  {ui.degUnit}
                </button>
              );
            })}
          </div>

          <label
            className="row"
            style={{
              cursor: 'pointer',
              justifyContent: 'space-between',
              gap: '0.75rem',
              paddingBlockStart: '0.25rem',
            }}
          >
            <span style={{ display: 'grid', gap: '0.15rem' }}>
              <strong>{ui.autoCropLabel}</strong>
              <span className="meta" style={{ fontSize: '0.78rem' }}>
                {ui.autoCropHint}
              </span>
            </span>
            <input
              type="checkbox"
              checked={autoCrop}
              onChange={(e) => setAutoCrop(e.target.checked)}
              style={{ width: '1.15rem', height: '1.15rem', flexShrink: 0 }}
            />
          </label>

          {!autoCrop && (
            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta" style={{ fontSize: '0.82rem' }}>
                {ui.fillModeLabel}
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.4rem' }}>
                {(
                  [
                    ['white', ui.fillWhite],
                    ['black', ui.fillBlack],
                    ['transparent', ui.fillTransparent],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    className={fillMode === mode ? 'btn primary' : 'btn'}
                    aria-pressed={fillMode === mode}
                    onClick={() => setFillMode(mode)}
                    style={{
                      padding: '0.35rem 0.45rem',
                      minHeight: 'auto',
                      fontSize: '0.82rem',
                      justifyContent: 'center',
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {showJpegTransparencyWarning && (
                <p className="meta" style={{ margin: 0, fontSize: '0.78rem' }}>
                  {ui.jpegTransparencyNote}
                </p>
              )}
            </div>
          )}
        </section>

        {/* Export & ZIP Panel */}
        <section className="panel stack">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconFileDownload size={18} aria-hidden />
            {ui.exportHeading}
          </strong>

          <label className="stack" style={{ gap: '0.25rem' }}>
            <span className="meta" style={{ fontSize: '0.82rem' }}>
              {ui.formatLabel}
            </span>
            <select
              value={outputFormat}
              onChange={(e) => setOutputFormat(e.target.value as OutputFormat)}
            >
              {OUTPUT_FORMATS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt === 'original'
                    ? ui.formatOriginal
                    : fmt === 'image/png'
                      ? ui.formatPng
                      : fmt === 'image/jpeg'
                        ? ui.formatJpeg
                        : ui.formatWebp}
                </option>
              ))}
            </select>
          </label>

          {showQualitySlider ? (
            <Range
              label={ui.qualityLabel}
              value={qualityPct}
              min={MIN_QUALITY_PCT}
              max={MAX_QUALITY_PCT}
              step={1}
              unit={ui.percentUnit}
              onChange={(v) => setQualityPct(clampQualityPct(v))}
            />
          ) : (
            <p className="meta" style={{ margin: 0, fontSize: '0.78rem' }}>
              {ui.qualityPngNote}
            </p>
          )}

          <label className="stack" style={{ gap: '0.25rem' }}>
            <span className="meta" style={{ fontSize: '0.82rem' }}>
              {ui.suffixLabel}
            </span>
            <input
              type="text"
              dir="ltr"
              value={suffix}
              maxLength={MAX_SUFFIX_LENGTH}
              placeholder={ui.suffixPlaceholder}
              onChange={(e) => setSuffix(sanitizeSuffix(e.target.value))}
            />
          </label>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
            <span className="meta" style={{ fontSize: '0.76rem' }}>
              {ui.suffixPresetsLabel}
            </span>
            {[ui.suffixPresetRotated, ui.suffixPresetFlipped, ui.suffixPresetStraight].map(
              (preset) => (
                <button
                  key={preset}
                  type="button"
                  className={suffix === preset ? 'btn primary' : 'btn'}
                  dir="ltr"
                  onClick={() => setSuffix(preset)}
                  style={{ padding: '0.2rem 0.5rem', minHeight: 'auto', fontSize: '0.76rem' }}
                >
                  {preset}
                </button>
              ),
            )}
          </div>

          {activeOutputName && (
            <div className="stack" style={{ gap: '0.2rem' }}>
              <span className="meta" style={{ fontSize: '0.78rem' }}>
                {ui.outputPreviewLabel}
              </span>
              <code className="output" dir="ltr" style={{ wordBreak: 'break-all' }}>
                {activeOutputName}
              </code>
            </div>
          )}

          <div className="stack" style={{ gap: '0.5rem' }}>
            <button
              type="button"
              className="btn primary"
              disabled={queue.length === 0 || exportProgress.active}
              onClick={() => void handleDownloadZip()}
              style={{ justifyContent: 'center' }}
            >
              <IconFileDownload size={18} aria-hidden />
              {ui.downloadZipButton}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!activeItem || exportProgress.active}
              onClick={() => void handleDownloadSelected()}
              style={{ justifyContent: 'center' }}
            >
              <IconDownload size={18} aria-hidden />
              {ui.downloadSelectedButton}
            </button>
          </div>

          {(exportProgress.active || exportProgress.finished) && (
            <div
              aria-live="polite"
              className="row"
              style={{
                padding: '0.5rem 0.65rem',
                borderRadius: '0.5rem',
                background: exportProgress.finished
                  ? 'rgba(22, 163, 74, 0.1)'
                  : 'rgba(37, 99, 235, 0.08)',
                fontSize: '0.84rem',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                {exportProgress.finished && <IconCheck size={16} aria-hidden />}
                {exportProgress.active
                  ? `${ui.exportingStatus} ${exportProgress.done} ${ui.exportOfLabel} ${exportProgress.total}...`
                  : exportProgress.mode === 'zip'
                    ? `${ui.exportZipDone} (${exportProgress.total})`
                    : ui.exportSingleDone}
              </span>
            </div>
          )}

          <p
            className="meta"
            style={{
              margin: 0,
              fontSize: '0.78rem',
              display: 'inline-flex',
              alignItems: 'flex-start',
              gap: '0.4rem',
            }}
          >
            <IconShieldCheck size={16} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            <span>{ui.privacyNote}</span>
          </p>
        </section>
      </div>
    </div>
  );
}
