import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconArrowsLeftRight,
  IconCheck,
  IconCode,
  IconColumns,
  IconContrast,
  IconDownload,
  IconFlipHorizontal,
  IconInfoCircle,
  IconPhoto,
  IconPhotoUp,
  IconRefresh,
  IconRestore,
  IconTypography,
  IconUpload,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCEPTED_IMAGE_EXTENSIONS,
  ACCEPTED_IMAGE_MIMES,
  buildDiffHeatmapRgba,
  buildEmbedHtml,
  buildExportFilename,
  clamp,
  COMPARE_MODES,
  computeAspectRatioInfo,
  computeDiagonalBeforePolygon,
  computeDiagonalClipSegment,
  computeFitRect,
  computeHandlePoint,
  computePixelDiffStats,
  computePositionFromPointer,
  computeSheetLayout,
  computeStageDimensions,
  DEFAULT_DIVIDER_COLOR,
  DEFAULT_LABEL_BG_COLOR,
  DEFAULT_SETTINGS,
  DEFAULT_SHEET_BG_COLOR,
  DEMO_AFTER_NAME,
  DEMO_BEFORE_NAME,
  DEMO_HEIGHT,
  DEMO_WIDTH,
  DIFF_PALETTES,
  DIFF_SAMPLE_MAX_DIM,
  EXPORT_FORMATS,
  FIT_MODES,
  formatByteSize,
  HANDLE_STYLES,
  hexToRgba,
  isValidHexColor,
  LABEL_POSITIONS,
  MAX_ANGLE_DEG,
  MAX_DIFF_GAIN,
  MAX_DIFF_THRESHOLD,
  MAX_DIVIDER_WIDTH,
  MAX_EMBED_DIM,
  MAX_FRAME_WIDTH,
  MAX_LABEL_FONT_PX,
  MAX_LABEL_LENGTH,
  MAX_LABEL_OPACITY,
  MAX_POSITION,
  MAX_QUALITY,
  MAX_SHEET_GAP,
  MAX_SHEET_TITLE_LENGTH,
  MAX_STAGE_DIM,
  MAX_VIGNETTE,
  MIN_ANGLE_DEG,
  MIN_DIFF_GAIN,
  MIN_DIFF_THRESHOLD,
  MIN_DIVIDER_WIDTH,
  MIN_FRAME_WIDTH,
  MIN_LABEL_FONT_PX,
  MIN_LABEL_OPACITY,
  MIN_POSITION,
  MIN_QUALITY,
  MIN_SHEET_GAP,
  MIN_VIGNETTE,
  normalizeHexColor,
  sanitizeFilenameStem,
  stepPositionFromKey,
  validateImageFileMeta,
  type CompareMode,
  type CompareSettings,
  type DiffPalette,
  type ExportFormat,
  type FitMode,
  type HandleStyle,
  type LabelPosition,
  type PixelDiffStats,
} from './compare';

type ImageAsset = {
  id: string;
  name: string;
  width: number;
  height: number;
  sizeBytes: number;
  source: HTMLCanvasElement | HTMLImageElement;
  thumbUrl: string;
  objectUrl: string | null;
  isDemo: boolean;
};

type SampledPair = {
  width: number;
  height: number;
  beforeRgba: Uint8ClampedArray;
  afterRgba: Uint8ClampedArray;
};

type ExportStatus = {
  kind: 'idle' | 'ok' | 'error';
  message: string;
};

function drawRoundedRect(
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

function drawArchitecturalScene(ctx: CanvasRenderingContext2D, w: number, h: number, graded: boolean): void {
  const horizonY = h * 0.56;

  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  if (graded) {
    sky.addColorStop(0.0, '#10253A');
    sky.addColorStop(0.38, '#234C6A');
    sky.addColorStop(0.68, '#C87856');
    sky.addColorStop(0.88, '#F2AD6E');
    sky.addColorStop(1.0, '#FCE0A8');
  } else {
    sky.addColorStop(0.0, '#5A6775');
    sky.addColorStop(0.45, '#7E8A96');
    sky.addColorStop(0.8, '#AEB6BE');
    sky.addColorStop(1.0, '#CFD5DA');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizonY + 4);

  // Soft solar glow
  const sunX = w * 0.22;
  const sunY = horizonY - h * 0.04;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, w * 0.42);
  if (graded) {
    sunGlow.addColorStop(0.0, 'rgba(255, 244, 210, 0.92)');
    sunGlow.addColorStop(0.14, 'rgba(252, 193, 118, 0.55)');
    sunGlow.addColorStop(0.45, 'rgba(218, 120, 74, 0.16)');
    sunGlow.addColorStop(1.0, 'rgba(218, 120, 74, 0)');
  } else {
    sunGlow.addColorStop(0.0, 'rgba(232, 236, 240, 0.48)');
    sunGlow.addColorStop(0.35, 'rgba(210, 216, 222, 0.14)');
    sunGlow.addColorStop(1.0, 'rgba(210, 216, 222, 0)');
  }
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, horizonY + h * 0.12);

  // Layered cloud streaks
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const cx = w * (0.12 + i * 0.16);
    const cy = h * (0.15 + (i % 3) * 0.07);
    const cw = w * (0.16 + (i % 2) * 0.08);
    const ch = h * (0.016 + (i % 3) * 0.006);
    const cg = ctx.createLinearGradient(cx - cw / 2, cy, cx + cw / 2, cy);
    if (graded) {
      cg.addColorStop(0, 'rgba(255, 214, 158, 0)');
      cg.addColorStop(0.45, 'rgba(255, 206, 146, 0.28)');
      cg.addColorStop(1, 'rgba(210, 120, 88, 0)');
    } else {
      cg.addColorStop(0, 'rgba(235, 238, 242, 0)');
      cg.addColorStop(0.5, 'rgba(230, 234, 238, 0.22)');
      cg.addColorStop(1, 'rgba(220, 224, 228, 0)');
    }
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw / 2, ch, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Distant coastal ridge
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(w * 0.08, horizonY - h * 0.04);
  ctx.quadraticCurveTo(w * 0.18, horizonY - h * 0.09, w * 0.3, horizonY - h * 0.03);
  ctx.quadraticCurveTo(w * 0.42, horizonY - h * 0.07, w * 0.54, horizonY - h * 0.015);
  ctx.lineTo(w, horizonY);
  ctx.closePath();
  ctx.fillStyle = graded ? '#35495E' : '#7C858E';
  ctx.fill();

  // Sea band
  const sea = ctx.createLinearGradient(0, horizonY, 0, h * 0.69);
  if (graded) {
    sea.addColorStop(0, '#446179');
    sea.addColorStop(0.5, '#1D4158');
    sea.addColorStop(1, '#122B3B');
  } else {
    sea.addColorStop(0, '#8A949E');
    sea.addColorStop(1, '#6D7680');
  }
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizonY, w, h * 0.14);

  // Sun reflection shimmer on distant sea
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const ry = horizonY + 4 + i * 5.2;
    const rw = (w * 0.18) * (0.35 + (i % 4) * 0.2);
    const rx = sunX + Math.sin(i * 1.9) * 28 - rw / 2;
    ctx.fillStyle = graded
      ? `rgba(255, 214, 148, ${(0.36 - i * 0.017).toFixed(3)})`
      : `rgba(225, 228, 232, ${(0.18 - i * 0.008).toFixed(3)})`;
    ctx.fillRect(rx, ry, rw, 2);
  }
  ctx.restore();

  // Ground terrace plane
  const deckTop = h * 0.66;
  const deck = ctx.createLinearGradient(0, deckTop, w, h);
  if (graded) {
    deck.addColorStop(0, '#6E5F52');
    deck.addColorStop(0.45, '#4A433E');
    deck.addColorStop(1, '#2D2B2A');
  } else {
    deck.addColorStop(0, '#888B8D');
    deck.addColorStop(0.5, '#727577');
    deck.addColorStop(1, '#5D6062');
  }
  ctx.fillStyle = deck;
  ctx.fillRect(0, deckTop, w, h - deckTop);

  // Perspective paving grid on terrace
  ctx.save();
  ctx.strokeStyle = graded ? 'rgba(28, 22, 18, 0.34)' : 'rgba(65, 68, 72, 0.28)';
  ctx.lineWidth = 1.5;
  for (let r = 1; r <= 6; r++) {
    const y = deckTop + Math.pow(r / 6, 1.45) * (h - deckTop);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  const vanishX = w * 0.34;
  for (let c = -4; c <= 14; c++) {
    const bx = c * (w * 0.12);
    ctx.beginPath();
    ctx.moveTo(vanishX + (bx - vanishX) * 0.28, deckTop);
    ctx.lineTo(bx, h);
    ctx.stroke();
  }
  ctx.restore();

  // Infinity reflecting pool
  const poolX = w * 0.06;
  const poolY = h * 0.72;
  const poolW = w * 0.64;
  const poolH = h * 0.2;
  const poolGrad = ctx.createLinearGradient(poolX, poolY, poolX + poolW, poolY + poolH);
  if (graded) {
    poolGrad.addColorStop(0, '#D48A5A');
    poolGrad.addColorStop(0.28, '#285F75');
    poolGrad.addColorStop(0.65, '#133C52');
    poolGrad.addColorStop(1, '#0D2636');
  } else {
    poolGrad.addColorStop(0, '#8E99A2');
    poolGrad.addColorStop(0.5, '#6B7883');
    poolGrad.addColorStop(1, '#58626B');
  }
  ctx.fillStyle = poolGrad;
  ctx.beginPath();
  ctx.moveTo(poolX + 36, poolY);
  ctx.lineTo(poolX + poolW, poolY);
  ctx.lineTo(poolX + poolW + 64, poolY + poolH);
  ctx.lineTo(poolX - 24, poolY + poolH);
  ctx.closePath();
  ctx.fill();

  // Pool stone coping
  ctx.strokeStyle = graded ? '#C4B39D' : '#9AA0A4';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Main architectural concrete pavilion (upper right & center)
  const bLeft = w * 0.36;
  const bTop = h * 0.24;
  const bRight = w * 0.94;
  const bBottom = h * 0.705;

  // Rear concrete volume
  ctx.fillStyle = graded ? '#D5C3AD' : '#A9ADB0';
  ctx.fillRect(bLeft + 52, bTop + 44, bRight - bLeft - 52, bBottom - bTop - 44);

  // Subtle vertical board-formed concrete texture
  ctx.save();
  ctx.strokeStyle = graded ? 'rgba(85, 64, 48, 0.10)' : 'rgba(72, 76, 80, 0.08)';
  ctx.lineWidth = 1;
  for (let x = bLeft + 62; x < bRight; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, bTop + 44);
    ctx.lineTo(x, bBottom);
    ctx.stroke();
  }
  ctx.restore();

  // Recessed interior glazed living hall
  const glassX = bLeft + 94;
  const glassY = bTop + 126;
  const glassW = w * 0.34;
  const glassH = bBottom - glassY;
  const interior = ctx.createLinearGradient(glassX, glassY, glassX, glassY + glassH);
  if (graded) {
    interior.addColorStop(0, '#4E311D');
    interior.addColorStop(0.32, '#B6723B');
    interior.addColorStop(0.75, '#764624');
    interior.addColorStop(1, '#312016');
  } else {
    interior.addColorStop(0, '#5E646B');
    interior.addColorStop(0.5, '#4E545A');
    interior.addColorStop(1, '#3E4348');
  }
  ctx.fillStyle = interior;
  ctx.fillRect(glassX, glassY, glassW, glassH);

  // Warm interior pendant lights
  const pendants = [0.22, 0.5, 0.78];
  for (const frac of pendants) {
    const px = glassX + glassW * frac;
    const py = glassY + 46;
    ctx.strokeStyle = graded ? '#2B1B11' : '#3C4044';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, glassY);
    ctx.lineTo(px, py);
    ctx.stroke();

    const glow = ctx.createRadialGradient(px, py + 8, 2, px, py + 12, 86);
    if (graded) {
      glow.addColorStop(0, 'rgba(255, 242, 200, 0.96)');
      glow.addColorStop(0.24, 'rgba(255, 189, 102, 0.58)');
      glow.addColorStop(1, 'rgba(255, 160, 68, 0)');
    } else {
      glow.addColorStop(0, 'rgba(220, 224, 228, 0.25)');
      glow.addColorStop(1, 'rgba(200, 204, 208, 0)');
    }
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px, py + 12, 86, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = graded ? '#FFF3D1' : '#C6CCD2';
    ctx.beginPath();
    ctx.arc(px, py + 5, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Interior sofa silhouette & vertical mullions
  ctx.fillStyle = graded ? '#2D1D14' : '#3E4347';
  drawRoundedRect(ctx, glassX + 46, glassY + glassH - 56, glassW - 110, 42, 6);
  ctx.fill();

  // Glass reflection streaks
  ctx.save();
  ctx.fillStyle = graded ? 'rgba(255, 224, 182, 0.14)' : 'rgba(235, 240, 245, 0.12)';
  ctx.beginPath();
  ctx.moveTo(glassX + 20, glassY);
  ctx.lineTo(glassX + 100, glassY);
  ctx.lineTo(glassX + 20, glassY + glassH);
  ctx.lineTo(glassX - 24, glassY + glassH);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Black aluminum window mullions
  ctx.strokeStyle = '#181C20';
  ctx.lineWidth = 4;
  ctx.strokeRect(glassX, glassY, glassW, glassH);
  for (let m = 1; m < 4; m++) {
    const mx = glassX + (glassW * m) / 4;
    ctx.beginPath();
    ctx.moveTo(mx, glassY);
    ctx.lineTo(mx, glassY + glassH);
    ctx.stroke();
  }

  // Right-hand timber louver screen
  const louverX = glassX + glassW + 22;
  const louverW = bRight - louverX - 20;
  ctx.fillStyle = graded ? '#332016' : '#565A5E';
  ctx.fillRect(louverX, glassY, louverW, glassH);
  for (let lx = louverX + 6; lx < louverX + louverW - 4; lx += 11) {
    ctx.fillStyle = graded ? '#9F5E34' : '#7D7B78';
    ctx.fillRect(lx, glassY, 6, glassH);
  }

  // Dramatic cantilevered roof slab
  const slabTop = bTop + 16;
  const slabH = 74;
  const slab = ctx.createLinearGradient(bLeft, slabTop, bRight, slabTop + slabH);
  if (graded) {
    slab.addColorStop(0, '#F0CAA0');
    slab.addColorStop(0.28, '#D7BE9F');
    slab.addColorStop(0.75, '#8A7B6E');
    slab.addColorStop(1, '#584E48');
  } else {
    slab.addColorStop(0, '#C4C8CC');
    slab.addColorStop(0.5, '#A6AAAC');
    slab.addColorStop(1, '#8A8F93');
  }
  ctx.fillStyle = slab;
  ctx.beginPath();
  ctx.moveTo(bLeft - 48, slabTop + 10);
  ctx.lineTo(bRight + 32, slabTop - 16);
  ctx.lineTo(bRight + 32, slabTop + slabH - 12);
  ctx.lineTo(bLeft - 48, slabTop + slabH);
  ctx.closePath();
  ctx.fill();

  // Dark underside soffit shadow
  ctx.fillStyle = graded ? '#2F221A' : '#5B6065';
  ctx.beginPath();
  ctx.moveTo(bLeft - 48, slabTop + slabH);
  ctx.lineTo(bRight + 32, slabTop + slabH - 12);
  ctx.lineTo(bRight + 10, slabTop + slabH + 22);
  ctx.lineTo(bLeft + 24, slabTop + slabH + 22);
  ctx.closePath();
  ctx.fill();

  // Slim warm golden-hour rim highlight along left concrete edge
  if (graded) {
    ctx.fillStyle = 'rgba(255, 224, 168, 0.88)';
    ctx.fillRect(bLeft - 48, slabTop + 10, 6, slabH - 10);
  }

  // Structural column supporting cantilever
  const colX = bLeft + 34;
  ctx.fillStyle = graded ? '#45362C' : '#65696D';
  ctx.fillRect(colX, slabTop + slabH + 22, 22, bBottom - (slabTop + slabH + 22));
  if (graded) {
    ctx.fillStyle = 'rgba(255, 198, 128, 0.6)';
    ctx.fillRect(colX, slabTop + slabH + 22, 4, bBottom - (slabTop + slabH + 22));
  }

  // Pool reflection of warm glowing windows
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(poolX + 36, poolY);
  ctx.lineTo(poolX + poolW, poolY);
  ctx.lineTo(poolX + poolW + 64, poolY + poolH);
  ctx.lineTo(poolX - 24, poolY + poolH);
  ctx.closePath();
  ctx.clip();

  if (graded) {
    const winRef = ctx.createLinearGradient(0, poolY, 0, poolY + poolH);
    winRef.addColorStop(0, 'rgba(255, 178, 86, 0.44)');
    winRef.addColorStop(0.7, 'rgba(235, 134, 62, 0.14)');
    winRef.addColorStop(1, 'rgba(235, 134, 62, 0)');
    ctx.fillStyle = winRef;
    ctx.fillRect(glassX - 20, poolY, glassW + 24, poolH);
  }

  // Crisp water ripples
  for (let i = 0; i < 22; i++) {
    const ry = poolY + 8 + i * 7.2;
    const rx = poolX + ((i * 89) % (poolW - 80));
    const rw = 54 + (i % 5) * 28;
    ctx.fillStyle = graded
      ? i % 3 === 0
        ? 'rgba(255, 224, 172, 0.25)'
        : 'rgba(130, 200, 220, 0.16)'
      : 'rgba(220, 228, 235, 0.14)';
    ctx.fillRect(rx, ry, rw, 1.8);
  }
  ctx.restore();

  // Cypress silhouettes on far left for depth
  const drawCypress = (cx: number, baseY: number, height: number, width: number) => {
    ctx.fillStyle = graded ? '#1B2D24' : '#565F5D';
    ctx.beginPath();
    ctx.moveTo(cx, baseY - height);
    ctx.quadraticCurveTo(cx + width, baseY - height * 0.45, cx + width * 0.55, baseY);
    ctx.lineTo(cx - width * 0.55, baseY);
    ctx.quadraticCurveTo(cx - width, baseY - height * 0.45, cx, baseY - height);
    ctx.closePath();
    ctx.fill();
    if (graded) {
      ctx.fillStyle = 'rgba(255, 194, 118, 0.28)';
      ctx.beginPath();
      ctx.moveTo(cx, baseY - height);
      ctx.quadraticCurveTo(cx + width * 0.4, baseY - height * 0.55, cx + 2, baseY);
      ctx.lineTo(cx - width * 0.5, baseY);
      ctx.quadraticCurveTo(cx - width, baseY - height * 0.45, cx, baseY - height);
      ctx.closePath();
      ctx.fill();
    }
  };

  drawCypress(w * 0.085, deckTop + 18, h * 0.34, 24);
  drawCypress(w * 0.135, deckTop + 16, h * 0.26, 20);

  // Foreground terracotta planter with olive shrub on right
  const px = w * 0.855;
  const py = h * 0.725;
  ctx.fillStyle = graded ? '#9B4F30' : '#797470';
  ctx.beginPath();
  ctx.moveTo(px - 34, py);
  ctx.lineTo(px + 34, py);
  ctx.lineTo(px + 25, py + 58);
  ctx.lineTo(px - 25, py + 58);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = graded ? '#355032' : '#5F6660';
  ctx.beginPath();
  ctx.ellipse(px, py - 24, 42, 34, -0.1, 0, Math.PI * 2);
  ctx.fill();
  if (graded) {
    ctx.fillStyle = 'rgba(242, 188, 108, 0.26)';
    ctx.beginPath();
    ctx.ellipse(px - 14, py - 34, 22, 18, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle ungraded flat lift for "Before" so the contrast pop feels authentic
  if (!graded) {
    ctx.fillStyle = 'rgba(205, 212, 220, 0.14)';
    ctx.fillRect(0, 0, w, h);
  }
}

function createDemoAsset(graded: boolean): ImageAsset {
  const canvas = document.createElement('canvas');
  canvas.width = DEMO_WIDTH;
  canvas.height = DEMO_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    drawArchitecturalScene(ctx, DEMO_WIDTH, DEMO_HEIGHT, graded);
  }
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = 240;
  thumbCanvas.height = 150;
  const tctx = thumbCanvas.getContext('2d');
  if (tctx) {
    tctx.drawImage(canvas, 0, 0, 240, 150);
  }
  return {
    id: graded ? 'demo-after' : 'demo-before',
    name: graded ? DEMO_AFTER_NAME : DEMO_BEFORE_NAME,
    width: DEMO_WIDTH,
    height: DEMO_HEIGHT,
    sizeBytes: Math.round(DEMO_WIDTH * DEMO_HEIGHT * 0.42),
    source: canvas,
    thumbUrl: thumbCanvas.toDataURL('image/jpeg', 0.8),
    objectUrl: null,
    isDemo: true,
  };
}

function drawFittedImage(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement | HTMLImageElement,
  srcW: number,
  srcH: number,
  dstX: number,
  dstY: number,
  dstW: number,
  dstH: number,
  fitMode: FitMode,
): void {
  const rect = computeFitRect(srcW, srcH, dstW, dstH, fitMode);
  ctx.drawImage(
    source,
    rect.srcX,
    rect.srcY,
    rect.srcW,
    rect.srcH,
    dstX + rect.dstX,
    dstY + rect.dstY,
    rect.dstW,
    rect.dstH,
  );
}

function drawPillLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  align: 'left' | 'right' | 'center',
  fontSize: number,
  bgColor: string,
  opacityPct: number,
): void {
  if (!text.trim() || opacityPct <= 0) return;
  ctx.save();
  ctx.font = `600 ${Math.round(fontSize)}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  const metrics = ctx.measureText(text);
  const padX = Math.max(10, Math.round(fontSize * 0.85));
  const padY = Math.max(5, Math.round(fontSize * 0.42));
  const w = metrics.width + padX * 2;
  const h = fontSize + padY * 2;

  let drawX = x;
  if (align === 'right') drawX = x - w;
  else if (align === 'center') drawX = x - w / 2;

  ctx.fillStyle = hexToRgba(bgColor, opacityPct / 100);
  drawRoundedRect(ctx, drawX, y, w, h, h / 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(text, drawX + padX, y + h / 2 + 0.5);
  ctx.restore();
}

function drawVignetteAndFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  vignettePct: number,
  frameWidth: number,
  frameColor: string,
): void {
  if (vignettePct > 0) {
    const cx = w / 2;
    const cy = h / 2;
    const inner = Math.min(w, h) * 0.28;
    const outer = Math.hypot(cx, cy);
    const grad = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, `rgba(6, 10, 18, ${(clamp(vignettePct, 0, 60) / 100).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
  if (frameWidth > 0) {
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = frameWidth * 2;
    ctx.strokeRect(0, 0, w, h);
  }
}

function drawHandleGraphic(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  mode: CompareMode,
  handleStyle: HandleStyle,
  dividerColor: string,
  scale: number,
): void {
  if (handleStyle === 'none') return;
  const s = clamp(scale, 0.75, 2.5);
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
  ctx.shadowBlur = 14 * s;
  ctx.shadowOffsetY = 3 * s;

  if (handleStyle === 'bar') {
    const bw = 10 * s;
    const bh = 54 * s;
    ctx.fillStyle = dividerColor;
    if (mode === 'horizontal') {
      drawRoundedRect(ctx, cx - bh / 2, cy - bw / 2, bh, bw, bw / 2);
    } else {
      drawRoundedRect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, bw / 2);
    }
    ctx.fill();
    ctx.restore();
    return;
  }

  const r = 20 * s;
  ctx.fillStyle = dividerColor;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.2 * s;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (handleStyle === 'arrows') {
    if (mode === 'horizontal') {
      ctx.beginPath();
      ctx.moveTo(cx - 5 * s, cy - 5 * s);
      ctx.lineTo(cx, cy - 10 * s);
      ctx.lineTo(cx + 5 * s, cy - 5 * s);
      ctx.moveTo(cx - 5 * s, cy + 5 * s);
      ctx.lineTo(cx, cy + 10 * s);
      ctx.lineTo(cx + 5 * s, cy + 5 * s);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(cx - 5 * s, cy - 5 * s);
      ctx.lineTo(cx - 10 * s, cy);
      ctx.lineTo(cx - 5 * s, cy + 5 * s);
      ctx.moveTo(cx + 5 * s, cy - 5 * s);
      ctx.lineTo(cx + 10 * s, cy);
      ctx.lineTo(cx + 5 * s, cy + 5 * s);
      ctx.stroke();
    }
  } else if (handleStyle === 'circle') {
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(cx, cy, 4 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function renderComparisonCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  before: ImageAsset,
  after: ImageAsset,
  settings: CompareSettings,
  beforeText: string,
  afterText: string,
  includeHandle: boolean,
  heatmapCanvas: HTMLCanvasElement | null,
  hoverPos: { x: number; y: number } | null,
): void {
  const dividerColor = normalizeHexColor(settings.dividerColor, DEFAULT_DIVIDER_COLOR);
  const labelBgColor = normalizeHexColor(settings.labelBgColor, DEFAULT_LABEL_BG_COLOR);
  const scale = Math.max(0.85, w / 960);

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0B1220';
  ctx.fillRect(0, 0, w, h);

  if (settings.mode === 'side-by-side') {
    const gapPx = Math.round(clamp(settings.sheetGap, MIN_SHEET_GAP, MAX_SHEET_GAP) * 0.5);
    const halfW = (w - gapPx) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, halfW, h);
    ctx.clip();
    drawFittedImage(ctx, before.source, before.width, before.height, 0, 0, halfW, h, settings.fitMode);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(halfW + gapPx, 0, halfW, h);
    ctx.clip();
    drawFittedImage(
      ctx,
      after.source,
      after.width,
      after.height,
      halfW + gapPx,
      0,
      halfW,
      h,
      settings.fitMode,
    );
    ctx.restore();

    // Synced hover crosshair
    if (hoverPos) {
      const lx = clamp(hoverPos.x, 0, halfW);
      const ly = clamp(hoverPos.y, 0, h);
      const rx = halfW + gapPx + lx;
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = Math.max(1.2, 1.5 * scale);
      ctx.setLineDash([4 * scale, 4 * scale]);
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, h);
      ctx.moveTo(0, ly);
      ctx.lineTo(halfW, ly);
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx, h);
      ctx.moveTo(halfW + gapPx, ly);
      ctx.lineTo(w, ly);
      ctx.stroke();
      ctx.restore();
    }
  } else if (settings.mode === 'diff' && heatmapCanvas) {
    ctx.drawImage(heatmapCanvas, 0, 0, w, h);
  } else {
    // Draw full After image first
    drawFittedImage(ctx, after.source, after.width, after.height, 0, 0, w, h, settings.fitMode);

    // Clip and draw Before image
    ctx.save();
    ctx.beginPath();
    if (settings.mode === 'vertical') {
      const x = (clamp(settings.positionPct, 0, 100) / 100) * w;
      ctx.rect(0, 0, x, h);
    } else if (settings.mode === 'horizontal') {
      const y = (clamp(settings.positionPct, 0, 100) / 100) * h;
      ctx.rect(0, 0, w, y);
    } else if (settings.mode === 'diagonal') {
      const poly = computeDiagonalBeforePolygon(w, h, settings.positionPct, settings.angleDeg);
      if (poly.length >= 3) {
        ctx.moveTo(poly[0].x, poly[0].y);
        for (let i = 1; i < poly.length; i++) {
          ctx.lineTo(poly[i].x, poly[i].y);
        }
        ctx.closePath();
      }
    }
    ctx.clip();
    drawFittedImage(ctx, before.source, before.width, before.height, 0, 0, w, h, settings.fitMode);
    ctx.restore();
  }

  // Vignette & outer border frame
  drawVignetteAndFrame(
    ctx,
    w,
    h,
    settings.vignettePct,
    settings.frameWidth * scale,
    dividerColor,
  );

  // Divider line & handle for wipe modes
  if (settings.mode === 'vertical' || settings.mode === 'horizontal' || settings.mode === 'diagonal') {
    const lineW = settings.dividerWidth * scale;
    if (lineW > 0) {
      ctx.save();
      ctx.strokeStyle = dividerColor;
      ctx.lineWidth = lineW;
      ctx.shadowColor = 'rgba(0,0,0,0.28)';
      ctx.shadowBlur = 4 * scale;
      ctx.beginPath();
      if (settings.mode === 'vertical') {
        const x = (clamp(settings.positionPct, 0, 100) / 100) * w;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      } else if (settings.mode === 'horizontal') {
        const y = (clamp(settings.positionPct, 0, 100) / 100) * h;
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      } else {
        const seg = computeDiagonalClipSegment(w, h, settings.positionPct, settings.angleDeg);
        if (seg) {
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    if (includeHandle && settings.handleStyle !== 'none') {
      const hp = computeHandlePoint(w, h, settings.mode, settings.positionPct, settings.angleDeg);
      drawHandleGraphic(ctx, hp.x, hp.y, settings.mode, settings.handleStyle, dividerColor, scale);
    }
  }

  // Pill labels
  if (settings.labelPosition !== 'hidden' && settings.mode !== 'diff') {
    const fontPx = settings.labelFontPx * scale;
    const margin = Math.max(12, Math.round(16 * scale + settings.frameWidth * scale));
    const pillH = fontPx + Math.max(5, Math.round(fontPx * 0.42)) * 2;
    let ly = margin;
    if (settings.labelPosition === 'bottom') ly = h - margin - pillH;
    else if (settings.labelPosition === 'center') ly = (h - pillH) / 2;

    if (settings.mode === 'horizontal') {
      drawPillLabel(ctx, beforeText, margin, margin, 'left', fontPx, labelBgColor, settings.labelOpacityPct);
      drawPillLabel(
        ctx,
        afterText,
        margin,
        h - margin - pillH,
        'left',
        fontPx,
        labelBgColor,
        settings.labelOpacityPct,
      );
    } else if (settings.mode === 'side-by-side') {
      const gapPx = Math.round(clamp(settings.sheetGap, MIN_SHEET_GAP, MAX_SHEET_GAP) * 0.5);
      const halfW = (w - gapPx) / 2;
      drawPillLabel(ctx, beforeText, margin, ly, 'left', fontPx, labelBgColor, settings.labelOpacityPct);
      drawPillLabel(
        ctx,
        afterText,
        halfW + gapPx + margin,
        ly,
        'left',
        fontPx,
        labelBgColor,
        settings.labelOpacityPct,
      );
    } else {
      drawPillLabel(ctx, beforeText, margin, ly, 'left', fontPx, labelBgColor, settings.labelOpacityPct);
      drawPillLabel(ctx, afterText, w - margin, ly, 'right', fontPx, labelBgColor, settings.labelOpacityPct);
    }
  }
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  qualityPct: number,
): Promise<Blob | null> {
  const mime = format === 'jpeg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
  const quality = format === 'png' ? undefined : clamp(qualityPct, MIN_QUALITY, MAX_QUALITY) / 100;
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), mime, quality));
}

function renderEmbedDataUrl(asset: ImageAsset, maxDim: number, fitMode: FitMode, targetW: number, targetH: number): string {
  const scale = Math.min(1, maxDim / Math.max(targetW, targetH));
  const w = Math.max(1, Math.round(targetW * scale));
  const h = Math.max(1, Math.round(targetH * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0B1220';
    ctx.fillRect(0, 0, w, h);
    drawFittedImage(ctx, asset.source, asset.width, asset.height, 0, 0, w, h, fitMode);
  }
  return c.toDataURL('image/webp', 0.86);
}

export default function App({ lang, ui }: AppProps) {
  const isRtl = getLocale(lang).dir === 'rtl';

  const [beforeAsset, setBeforeAsset] = useState<ImageAsset | null>(null);
  const [afterAsset, setAfterAsset] = useState<ImageAsset | null>(null);
  const [settings, setSettings] = useState<CompareSettings>(DEFAULT_SETTINGS);
  const [dividerHexDraft, setDividerHexDraft] = useState(DEFAULT_DIVIDER_COLOR);
  const [labelBgHexDraft, setLabelBgHexDraft] = useState(DEFAULT_LABEL_BG_COLOR);
  const [hexError, setHexError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragTarget, setDragTarget] = useState<'before' | 'after' | null>(null);
  const [exportStatus, setExportStatus] = useState<ExportStatus>({ kind: 'idle', message: '' });
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);
  const [stageWidth, setStageWidth] = useState(860);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const beforeInputRef = useRef<HTMLInputElement | null>(null);
  const afterInputRef = useRef<HTMLInputElement | null>(null);
  const draggingRef = useRef(false);

  // Initialize built-in procedural architectural demo pair immediately on mount
  useEffect(() => {
    const demoBefore = createDemoAsset(false);
    const demoAfter = createDemoAsset(true);
    setBeforeAsset(demoBefore);
    setAfterAsset(demoAfter);
    return () => {
      if (demoBefore.objectUrl) URL.revokeObjectURL(demoBefore.objectUrl);
      if (demoAfter.objectUrl) URL.revokeObjectURL(demoAfter.objectUrl);
    };
  }, []);

  const beforeText = settings.beforeLabel.trim() || ui.defaultBeforeLabel;
  const afterText = settings.afterLabel.trim() || ui.defaultAfterLabel;

  const aspectInfo = useMemo(() => {
    if (!beforeAsset || !afterAsset) return null;
    return computeAspectRatioInfo(
      { width: beforeAsset.width, height: beforeAsset.height },
      { width: afterAsset.width, height: afterAsset.height },
    );
  }, [beforeAsset, afterAsset]);

  const stageDims = useMemo(() => {
    if (!beforeAsset || !afterAsset) return { width: DEMO_WIDTH, height: DEMO_HEIGHT };
    return computeStageDimensions(
      { width: beforeAsset.width, height: beforeAsset.height },
      { width: afterAsset.width, height: afterAsset.height },
      MAX_STAGE_DIM,
    );
  }, [beforeAsset, afterAsset]);

  const sheetLayout = useMemo(() => {
    return computeSheetLayout(
      stageDims.width,
      stageDims.height,
      settings.sheetGap,
      settings.sheetTitle.trim().length > 0,
      settings.frameWidth,
    );
  }, [stageDims.width, stageDims.height, settings.sheetGap, settings.sheetTitle, settings.frameWidth]);

  // Sample normalized pixel buffers once per image pair / fit mode change
  const sampledPair = useMemo<SampledPair | null>(() => {
    if (!beforeAsset || !afterAsset || typeof document === 'undefined') return null;
    const scale = Math.min(1, DIFF_SAMPLE_MAX_DIM / Math.max(stageDims.width, stageDims.height));
    const sw = Math.max(16, Math.round(stageDims.width * scale));
    const sh = Math.max(16, Math.round(stageDims.height * scale));

    const cb = document.createElement('canvas');
    cb.width = sw;
    cb.height = sh;
    const ctxB = cb.getContext('2d', { willReadFrequently: true });
    if (!ctxB) return null;
    ctxB.fillStyle = '#0B1220';
    ctxB.fillRect(0, 0, sw, sh);
    drawFittedImage(ctxB, beforeAsset.source, beforeAsset.width, beforeAsset.height, 0, 0, sw, sh, settings.fitMode);
    const beforeRgba = ctxB.getImageData(0, 0, sw, sh).data;

    const ca = document.createElement('canvas');
    ca.width = sw;
    ca.height = sh;
    const ctxA = ca.getContext('2d', { willReadFrequently: true });
    if (!ctxA) return null;
    ctxA.fillStyle = '#0B1220';
    ctxA.fillRect(0, 0, sw, sh);
    drawFittedImage(ctxA, afterAsset.source, afterAsset.width, afterAsset.height, 0, 0, sw, sh, settings.fitMode);
    const afterRgba = ctxA.getImageData(0, 0, sw, sh).data;

    return { width: sw, height: sh, beforeRgba, afterRgba };
  }, [beforeAsset, afterAsset, stageDims.width, stageDims.height, settings.fitMode]);

  const diffStats = useMemo<PixelDiffStats>(() => {
    if (!sampledPair) {
      return {
        pixelCount: 0,
        changedPixels: 0,
        changedFraction: 0,
        meanLuminanceDelta: 0,
        meanLuminanceDeltaPct: 0,
        meanSignedLuminanceShift: 0,
        maxLuminanceDelta: 0,
        rmse: 0,
        psnrDb: null,
      };
    }
    return computePixelDiffStats(
      sampledPair.beforeRgba,
      sampledPair.afterRgba,
      sampledPair.width,
      sampledPair.height,
      settings.diffThreshold,
    );
  }, [sampledPair, settings.diffThreshold]);

  // Build heatmap offscreen canvas when diff mode is active
  const heatmapCanvas = useMemo<HTMLCanvasElement | null>(() => {
    if (!sampledPair || settings.mode !== 'diff' || typeof document === 'undefined') return null;
    const rgba = buildDiffHeatmapRgba(
      sampledPair.beforeRgba,
      sampledPair.afterRgba,
      sampledPair.width,
      sampledPair.height,
      settings.diffPalette,
      settings.diffThreshold,
      settings.diffGain,
    );
    const c = document.createElement('canvas');
    c.width = sampledPair.width;
    c.height = sampledPair.height;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    const imgData = new ImageData(new Uint8ClampedArray(rgba), sampledPair.width, sampledPair.height);
    ctx.putImageData(imgData, 0, 0);
    return c;
  }, [sampledPair, settings.mode, settings.diffPalette, settings.diffThreshold, settings.diffGain]);

  // Track responsive stage width so canvas stays razor sharp from 320px to 1440px
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const next = Math.round(entries[0]?.contentRect.width || 0);
      if (next > 0) setStageWidth(next);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Live canvas preview render
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !beforeAsset || !afterAsset) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssWidth = Math.max(260, Math.min(1120, stageWidth || stageRef.current?.clientWidth || 860));
    const displayAspect =
      settings.mode === 'side-by-side'
        ? (stageDims.width * 2 + settings.sheetGap * 0.5) / stageDims.height
        : stageDims.width / stageDims.height;
    const cssHeight = Math.max(180, Math.round(cssWidth / Math.max(0.4, displayAspect)));

    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    canvas.style.height = `${cssHeight}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    renderComparisonCanvas(
      ctx,
      cssWidth,
      cssHeight,
      beforeAsset,
      afterAsset,
      settings,
      beforeText,
      afterText,
      true,
      heatmapCanvas,
      hoverPos,
    );
    ctx.restore();
  }, [beforeAsset, afterAsset, stageDims, stageWidth, settings, beforeText, afterText, heatmapCanvas, hoverPos]);

  const updateSetting = useCallback(
    <K extends keyof CompareSettings>(key: K, value: CompareSettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const loadImageFile = useCallback(
    async (slot: 'before' | 'after', file: File) => {
      setFileError(null);
      setExportStatus({ kind: 'idle', message: '' });

      const validation = validateImageFileMeta({
        name: file.name,
        type: file.type,
        size: file.size,
      });
      if (!validation.ok) {
        setFileError(
          validation.code === 'empty'
            ? ui.errorFileEmpty
            : validation.code === 'tooLarge'
              ? ui.errorFileTooLarge
              : ui.errorFileType,
        );
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      try {
        const img = new Image();
        img.decoding = 'async';
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('decode'));
          img.src = objectUrl;
        });

        const nw = Math.max(1, img.naturalWidth || img.width || 1);
        const nh = Math.max(1, img.naturalHeight || img.height || 1);

        // Rasterize SVG or create crisp thumbnail
        let source: HTMLCanvasElement | HTMLImageElement = img;
        if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
          const raster = document.createElement('canvas');
          const scale = Math.min(2, MAX_STAGE_DIM / Math.max(nw, nh));
          raster.width = Math.max(1, Math.round(nw * scale));
          raster.height = Math.max(1, Math.round(nh * scale));
          const rctx = raster.getContext('2d');
          if (rctx) rctx.drawImage(img, 0, 0, raster.width, raster.height);
          source = raster;
        }

        const thumb = document.createElement('canvas');
        thumb.width = 240;
        thumb.height = Math.max(60, Math.round((240 * nh) / nw));
        const tctx = thumb.getContext('2d');
        if (tctx) tctx.drawImage(source, 0, 0, thumb.width, thumb.height);

        const nextAsset: ImageAsset = {
          id: `${slot}-${Date.now()}`,
          name: file.name,
          width: source instanceof HTMLCanvasElement ? source.width : nw,
          height: source instanceof HTMLCanvasElement ? source.height : nh,
          sizeBytes: file.size,
          source,
          thumbUrl: thumb.toDataURL('image/jpeg', 0.8),
          objectUrl,
          isDemo: false,
        };

        if (slot === 'before') {
          setBeforeAsset((prev) => {
            if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
            return nextAsset;
          });
        } else {
          setAfterAsset((prev) => {
            if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
            return nextAsset;
          });
        }
      } catch {
        URL.revokeObjectURL(objectUrl);
        setFileError(ui.errorImageDecode);
      }
    },
    [ui.errorFileEmpty, ui.errorFileTooLarge, ui.errorFileType, ui.errorImageDecode],
  );

  const revertSlotToDemo = useCallback((slot: 'before' | 'after') => {
    setFileError(null);
    const demo = createDemoAsset(slot === 'after');
    if (slot === 'before') {
      setBeforeAsset((prev) => {
        if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
        return demo;
      });
    } else {
      setAfterAsset((prev) => {
        if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
        return demo;
      });
    }
  }, []);

  const handleLoadDemoPair = useCallback(() => {
    setFileError(null);
    setExportStatus({ kind: 'idle', message: '' });
    setBeforeAsset((prev) => {
      if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
      return createDemoAsset(false);
    });
    setAfterAsset((prev) => {
      if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
      return createDemoAsset(true);
    });
  }, []);

  const handleSwapPair = useCallback(() => {
    setExportStatus({ kind: 'idle', message: '' });
    setBeforeAsset(afterAsset);
    setAfterAsset(beforeAsset);
  }, [beforeAsset, afterAsset]);

  const handleResetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    setDividerHexDraft(DEFAULT_DIVIDER_COLOR);
    setLabelBgHexDraft(DEFAULT_LABEL_BG_COLOR);
    setHexError(null);
    setExportStatus({ kind: 'idle', message: '' });
  }, []);

  const updatePointerPosition = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const lx = clamp(clientX - rect.left, 0, rect.width);
      const ly = clamp(clientY - rect.top, 0, rect.height);

      if (settings.mode === 'side-by-side') {
        setHoverPos({ x: lx, y: ly });
        return;
      }
      if (settings.mode === 'diff') return;

      const nextPct = computePositionFromPointer(
        lx,
        ly,
        rect.width,
        rect.height,
        settings.mode,
        settings.angleDeg,
      );
      setSettings((prev) => ({ ...prev, positionPct: nextPct }));
    },
    [settings.mode, settings.angleDeg],
  );

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (settings.mode === 'side-by-side' || settings.mode === 'diff') return;
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updatePointerPosition(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (settings.mode === 'side-by-side') {
      updatePointerPosition(e.clientX, e.clientY);
      return;
    }
    if (!draggingRef.current) return;
    updatePointerPosition(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleSliderKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const next = stepPositionFromKey(settings.positionPct, e.key, e.shiftKey, isRtl);
    if (next !== null) {
      e.preventDefault();
      updateSetting('positionPct', next);
    }
  };

  const handleDropSlot = (slot: 'before' | 'after', e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragTarget(null);
    const file = e.dataTransfer.files?.[0];
    if (file) void loadImageFile(slot, file);
  };

  const handleDividerHexChange = (val: string) => {
    setDividerHexDraft(val);
    if (isValidHexColor(val)) {
      setHexError(null);
      updateSetting('dividerColor', normalizeHexColor(val, DEFAULT_DIVIDER_COLOR));
    } else if (val.trim().length >= 4) {
      setHexError(ui.errorHexInvalid);
    }
  };

  const handleLabelBgHexChange = (val: string) => {
    setLabelBgHexDraft(val);
    if (isValidHexColor(val)) {
      setHexError(null);
      updateSetting('labelBgColor', normalizeHexColor(val, DEFAULT_LABEL_BG_COLOR));
    } else if (val.trim().length >= 4) {
      setHexError(ui.errorHexInvalid);
    }
  };

  const handleExportSnapshot = async () => {
    if (!beforeAsset || !afterAsset) return;
    setExportStatus({ kind: 'idle', message: '' });
    try {
      const c = document.createElement('canvas');
      c.width = stageDims.width;
      c.height = stageDims.height;
      const ctx = c.getContext('2d');
      if (!ctx) throw new Error('ctx');
      renderComparisonCanvas(
        ctx,
        stageDims.width,
        stageDims.height,
        beforeAsset,
        afterAsset,
        settings,
        beforeText,
        afterText,
        false,
        heatmapCanvas,
        null,
      );
      const blob = await canvasToBlob(c, settings.exportFormat, settings.exportQualityPct);
      if (!blob) throw new Error('blob');
      const kind = settings.mode === 'diff' ? 'diff' : 'split';
      const filename = buildExportFilename(beforeAsset.name, kind, settings.exportFormat);
      downloadBlob(blob, filename);
      setExportStatus({ kind: 'ok', message: `${ui.exportDonePrefix}: ${filename}` });
    } catch {
      setExportStatus({ kind: 'error', message: ui.errorExport });
    }
  };

  const handleExportSheet = async () => {
    if (!beforeAsset || !afterAsset) return;
    setExportStatus({ kind: 'idle', message: '' });
    try {
      const layout = computeSheetLayout(
        stageDims.width,
        stageDims.height,
        settings.sheetGap,
        settings.sheetTitle.trim().length > 0,
        settings.frameWidth,
      );
      const c = document.createElement('canvas');
      c.width = layout.totalWidth;
      c.height = layout.totalHeight;
      const ctx = c.getContext('2d');
      if (!ctx) throw new Error('ctx');

      ctx.fillStyle = DEFAULT_SHEET_BG_COLOR;
      ctx.fillRect(0, 0, layout.totalWidth, layout.totalHeight);

      if (layout.headerHeight > 0) {
        const titleFont = Math.max(20, Math.min(34, Math.round(layout.headerHeight * 0.44)));
        ctx.fillStyle = '#F1F5F9';
        ctx.font = `600 ${titleFont}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          settings.sheetTitle.trim(),
          layout.totalWidth / 2,
          layout.frameWidth + layout.headerHeight / 2,
        );
      }

      // Draw Before panel
      ctx.save();
      ctx.beginPath();
      ctx.rect(layout.leftX, layout.leftY, layout.panelW, layout.panelH);
      ctx.clip();
      drawFittedImage(
        ctx,
        beforeAsset.source,
        beforeAsset.width,
        beforeAsset.height,
        layout.leftX,
        layout.leftY,
        layout.panelW,
        layout.panelH,
        settings.fitMode,
      );
      ctx.restore();

      // Draw After panel
      ctx.save();
      ctx.beginPath();
      ctx.rect(layout.rightX, layout.rightY, layout.panelW, layout.panelH);
      ctx.clip();
      drawFittedImage(
        ctx,
        afterAsset.source,
        afterAsset.width,
        afterAsset.height,
        layout.rightX,
        layout.rightY,
        layout.panelW,
        layout.panelH,
        settings.fitMode,
      );
      ctx.restore();

      if (settings.labelPosition !== 'hidden') {
        const scale = Math.max(1, layout.panelW / 960);
        const fontPx = settings.labelFontPx * scale;
        const margin = Math.max(14, Math.round(16 * scale));
        const pillH = fontPx + Math.max(5, Math.round(fontPx * 0.42)) * 2;
        let ly = layout.leftY + margin;
        if (settings.labelPosition === 'bottom') ly = layout.leftY + layout.panelH - margin - pillH;
        else if (settings.labelPosition === 'center') ly = layout.leftY + (layout.panelH - pillH) / 2;
        const labelBg = normalizeHexColor(settings.labelBgColor, DEFAULT_LABEL_BG_COLOR);

        drawPillLabel(ctx, beforeText, layout.leftX + margin, ly, 'left', fontPx, labelBg, settings.labelOpacityPct);
        drawPillLabel(ctx, afterText, layout.rightX + margin, ly, 'left', fontPx, labelBg, settings.labelOpacityPct);
      }

      const blob = await canvasToBlob(c, settings.exportFormat, settings.exportQualityPct);
      if (!blob) throw new Error('blob');
      const filename = buildExportFilename(beforeAsset.name, 'sheet', settings.exportFormat);
      downloadBlob(blob, filename);
      setExportStatus({ kind: 'ok', message: `${ui.exportDonePrefix}: ${filename}` });
    } catch {
      setExportStatus({ kind: 'error', message: ui.errorExport });
    }
  };

  const handleExportEmbed = () => {
    if (!beforeAsset || !afterAsset) return;
    setExportStatus({ kind: 'idle', message: '' });
    try {
      const beforeUrl = renderEmbedDataUrl(
        beforeAsset,
        MAX_EMBED_DIM,
        settings.fitMode,
        stageDims.width,
        stageDims.height,
      );
      const afterUrl = renderEmbedDataUrl(
        afterAsset,
        MAX_EMBED_DIM,
        settings.fitMode,
        stageDims.width,
        stageDims.height,
      );
      const html = buildEmbedHtml({
        title: settings.sheetTitle.trim() || `${beforeText} / ${afterText}`,
        beforeLabel: beforeText,
        afterLabel: afterText,
        beforeDataUrl: beforeUrl,
        afterDataUrl: afterUrl,
        initialPositionPct: settings.positionPct,
        dividerColor: settings.dividerColor,
        dividerWidth: settings.dividerWidth,
        aspectRatio: stageDims.width / Math.max(1, stageDims.height),
        labelBgColor: settings.labelBgColor,
        labelOpacityPct: settings.labelOpacityPct,
        labelFontPx: settings.labelFontPx,
        labelPosition: settings.labelPosition,
      });
      const filename = `${sanitizeFilenameStem(beforeAsset.name)}-slider.html`;
      downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), filename);
      setExportStatus({ kind: 'ok', message: `${ui.exportDonePrefix}: ${filename}` });
    } catch {
      setExportStatus({ kind: 'error', message: ui.errorExport });
    }
  };

  const isWipeMode =
    settings.mode === 'vertical' || settings.mode === 'horizontal' || settings.mode === 'diagonal';

  const handleButtonStyle = useMemo<CSSProperties>(() => {
    const hp = computeHandlePoint(
      stageDims.width,
      stageDims.height,
      settings.mode,
      settings.positionPct,
      settings.angleDeg,
    );
    const leftPct = (hp.x / Math.max(1, stageDims.width)) * 100;
    const topPct = (hp.y / Math.max(1, stageDims.height)) * 100;
    return {
      position: 'absolute',
      left: `${leftPct}%`,
      top: `${topPct}%`,
      transform: 'translate(-50%, -50%)',
      width: '48px',
      height: '48px',
      borderRadius: '999px',
      background: 'transparent',
      border: 'none',
      cursor: settings.mode === 'horizontal' ? 'ns-resize' : 'ew-resize',
      padding: 0,
    };
  }, [settings.mode, settings.positionPct, settings.angleDeg, stageDims.width, stageDims.height]);

  const modeLabels: Record<CompareMode, string> = {
    vertical: ui.modeVertical,
    horizontal: ui.modeHorizontal,
    diagonal: ui.modeDiagonal,
    'side-by-side': ui.modeSideBySide,
    diff: ui.modeDiff,
  };

  const fitLabels: Record<FitMode, string> = {
    cover: ui.fitCover,
    contain: ui.fitContain,
    stretch: ui.fitStretch,
  };

  const handleLabels: Record<HandleStyle, string> = {
    arrows: ui.handleArrows,
    circle: ui.handleCircle,
    bar: ui.handleBar,
    none: ui.handleNone,
  };

  const labelPosLabels: Record<LabelPosition, string> = {
    top: ui.labelTop,
    bottom: ui.labelBottom,
    center: ui.labelCenter,
    hidden: ui.labelHidden,
  };

  const diffPaletteLabels: Record<DiffPalette, string> = {
    heat: ui.diffPaletteHeat,
    'cyan-magenta': ui.diffPaletteSigned,
    mono: ui.diffPaletteMono,
  };

  const formatLabels: Record<ExportFormat, string> = {
    png: ui.formatPng,
    webp: ui.formatWebp,
    jpeg: ui.formatJpeg,
  };

  const shiftLabel =
    Math.abs(diffStats.meanSignedLuminanceShift) < 0.2
      ? ui.statNeutral
      : diffStats.meanSignedLuminanceShift > 0
        ? ui.statBrighter
        : ui.statDarker;

  const renderSlotCard = (slot: 'before' | 'after', asset: ImageAsset | null) => {
    const isBefore = slot === 'before';
    const label = isBefore ? ui.beforeSlotLabel : ui.afterSlotLabel;
    const inputRef = isBefore ? beforeInputRef : afterInputRef;
    const isOver = dragTarget === slot;

    return (
      <div
        className="panel"
        onDragOver={(e) => {
          e.preventDefault();
          setDragTarget(slot);
        }}
        onDragLeave={() => setDragTarget(null)}
        onDrop={(e) => handleDropSlot(slot, e)}
        style={{
          padding: '0.85rem',
          borderStyle: isOver ? 'dashed' : 'solid',
          borderColor: isOver ? 'var(--accent, #2563eb)' : undefined,
        }}
      >
        <div className="row" style={{ marginBottom: '0.5rem', gap: '0.5rem', flexWrap: 'wrap' }}>
          <strong>{label}</strong>
          {asset?.isDemo && (
            <span className="meta" style={{ fontWeight: 600 }}>
              {ui.demoBadge}
            </span>
          )}
        </div>
        {asset && (
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginBottom: '0.65rem' }}>
            <img
              src={asset.thumbUrl}
              alt={label}
              style={{
                width: '76px',
                height: '52px',
                objectFit: 'cover',
                borderRadius: '6px',
                flexShrink: 0,
              }}
            />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
                dir="ltr"
              >
                {asset.name}
              </div>
              <div className="meta" dir="ltr">
                {asset.width} × {asset.height}
                {ui.unitPx} · {formatByteSize(asset.sizeBytes)}
              </div>
            </div>
          </div>
        )}
        <p className="meta" style={{ margin: '0 0 0.65rem' }}>
          {ui.dropPrompt}
        </p>
        <div className="actions">
          <button
            type="button"
            className="btn"
            onClick={() => inputRef.current?.click()}
          >
            <IconUpload size={16} aria-hidden />
            {ui.chooseFileButton}
          </button>
          {asset && !asset.isDemo && (
            <button
              type="button"
              className="btn"
              onClick={() => revertSlotToDemo(slot)}
            >
              <IconRefresh size={16} aria-hidden />
              {ui.useDemoButton}
            </button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={[...ACCEPTED_IMAGE_MIMES, ...ACCEPTED_IMAGE_EXTENSIONS].join(',')}
          aria-label={label}
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void loadImageFile(slot, file);
            e.target.value = '';
          }}
        />
      </div>
    );
  };

  return (
    <div className="stack">
      {/* Hero Interactive Comparison Stage */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconPhoto size={20} aria-hidden />
            {ui.stageHeading}
          </h2>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={handleSwapPair}>
              <IconArrowsExchange size={16} aria-hidden />
              {ui.swapButton}
            </button>
            <button type="button" className="btn" onClick={handleLoadDemoPair}>
              <IconPhotoUp size={16} aria-hidden />
              {ui.loadDemoButton}
            </button>
            <button type="button" className="btn" onClick={handleResetSettings}>
              <IconRestore size={16} aria-hidden />
              {ui.resetButton}
            </button>
          </div>
        </div>

        {/* Mode Selector Pills */}
        <div className="actions" role="group" aria-label={ui.modeLabel} style={{ flexWrap: 'wrap' }}>
          {COMPARE_MODES.map((m) => {
            const active = settings.mode === m;
            return (
              <button
                key={m}
                type="button"
                className={active ? 'btn primary' : 'btn'}
                aria-pressed={active}
                onClick={() => updateSetting('mode', m)}
              >
                {m === 'vertical' && <IconArrowsLeftRight size={16} aria-hidden />}
                {m === 'horizontal' && <IconFlipHorizontal size={16} aria-hidden />}
                {m === 'diagonal' && <IconAdjustments size={16} aria-hidden />}
                {m === 'side-by-side' && <IconColumns size={16} aria-hidden />}
                {m === 'diff' && <IconContrast size={16} aria-hidden />}
                {modeLabels[m]}
              </button>
            );
          })}
        </div>

        {/* Live Canvas Stage */}
        <div
          ref={stageRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => {
            draggingRef.current = false;
            setHoverPos(null);
          }}
          style={{
            position: 'relative',
            width: '100%',
            overflow: 'hidden',
            borderRadius: '10px',
            background: '#0B1220',
            touchAction: isWipeMode ? 'none' : 'auto',
            userSelect: 'none',
            cursor:
              settings.mode === 'horizontal'
                ? 'ns-resize'
                : isWipeMode
                  ? 'ew-resize'
                  : settings.mode === 'side-by-side'
                    ? 'crosshair'
                    : 'default',
          }}
        >
          <canvas
            ref={canvasRef}
            aria-label={ui.canvasAria}
            style={{ display: 'block', width: '100%', height: 'auto' }}
          />
          {isWipeMode && (
            <button
              type="button"
              role="slider"
              aria-label={ui.sliderAria}
              aria-valuemin={MIN_POSITION}
              aria-valuemax={MAX_POSITION}
              aria-valuenow={Math.round(settings.positionPct)}
              aria-valuetext={`${Math.round(settings.positionPct)}${ui.unitPct}`}
              onKeyDown={handleSliderKeyDown}
              style={handleButtonStyle}
            />
          )}
        </div>

        <p className="meta" style={{ margin: 0 }}>
          {ui.keyboardHint}
        </p>

        {isWipeMode && (
          <Range
            label={ui.positionLabel}
            value={Math.round(settings.positionPct)}
            min={MIN_POSITION}
            max={MAX_POSITION}
            unit={ui.unitPct}
            onChange={(val) => updateSetting('positionPct', val)}
          />
        )}

        {aspectInfo?.mismatch && (
          <div
            role="alert"
            className="panel"
            style={{
              display: 'flex',
              gap: '0.5rem',
              alignItems: 'center',
              padding: '0.65rem 0.85rem',
            }}
          >
            <IconAlertTriangle size={18} aria-hidden />
            <span>
              <strong>{ui.aspectWarningPrefix}</strong>{' '}
              {formatPercent(lang, aspectInfo.relativeDiff)} — {ui.aspectWarningSuffix}
            </span>
          </div>
        )}

        {/* Live Telemetry Stats */}
        <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
          <div className="stat">
            <span className="meta">{ui.statResolution}</span>
            <strong dir="ltr">
              {stageDims.width} × {stageDims.height}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statMeanDelta}</span>
            <strong dir="ltr">
              {diffStats.meanLuminanceDelta.toFixed(2)} ({formatPercent(lang, diffStats.meanLuminanceDeltaPct)})
            </strong>
            <span className="meta">{shiftLabel}</span>
          </div>
          <div className="stat">
            <span className="meta">{ui.statChangedPixels}</span>
            <strong dir="ltr">{formatPercent(lang, diffStats.changedFraction)}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statPsnr}</span>
            <strong dir="ltr">
              {diffStats.psnrDb === null ? ui.statIdentical : `${diffStats.psnrDb.toFixed(2)}${ui.unitDb}`}
            </strong>
          </div>
        </div>
      </section>

      {/* Main Split Workspace */}
      <div className="split">
        {/* Left Column: Image Slots + Export Studio */}
        <div className="stack">
          <section className="panel stack">
            <h2 style={{ margin: 0 }}>{ui.slotsHeading}</h2>
            <p className="meta" style={{ margin: 0 }}>
              {ui.acceptedHint}
            </p>
            {fileError && (
              <div role="alert" className="panel" style={{ padding: '0.6rem 0.8rem' }}>
                {fileError}
              </div>
            )}
            <div className="stack">
              {renderSlotCard('before', beforeAsset)}
              {renderSlotCard('after', afterAsset)}
            </div>
          </section>

          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconDownload size={20} aria-hidden />
              {ui.exportHeading}
            </h2>

            <label className="stack" style={{ gap: '0.3rem' }}>
              <span>{ui.exportFormatLabel}</span>
              <select
                value={settings.exportFormat}
                onChange={(e) => updateSetting('exportFormat', e.target.value as ExportFormat)}
              >
                {EXPORT_FORMATS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {formatLabels[fmt]}
                  </option>
                ))}
              </select>
            </label>

            {settings.exportFormat !== 'png' && (
              <Range
                label={ui.exportQualityLabel}
                value={settings.exportQualityPct}
                min={MIN_QUALITY}
                max={MAX_QUALITY}
                unit={ui.unitPct}
                onChange={(val) => updateSetting('exportQualityPct', val)}
              />
            )}

            <label className="stack" style={{ gap: '0.3rem' }}>
              <span>{ui.sheetTitleLabel}</span>
              <input
                type="text"
                maxLength={MAX_SHEET_TITLE_LENGTH}
                placeholder={ui.sheetTitlePlaceholder}
                value={settings.sheetTitle}
                onChange={(e) => updateSetting('sheetTitle', e.target.value)}
              />
            </label>

            <Range
              label={ui.sheetGapLabel}
              value={settings.sheetGap}
              min={MIN_SHEET_GAP}
              max={MAX_SHEET_GAP}
              unit={ui.unitPx}
              onChange={(val) => updateSetting('sheetGap', val)}
            />

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button type="button" className="btn primary" onClick={() => void handleExportSnapshot()}>
                <IconDownload size={16} aria-hidden />
                {ui.exportSnapshotButton}
              </button>
              <button type="button" className="btn" onClick={() => void handleExportSheet()}>
                <IconColumns size={16} aria-hidden />
                {ui.exportSheetButton}
              </button>
              <button type="button" className="btn" onClick={handleExportEmbed}>
                <IconCode size={16} aria-hidden />
                {ui.exportEmbedButton}
              </button>
            </div>

            {exportStatus.kind !== 'idle' && (
              <div
                role={exportStatus.kind === 'error' ? 'alert' : 'status'}
                aria-live="polite"
                className="meta"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
              >
                {exportStatus.kind === 'ok' ? <IconCheck size={16} aria-hidden /> : <IconAlertTriangle size={16} aria-hidden />}
                <span>{exportStatus.message}</span>
              </div>
            )}

            <p className="meta" style={{ margin: 0 }}>
              {ui.embedPreviewSummary}
            </p>
            <p className="meta" style={{ margin: 0, display: 'flex', gap: '0.4rem', alignItems: 'flex-start' }}>
              <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{ui.privacyNote}</span>
            </p>
          </section>
        </div>

        {/* Right Column: Controls */}
        <div className="stack">
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAdjustments size={20} aria-hidden />
              {ui.fitHeading}
            </h2>

            <label className="stack" style={{ gap: '0.3rem' }}>
              <span>{ui.fitModeLabel}</span>
              <select
                value={settings.fitMode}
                onChange={(e) => updateSetting('fitMode', e.target.value as FitMode)}
              >
                {FIT_MODES.map((fm) => (
                  <option key={fm} value={fm}>
                    {fitLabels[fm]}
                  </option>
                ))}
              </select>
            </label>

            {settings.mode === 'diagonal' && (
              <Range
                label={ui.angleLabel}
                value={settings.angleDeg}
                min={MIN_ANGLE_DEG}
                max={MAX_ANGLE_DEG}
                unit={ui.unitDeg}
                onChange={(val) => updateSetting('angleDeg', val)}
              />
            )}

            {settings.mode === 'diff' && (
              <div className="stack">
                <label className="stack" style={{ gap: '0.3rem' }}>
                  <span>{ui.diffPaletteLabel}</span>
                  <select
                    value={settings.diffPalette}
                    onChange={(e) => updateSetting('diffPalette', e.target.value as DiffPalette)}
                  >
                    {DIFF_PALETTES.map((p) => (
                      <option key={p} value={p}>
                        {diffPaletteLabels[p]}
                      </option>
                    ))}
                  </select>
                </label>
                <Range
                  label={ui.diffThresholdLabel}
                  value={settings.diffThreshold}
                  min={MIN_DIFF_THRESHOLD}
                  max={MAX_DIFF_THRESHOLD}
                  onChange={(val) => updateSetting('diffThreshold', val)}
                />
                <Range
                  label={ui.diffGainLabel}
                  value={settings.diffGain}
                  min={MIN_DIFF_GAIN}
                  max={MAX_DIFF_GAIN}
                  unit={ui.unitTimes}
                  onChange={(val) => updateSetting('diffGain', val)}
                />
              </div>
            )}
          </section>

          <section className="panel stack">
            <h2 style={{ margin: 0 }}>{ui.dividerHeading}</h2>

            <Range
              label={ui.dividerWidthLabel}
              value={settings.dividerWidth}
              min={MIN_DIVIDER_WIDTH}
              max={MAX_DIVIDER_WIDTH}
              unit={ui.unitPx}
              onChange={(val) => updateSetting('dividerWidth', val)}
            />

            <label className="stack" style={{ gap: '0.3rem' }}>
              <span>{ui.dividerColorLabel}</span>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="color"
                  aria-label={ui.dividerColorLabel}
                  value={settings.dividerColor}
                  onChange={(e) => {
                    const next = normalizeHexColor(e.target.value, DEFAULT_DIVIDER_COLOR);
                    setDividerHexDraft(next);
                    setHexError(null);
                    updateSetting('dividerColor', next);
                  }}
                />
                <input
                  type="text"
                  dir="ltr"
                  placeholder={ui.hexPlaceholder}
                  value={dividerHexDraft}
                  onChange={(e) => handleDividerHexChange(e.target.value)}
                />
              </div>
            </label>

            <label className="stack" style={{ gap: '0.3rem' }}>
              <span>{ui.handleStyleLabel}</span>
              <select
                value={settings.handleStyle}
                onChange={(e) => updateSetting('handleStyle', e.target.value as HandleStyle)}
              >
                {HANDLE_STYLES.map((hs) => (
                  <option key={hs} value={hs}>
                    {handleLabels[hs]}
                  </option>
                ))}
              </select>
            </label>
          </section>

          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconTypography size={20} aria-hidden />
              {ui.labelsHeading}
            </h2>

            <div className="pair">
              <label className="stack" style={{ gap: '0.3rem' }}>
                <span>{ui.beforeLabelInput}</span>
                <input
                  type="text"
                  maxLength={MAX_LABEL_LENGTH}
                  placeholder={ui.labelPlaceholderBefore}
                  value={settings.beforeLabel}
                  onChange={(e) => updateSetting('beforeLabel', e.target.value)}
                />
              </label>
              <label className="stack" style={{ gap: '0.3rem' }}>
                <span>{ui.afterLabelInput}</span>
                <input
                  type="text"
                  maxLength={MAX_LABEL_LENGTH}
                  placeholder={ui.labelPlaceholderAfter}
                  value={settings.afterLabel}
                  onChange={(e) => updateSetting('afterLabel', e.target.value)}
                />
              </label>
            </div>

            <label className="stack" style={{ gap: '0.3rem' }}>
              <span>{ui.labelPositionLabel}</span>
              <select
                value={settings.labelPosition}
                onChange={(e) => updateSetting('labelPosition', e.target.value as LabelPosition)}
              >
                {LABEL_POSITIONS.map((lp) => (
                  <option key={lp} value={lp}>
                    {labelPosLabels[lp]}
                  </option>
                ))}
              </select>
            </label>

            <Range
              label={ui.labelFontSizeLabel}
              value={settings.labelFontPx}
              min={MIN_LABEL_FONT_PX}
              max={MAX_LABEL_FONT_PX}
              unit={ui.unitPx}
              onChange={(val) => updateSetting('labelFontPx', val)}
            />

            <Range
              label={ui.labelOpacityLabel}
              value={settings.labelOpacityPct}
              min={MIN_LABEL_OPACITY}
              max={MAX_LABEL_OPACITY}
              unit={ui.unitPct}
              onChange={(val) => updateSetting('labelOpacityPct', val)}
            />

            <label className="stack" style={{ gap: '0.3rem' }}>
              <span>{ui.labelBgColorLabel}</span>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="color"
                  aria-label={ui.labelBgColorLabel}
                  value={settings.labelBgColor}
                  onChange={(e) => {
                    const next = normalizeHexColor(e.target.value, DEFAULT_LABEL_BG_COLOR);
                    setLabelBgHexDraft(next);
                    setHexError(null);
                    updateSetting('labelBgColor', next);
                  }}
                />
                <input
                  type="text"
                  dir="ltr"
                  placeholder={ui.hexPlaceholder}
                  value={labelBgHexDraft}
                  onChange={(e) => handleLabelBgHexChange(e.target.value)}
                />
              </div>
            </label>

            {hexError && (
              <div role="alert" className="meta">
                {hexError}
              </div>
            )}

            <Range
              label={ui.vignetteLabel}
              value={settings.vignettePct}
              min={MIN_VIGNETTE}
              max={MAX_VIGNETTE}
              unit={ui.unitPct}
              onChange={(val) => updateSetting('vignettePct', val)}
            />

            <Range
              label={ui.frameWidthLabel}
              value={settings.frameWidth}
              min={MIN_FRAME_WIDTH}
              max={MAX_FRAME_WIDTH}
              unit={ui.unitPx}
              onChange={(val) => updateSetting('frameWidth', val)}
            />
          </section>
        </div>
      </div>

      {/* Geometry & Pixel Delta Summary Table */}
      <section className="panel stack">
        <h2 style={{ margin: 0 }}>{ui.metricsHeading}</h2>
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
                <td>{ui.rowBeforeDims}</td>
                <td dir="ltr">
                  {beforeAsset ? `${beforeAsset.width} × ${beforeAsset.height}${ui.unitPx}` : '—'}
                </td>
              </tr>
              <tr>
                <td>{ui.rowAfterDims}</td>
                <td dir="ltr">
                  {afterAsset ? `${afterAsset.width} × ${afterAsset.height}${ui.unitPx}` : '—'}
                </td>
              </tr>
              <tr>
                <td>{ui.rowStageDims}</td>
                <td dir="ltr">
                  {stageDims.width} × {stageDims.height}
                  {ui.unitPx}
                </td>
              </tr>
              <tr>
                <td>{ui.rowSheetDims}</td>
                <td dir="ltr">
                  {sheetLayout.totalWidth} × {sheetLayout.totalHeight}
                  {ui.unitPx}
                </td>
              </tr>
              <tr>
                <td>{ui.rowAspectDelta}</td>
                <td dir="ltr">{aspectInfo ? formatPercent(lang, aspectInfo.relativeDiff) : '—'}</td>
              </tr>
              <tr>
                <td>{ui.rowSignedShift}</td>
                <td dir="ltr">
                  {diffStats.meanSignedLuminanceShift >= 0 ? '+' : ''}
                  {diffStats.meanSignedLuminanceShift.toFixed(2)} / 255
                </td>
              </tr>
              <tr>
                <td>{ui.rowMaxDelta}</td>
                <td dir="ltr">{diffStats.maxLuminanceDelta.toFixed(1)} / 255</td>
              </tr>
              <tr>
                <td>{ui.rowRmse}</td>
                <td dir="ltr">{diffStats.rmse.toFixed(2)}</td>
              </tr>
              <tr>
                <td>{ui.rowPsnr}</td>
                <td dir="ltr">
                  {diffStats.psnrDb === null ? ui.statIdentical : `${diffStats.psnrDb.toFixed(2)}${ui.unitDb}`}
                </td>
              </tr>
              <tr>
                <td>{ui.rowChangedCount}</td>
                <td dir="ltr">
                  {diffStats.changedPixels.toLocaleString()} / {diffStats.pixelCount.toLocaleString()} (
                  {formatPercent(lang, diffStats.changedFraction)})
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
