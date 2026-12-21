import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconClipboard,
  IconCopy,
  IconDownload,
  IconLayoutColumns,
  IconPalette,
  IconPhoto,
  IconPhotoUp,
  IconPlus,
  IconRefresh,
  IconRestore,
  IconRotate2,
  IconSparkles,
  IconStack2,
  IconTrash,
  IconTypography,
  IconUpload,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCEPTED_IMAGE_EXTENSIONS,
  ACCEPTED_IMAGE_MIMES,
  buildCanvasFontCss,
  buildTemplateLayers,
  CAPTION_BAR_THEMES,
  clamp,
  computeCanvasLayout,
  computeExportDimensions,
  computeLayerBoxBounds,
  computeLayerDragUpdate,
  contrastRatio,
  countActiveWords,
  createBlankLayer,
  DEFAULT_PILL_COLOR,
  DEFAULT_QUALITY_PCT,
  DEFAULT_STROKE_COLOR,
  DEFAULT_TEXT_COLOR,
  EXPORT_FORMATS,
  EXPORT_SCALES,
  fitTextToBox,
  FONT_FAMILIES,
  formatByteSize,
  getExportMime,
  getTemplateSpec,
  hexToRgba,
  hitTestLayer,
  isValidHexColor,
  LAYOUT_MODES,
  MAX_BOX_WIDTH_PCT,
  MAX_CAPTION_BAR_PCT,
  MAX_FONT_SIZE,
  MAX_LAYER_HEIGHT_FRACTION,
  MAX_LAYERS,
  MAX_PILL_OPACITY_PCT,
  MAX_QUALITY_PCT,
  MAX_ROTATION_DEG,
  MAX_STROKE_WIDTH,
  MAX_TEXT_LENGTH,
  MIN_BOX_WIDTH_PCT,
  MIN_CAPTION_BAR_PCT,
  MIN_FONT_SIZE,
  MIN_PILL_OPACITY_PCT,
  MIN_QUALITY_PCT,
  MIN_ROTATION_DEG,
  MIN_STROKE_WIDTH,
  normalizeHexColor,
  sanitizeFilename,
  SNAP_THRESHOLD_PX,
  TEMPLATE_IDS,
  TEXT_ALIGN_MODES,
  validateImageFileMeta,
  type CaptionBarTheme,
  type ExportFormat,
  type ExportScale,
  type FittedTextMetrics,
  type FontFamilyId,
  type LayerBounds,
  type LayoutMode,
  type TemplateId,
  type TextAlignMode,
  type TextLayer,
} from './meme';

type CustomPhoto = {
  name: string;
  width: number;
  height: number;
  sizeBytes: number;
  image: HTMLImageElement;
  objectUrl: string;
};

type DragState = {
  pointerId: number;
  layerId: string;
  startCanvasX: number;
  startCanvasY: number;
  startCenterX: number;
  startCenterY: number;
};

type SnapGuides = {
  x: boolean;
  y: boolean;
};

type CopyState = 'idle' | 'copying' | 'copied' | 'unsupported';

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

function drawTwoPanelChoice(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const halfH = h / 2;
  const artW = w * 0.46;

  // Right clean matte text column
  ctx.fillStyle = '#FAFAF9';
  ctx.fillRect(artW, 0, w - artW, h);

  // Top left warm terracotta reject panel
  const topGrad = ctx.createLinearGradient(0, 0, artW, halfH);
  topGrad.addColorStop(0, '#FCA5A5');
  topGrad.addColorStop(1, '#F97316');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, artW, halfH);

  // Subtle decorative halo circles
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.arc(artW * 0.5, halfH * 0.52, artW * 0.36, 0, Math.PI * 2);
  ctx.fill();

  // Stylized geometric figure (reject pose)
  const cx = artW * 0.45;
  const headY = halfH * 0.34;
  // Shoulders
  ctx.fillStyle = '#7C2D12';
  drawRoundedRect(ctx, cx - artW * 0.24, halfH * 0.54, artW * 0.48, halfH * 0.48, 36);
  ctx.fill();
  // Head
  ctx.fillStyle = '#FED7AA';
  ctx.beginPath();
  ctx.arc(cx, headY, artW * 0.15, 0, Math.PI * 2);
  ctx.fill();
  // Hair cap
  ctx.fillStyle = '#1F2937';
  ctx.beginPath();
  ctx.arc(cx, headY - artW * 0.03, artW * 0.155, Math.PI, Math.PI * 2);
  ctx.fill();
  // Closed skeptical eyes & frown
  ctx.strokeStyle = '#1F2937';
  ctx.lineWidth = Math.max(4, w * 0.007);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - artW * 0.075, headY + 2);
  ctx.lineTo(cx - artW * 0.025, headY - 2);
  ctx.moveTo(cx + artW * 0.025, headY - 2);
  ctx.lineTo(cx + artW * 0.075, headY + 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, headY + artW * 0.095, artW * 0.045, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  // Raised stop palm badge
  const bx = artW * 0.78;
  const by = halfH * 0.58;
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(bx, by, artW * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(5, w * 0.01);
  ctx.beginPath();
  ctx.moveTo(bx - artW * 0.05, by - artW * 0.05);
  ctx.lineTo(bx + artW * 0.05, by + artW * 0.05);
  ctx.moveTo(bx + artW * 0.05, by - artW * 0.05);
  ctx.lineTo(bx - artW * 0.05, by + artW * 0.05);
  ctx.stroke();

  // Bottom left emerald approve panel
  const botGrad = ctx.createLinearGradient(0, halfH, artW, h);
  botGrad.addColorStop(0, '#6EE7B7');
  botGrad.addColorStop(1, '#0D9488');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, halfH, artW, halfH);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.arc(artW * 0.5, halfH * 1.52, artW * 0.36, 0, Math.PI * 2);
  ctx.fill();

  // Stylized geometric figure (approve pose)
  const headY2 = halfH + halfH * 0.34;
  ctx.fillStyle = '#134E4A';
  drawRoundedRect(ctx, cx - artW * 0.24, halfH + halfH * 0.54, artW * 0.48, halfH * 0.48, 36);
  ctx.fill();
  ctx.fillStyle = '#FED7AA';
  ctx.beginPath();
  ctx.arc(cx, headY2, artW * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1F2937';
  ctx.beginPath();
  ctx.arc(cx, headY2 - artW * 0.03, artW * 0.155, Math.PI, Math.PI * 2);
  ctx.fill();
  // Happy eyes & confident grin
  ctx.fillStyle = '#1F2937';
  ctx.beginPath();
  ctx.arc(cx - artW * 0.05, headY2, Math.max(4, w * 0.008), 0, Math.PI * 2);
  ctx.arc(cx + artW * 0.05, headY2, Math.max(4, w * 0.008), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1F2937';
  ctx.lineWidth = Math.max(4, w * 0.007);
  ctx.beginPath();
  ctx.arc(cx, headY2 + artW * 0.035, artW * 0.055, Math.PI * 0.1, Math.PI * 0.9);
  ctx.stroke();
  // Check badge
  const by2 = halfH + halfH * 0.58;
  ctx.fillStyle = '#059669';
  ctx.beginPath();
  ctx.arc(bx, by2, artW * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(5, w * 0.01);
  ctx.beginPath();
  ctx.moveTo(bx - artW * 0.055, by2 + artW * 0.005);
  ctx.lineTo(bx - artW * 0.012, by2 + artW * 0.048);
  ctx.lineTo(bx + artW * 0.06, by2 - artW * 0.04);
  ctx.stroke();

  // Crisp dividers
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = Math.max(4, w * 0.006);
  ctx.beginPath();
  ctx.moveTo(0, halfH);
  ctx.lineTo(w, halfH);
  ctx.moveTo(artW, 0);
  ctx.lineTo(artW, h);
  ctx.stroke();
}

function drawTopBottomClassic(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Dramatic twilight gradient stage
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0F172A');
  bg.addColorStop(0.45, '#1E3A5F');
  bg.addColorStop(0.72, '#B45309');
  bg.addColorStop(1, '#F59E0B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle sunburst rays from center horizon
  const orbX = w * 0.5;
  const orbY = h * 0.58;
  ctx.save();
  ctx.translate(orbX, orbY);
  const rayCount = 16;
  for (let i = 0; i < rayCount; i++) {
    const a1 = (i / rayCount) * Math.PI * 2;
    const a2 = a1 + Math.PI / (rayCount * 1.8);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.06)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, w * 0.9, a1, a2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Glowing horizon orb
  const orb = ctx.createRadialGradient(orbX, orbY, 10, orbX, orbY, h * 0.28);
  orb.addColorStop(0, '#FEF3C7');
  orb.addColorStop(0.45, '#F59E0B');
  orb.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(orbX, orbY, h * 0.28, 0, Math.PI * 2);
  ctx.fill();

  // Minimalist geometric ridge silhouettes
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.68);
  ctx.lineTo(w * 0.24, h * 0.48);
  ctx.lineTo(w * 0.42, h * 0.62);
  ctx.lineTo(w * 0.68, h * 0.43);
  ctx.lineTo(w * 0.88, h * 0.6);
  ctx.lineTo(w, h * 0.52);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.78);
  ctx.lineTo(w * 0.3, h * 0.64);
  ctx.lineTo(w * 0.56, h * 0.76);
  ctx.lineTo(w * 0.82, h * 0.62);
  ctx.lineTo(w, h * 0.72);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Subtle corner vignette for top/bottom Impact text pop
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.25, w * 0.5, h * 0.5, w * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

function drawExpandingBrain(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const rows = 4;
  const rowH = h / rows;
  const splitX = w * 0.54;

  // Crisp left caption surface
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, splitX, h);

  const artW = w - splitX;

  for (let r = 0; r < rows; r++) {
    const y0 = r * rowH;
    const cx = splitX + artW * 0.5;
    const cy = y0 + rowH * 0.5;

    if (r === 0) {
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(splitX, y0, artW, rowH);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, rowH * 0.22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.arc(cx, cy, rowH * 0.08, 0, Math.PI * 2);
      ctx.fill();
    } else if (r === 1) {
      const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, artW * 0.55);
      g.addColorStop(0, '#38BDF8');
      g.addColorStop(0.45, '#1D4ED8');
      g.addColorStop(1, '#0F172A');
      ctx.fillStyle = g;
      ctx.fillRect(splitX, y0, artW, rowH);
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 3;
      const rad = rowH * 0.3;
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, rad * 0.65, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.arc(cx, cy, rowH * 0.09, 0, Math.PI * 2);
      ctx.fill();
    } else if (r === 2) {
      const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, artW * 0.6);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.28, '#22D3EE');
      g.addColorStop(0.65, '#4338CA');
      g.addColorStop(1, '#09090B');
      ctx.fillStyle = g;
      ctx.fillRect(splitX, y0, artW, rowH);
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * rowH * 0.44, cy + Math.sin(ang) * rowH * 0.44);
        ctx.stroke();
      }
      ctx.strokeStyle = '#FDE047';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rowH * 0.36, rowH * 0.14, -0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy, rowH * 0.36, rowH * 0.14, 0.4, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, artW * 0.65);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.2, '#FEF08A');
      g.addColorStop(0.45, '#F472B6');
      g.addColorStop(0.75, '#7C3AED');
      g.addColorStop(1, '#0B061F');
      ctx.fillStyle = g;
      ctx.fillRect(splitX, y0, artW, rowH);
      for (let i = 0; i < 20; i++) {
        const ang = (i / 20) * Math.PI * 2;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(253,224,71,0.75)';
        ctx.lineWidth = i % 2 === 0 ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * artW * 0.52, cy + Math.sin(ang) * rowH * 0.48);
        ctx.stroke();
      }
      // Radiant diamond core
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(cx, cy - rowH * 0.2);
      ctx.lineTo(cx + rowH * 0.14, cy);
      ctx.lineTo(cx, cy + rowH * 0.2);
      ctx.lineTo(cx - rowH * 0.14, cy);
      ctx.closePath();
      ctx.fill();
    }

    // Horizontal panel border
    if (r > 0) {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.lineTo(w, y0);
      ctx.stroke();
    }
  }

  // Vertical divider
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(splitX, 0);
  ctx.lineTo(splitX, h);
  ctx.stroke();
}

function drawModernCaptionHeader(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Editorial slate backdrop with subtle graph lines
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#0F172A');
  bg.addColorStop(1, '#1E293B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = 1.5;
  const step = Math.round(w / 14);
  for (let x = step; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = step; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Dramatic spotlight cone
  const cone = ctx.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.48, h * 0.62);
  cone.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
  cone.addColorStop(0.55, 'rgba(56, 189, 248, 0.08)');
  cone.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = cone;
  ctx.fillRect(0, 0, w, h);

  // Expressive geometric persona looking up at the header caption
  const cx = w * 0.5;
  const cy = h * 0.54;
  // Coat / shoulders
  ctx.fillStyle = '#334155';
  drawRoundedRect(ctx, cx - w * 0.24, cy + h * 0.16, w * 0.48, h * 0.36, 48);
  ctx.fill();
  // Head circle
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.arc(cx, cy - h * 0.02, w * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#0F172A';
  ctx.stroke();
  // Big expressive eyes glancing upward toward the caption
  for (const offset of [-0.068, 0.068]) {
    const ex = cx + w * offset;
    const ey = cy - h * 0.04;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex, ey, w * 0.048, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(ex, ey - w * 0.014, w * 0.022, 0, Math.PI * 2);
    ctx.fill();
  }
  // Slightly bewildered oval mouth
  ctx.fillStyle = '#92400E';
  ctx.beginPath();
  ctx.ellipse(cx, cy + h * 0.09, w * 0.032, w * 0.022, 0, 0, Math.PI * 2);
  ctx.fill();
  // Coffee mug in foreground corner
  ctx.fillStyle = '#F8FAFC';
  drawRoundedRect(ctx, cx + w * 0.19, cy + h * 0.18, w * 0.11, h * 0.16, 12);
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + w * 0.305, cy + h * 0.255, w * 0.028, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();
}

function drawComparisonSplit(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const halfW = w / 2;

  // Left calm structured panel
  const leftGrad = ctx.createLinearGradient(0, 0, halfW, h);
  leftGrad.addColorStop(0, '#0F172A');
  leftGrad.addColorStop(1, '#1E40AF');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, halfW, h);

  // Clean orderly geometric blocks
  ctx.fillStyle = 'rgba(224, 242, 254, 0.22)';
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      drawRoundedRect(
        ctx,
        halfW * 0.22 + col * (halfW * 0.2),
        h * 0.36 + row * (h * 0.16),
        halfW * 0.15,
        h * 0.11,
        10,
      );
      ctx.fill();
    }
  }
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, halfW * 0.18, h * 0.31, halfW * 0.64, h * 0.56, 20);
  ctx.stroke();

  // Right vibrant chaotic panel
  const rightGrad = ctx.createLinearGradient(halfW, 0, w, h);
  rightGrad.addColorStop(0, '#7C2D12');
  rightGrad.addColorStop(1, '#EA580C');
  ctx.fillStyle = rightGrad;
  ctx.fillRect(halfW, 0, halfW, h);

  // Energetic tilted shapes
  const pieces = [
    { x: 0.28, y: 0.44, r: -0.35, s: 0.14, c: '#FDE047' },
    { x: 0.64, y: 0.42, r: 0.48, s: 0.16, c: '#FCA5A5' },
    { x: 0.44, y: 0.66, r: -0.2, s: 0.18, c: '#FFFFFF' },
    { x: 0.72, y: 0.74, r: 0.6, s: 0.12, c: '#FBBF24' },
    { x: 0.24, y: 0.72, r: 0.3, s: 0.11, c: '#FB923C' },
  ];
  for (const p of pieces) {
    ctx.save();
    ctx.translate(halfW + halfW * p.x, h * p.y);
    ctx.rotate(p.r);
    ctx.fillStyle = p.c;
    ctx.globalAlpha = 0.85;
    const sz = halfW * p.s;
    drawRoundedRect(ctx, -sz / 2, -sz * 0.35, sz, sz * 0.7, 10);
    ctx.fill();
    ctx.restore();
  }

  // Center split divider & opposing arrows medallion (no hardcoded language word)
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(halfW, 0);
  ctx.lineTo(halfW, h);
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(halfW, h * 0.52, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Crisp double arrow chevron symbol
  ctx.beginPath();
  ctx.moveTo(halfW - 14, h * 0.52 - 11);
  ctx.lineTo(halfW - 22, h * 0.52);
  ctx.lineTo(halfW - 14, h * 0.52 + 11);
  ctx.moveTo(halfW + 14, h * 0.52 - 11);
  ctx.lineTo(halfW + 22, h * 0.52);
  ctx.lineTo(halfW + 14, h * 0.52 + 11);
  ctx.moveTo(halfW - 20, h * 0.52);
  ctx.lineTo(halfW + 20, h * 0.52);
  ctx.stroke();
}

function drawMinimalDarkPoster(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Deep gallery charcoal radial vignette
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.36, 40, w * 0.5, h * 0.5, w * 0.75);
  bg.addColorStop(0, '#27272A');
  bg.addColorStop(0.55, '#111113');
  bg.addColorStop(1, '#09090B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Outer fine rule frame
  const inset = w * 0.06;
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);

  // Inner focal art frame
  const artX = w * 0.14;
  const artY = h * 0.13;
  const artW = w * 0.72;
  const artH = h * 0.5;
  const artGrad = ctx.createLinearGradient(artX, artY, artX, artY + artH);
  artGrad.addColorStop(0, '#18181B');
  artGrad.addColorStop(1, '#0F172A');
  ctx.fillStyle = artGrad;
  ctx.fillRect(artX, artY, artW, artH);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 3;
  ctx.strokeRect(artX, artY, artW, artH);

  // Minimalist luminous eclipse ring inside art frame
  const ox = w * 0.5;
  const oy = artY + artH * 0.48;
  const glow = ctx.createRadialGradient(ox, oy, 20, ox, oy, artH * 0.42);
  glow.addColorStop(0, 'rgba(251, 191, 36, 0.32)');
  glow.addColorStop(0.55, 'rgba(251, 191, 36, 0.08)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(ox, oy, artH * 0.42, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(ox, oy, artH * 0.24, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#09090B';
  ctx.beginPath();
  ctx.arc(ox + artH * 0.035, oy - artH * 0.015, artH * 0.225, 0, Math.PI * 2);
  ctx.fill();

  // Thin horizontal accent line below artwork
  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.42, h * 0.675);
  ctx.lineTo(w * 0.58, h * 0.675);
  ctx.stroke();
}

function drawTemplateArtwork(
  ctx: CanvasRenderingContext2D,
  templateId: TemplateId,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();

  switch (templateId) {
    case 'two-panel-choice':
      drawTwoPanelChoice(ctx, w, h);
      break;
    case 'top-bottom-classic':
      drawTopBottomClassic(ctx, w, h);
      break;
    case 'expanding-brain':
      drawExpandingBrain(ctx, w, h);
      break;
    case 'modern-caption-header':
      drawModernCaptionHeader(ctx, w, h);
      break;
    case 'comparison-split':
      drawComparisonSplit(ctx, w, h);
      break;
    case 'minimal-dark-poster':
      drawMinimalDarkPoster(ctx, w, h);
      break;
  }

  ctx.restore();
}

function renderMemeCanvas(params: {
  ctx: CanvasRenderingContext2D;
  scaleFactor: number;
  baseWidth: number;
  baseHeight: number;
  templateId: TemplateId;
  customPhoto: CustomPhoto | null;
  layoutMode: LayoutMode;
  captionBarTheme: CaptionBarTheme;
  captionBarPct: number;
  layers: readonly TextLayer[];
  selectedLayerId: string | null;
  showGuides: boolean;
  snapGuides: SnapGuides;
}): { boundsList: LayerBounds[]; metricsMap: Map<string, FittedTextMetrics> } {
  const {
    ctx,
    scaleFactor,
    baseWidth,
    baseHeight,
    templateId,
    customPhoto,
    layoutMode,
    captionBarTheme,
    captionBarPct,
    layers,
    selectedLayerId,
    showGuides,
    snapGuides,
  } = params;

  const layout = computeCanvasLayout(baseWidth, baseHeight, layoutMode, captionBarPct);
  const { canvasWidth, canvasHeight } = layout;

  ctx.save();
  ctx.setTransform(scaleFactor, 0, 0, scaleFactor, 0, 0);
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  // Fill canvas base for clean JPEG/caption margins
  ctx.fillStyle = captionBarTheme === 'dark' ? '#111827' : '#FFFFFF';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Draw background image or procedural template artwork
  if (customPhoto) {
    ctx.drawImage(
      customPhoto.image,
      layout.imageX,
      layout.imageY,
      layout.imageWidth,
      layout.imageHeight,
    );
  } else {
    drawTemplateArtwork(
      ctx,
      templateId,
      layout.imageX,
      layout.imageY,
      layout.imageWidth,
      layout.imageHeight,
    );
  }

  // Draw caption strip if header-top or header-bottom
  if (layout.barHeight > 0) {
    ctx.fillStyle = captionBarTheme === 'dark' ? '#111827' : '#FFFFFF';
    ctx.fillRect(layout.barX, layout.barY, layout.barWidth, layout.barHeight);

    ctx.strokeStyle = captionBarTheme === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)';
    ctx.lineWidth = 2;
    const lineY = layoutMode === 'header-top' ? layout.barHeight : layout.barY;
    ctx.beginPath();
    ctx.moveTo(0, lineY);
    ctx.lineTo(canvasWidth, lineY);
    ctx.stroke();
  }

  const boundsList: LayerBounds[] = [];
  const metricsMap = new Map<string, FittedTextMetrics>();

  // Draw text layers
  for (const layer of layers) {
    const maxWidthPx =
      (clamp(layer.widthPct, MIN_BOX_WIDTH_PCT, MAX_BOX_WIDTH_PCT) / 100) * canvasWidth;
    const maxHeightPx =
      layout.barHeight > 0 &&
      ((layoutMode === 'header-top' && (layer.yPct / 100) * canvasHeight <= layout.barHeight) ||
        (layoutMode === 'header-bottom' && (layer.yPct / 100) * canvasHeight >= layout.barY))
        ? Math.max(40, layout.barHeight - 24)
        : canvasHeight * MAX_LAYER_HEIGHT_FRACTION;

    const metrics = fitTextToBox({
      text: layer.text,
      maxWidthPx,
      maxHeightPx,
      baseFontSize: clamp(layer.fontSize, MIN_FONT_SIZE, MAX_FONT_SIZE),
      uppercase: layer.uppercase,
      autoShrink: layer.autoShrink,
      measureAtSize: (sizePx, line) => {
        ctx.font = buildCanvasFontCss(layer.fontFamily, sizePx, layer.bold, layer.italic);
        return ctx.measureText(line).width;
      },
    });

    metricsMap.set(layer.id, metrics);
    const bounds = computeLayerBoxBounds(layer, canvasWidth, canvasHeight, metrics);
    boundsList.push(bounds);

    ctx.save();
    ctx.translate(bounds.centerX, bounds.centerY);
    ctx.rotate((clamp(layer.rotationDeg, MIN_ROTATION_DEG, MAX_ROTATION_DEG) * Math.PI) / 180);

    // Optional rounded pill/banner background
    if (layer.pillBg) {
      const pillW = Math.max(bounds.boxWidth, metrics.maxLineWidthPx + metrics.fontSize * 0.85);
      const pillH = bounds.boxHeight;
      ctx.fillStyle = hexToRgba(layer.pillColorHex, layer.pillOpacityPct);
      drawRoundedRect(ctx, -pillW / 2, -pillH / 2, pillW, pillH, Math.min(20, pillH * 0.25));
      ctx.fill();
    }

    ctx.font = buildCanvasFontCss(layer.fontFamily, metrics.fontSize, layer.bold, layer.italic);
    ctx.textBaseline = 'middle';
    ctx.textAlign = layer.align;

    const textAnchorX =
      layer.align === 'left'
        ? -maxWidthPx / 2
        : layer.align === 'right'
          ? maxWidthPx / 2
          : 0;

    // When a pill is tight around short left/right text, keep anchor inside box
    const drawX = layer.pillBg
      ? layer.align === 'left'
        ? -(Math.min(bounds.boxWidth, maxWidthPx) / 2) + metrics.fontSize * 0.3
        : layer.align === 'right'
          ? Math.min(bounds.boxWidth, maxWidthPx) / 2 - metrics.fontSize * 0.3
          : 0
      : textAnchorX;

    const firstLineY = -((metrics.lines.length - 1) * metrics.lineHeightPx) / 2;

    if (layer.shadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = Math.max(6, metrics.fontSize * 0.16);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = Math.max(2, metrics.fontSize * 0.06);
    } else {
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
    }

    const strokePx = clamp(layer.strokeWidth, MIN_STROKE_WIDTH, MAX_STROKE_WIDTH);
    if (strokePx > 0) {
      ctx.strokeStyle = normalizeHexColor(layer.strokeColorHex, DEFAULT_STROKE_COLOR);
      ctx.lineWidth = strokePx * 2;
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      for (let i = 0; i < metrics.lines.length; i++) {
        const line = metrics.lines[i];
        if (!line) continue;
        ctx.strokeText(line, drawX, firstLineY + i * metrics.lineHeightPx);
      }
      // Clear shadow before fill pass so shadow isn't doubled
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
    }

    ctx.fillStyle = normalizeHexColor(layer.colorHex, DEFAULT_TEXT_COLOR);
    for (let i = 0; i < metrics.lines.length; i++) {
      const line = metrics.lines[i];
      if (!line) continue;
      ctx.fillText(line, drawX, firstLineY + i * metrics.lineHeightPx);
    }

    ctx.restore();
  }

  // Interactive preview guides (never rendered during export)
  if (showGuides) {
    if (snapGuides.x) {
      ctx.save();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(canvasWidth / 2, 0);
      ctx.lineTo(canvasWidth / 2, canvasHeight);
      ctx.stroke();
      ctx.restore();
    }
    if (snapGuides.y) {
      ctx.save();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(0, canvasHeight / 2);
      ctx.lineTo(canvasWidth, canvasHeight / 2);
      ctx.stroke();
      ctx.restore();
    }

    if (selectedLayerId) {
      const sel = boundsList.find((b) => b.id === selectedLayerId);
      if (sel) {
        ctx.save();
        ctx.translate(sel.centerX, sel.centerY);
        ctx.rotate((sel.rotationDeg * Math.PI) / 180);
        ctx.strokeStyle = '#0EA5E9';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(-sel.boxWidth / 2, -sel.boxHeight / 2, sel.boxWidth, sel.boxHeight);
        ctx.setLineDash([]);

        // Corner handles
        const handleSize = 10;
        const corners = [
          [-sel.boxWidth / 2, -sel.boxHeight / 2],
          [sel.boxWidth / 2, -sel.boxHeight / 2],
          [-sel.boxWidth / 2, sel.boxHeight / 2],
          [sel.boxWidth / 2, sel.boxHeight / 2],
        ];
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 2;
        for (const [hx, hy] of corners) {
          ctx.fillRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
          ctx.strokeRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
        }
        ctx.restore();
      }
    }
  }

  ctx.restore();
  return { boundsList, metricsMap };
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const resolveText = useCallback((key: string) => ui[key] ?? '', [ui]);

  const initialTemplate: TemplateId = 'modern-caption-header';
  const initialSpec = getTemplateSpec(initialTemplate);

  const [templateId, setTemplateId] = useState<TemplateId>(initialTemplate);
  const [customPhoto, setCustomPhoto] = useState<CustomPhoto | null>(null);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(initialSpec.defaultLayoutMode);
  const [captionBarTheme, setCaptionBarTheme] = useState<CaptionBarTheme>(
    initialSpec.defaultCaptionBarTheme,
  );
  const [captionBarPct, setCaptionBarPct] = useState<number>(initialSpec.defaultCaptionBarPct);
  const [layers, setLayers] = useState<TextLayer[]>(() =>
    buildTemplateLayers(
      initialTemplate,
      (k) => ui[k] ?? '',
      initialSpec.defaultLayoutMode,
      initialSpec.defaultCaptionBarPct,
    ),
  );
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    () => layers[0]?.id ?? null,
  );

  const [filenameInput, setFilenameInput] = useState<string>('my-meme');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');
  const [exportQualityPct, setExportQualityPct] = useState<number>(DEFAULT_QUALITY_PCT);
  const [exportScale, setExportScale] = useState<ExportScale>(2);

  const [textColorDraft, setTextColorDraft] = useState<string>('#111827');
  const [strokeColorDraft, setStrokeColorDraft] = useState<string>(DEFAULT_STROKE_COLOR);
  const [pillColorDraft, setPillColorDraft] = useState<string>(DEFAULT_PILL_COLOR);

  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const [snapGuides, setSnapGuides] = useState<SnapGuides>({ x: false, y: false });
  const [activeMetrics, setActiveMetrics] = useState<FittedTextMetrics | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const boundsRef = useRef<LayerBounds[]>([]);
  const dragRef = useRef<DragState | null>(null);
  const layerCounterRef = useRef<number>(100);
  const customPhotoUrlRef = useRef<string | null>(null);

  const selectedLayer = useMemo(
    () => layers.find((l) => l.id === selectedLayerId) ?? null,
    [layers, selectedLayerId],
  );

  // Sync hex draft inputs when switching selected layer
  useEffect(() => {
    if (!selectedLayer) return;
    setTextColorDraft(selectedLayer.colorHex);
    setStrokeColorDraft(selectedLayer.strokeColorHex);
    setPillColorDraft(selectedLayer.pillColorHex);
  }, [selectedLayer?.id]);

  // Revoke object URL on unmount
  useEffect(() => {
    return () => {
      if (customPhotoUrlRef.current) {
        URL.revokeObjectURL(customPhotoUrlRef.current);
      }
    };
  }, []);

  // Auto-clear copy success notice
  useEffect(() => {
    if (copyState !== 'copied') return;
    const id = setTimeout(() => setCopyState('idle'), 2400);
    return () => clearTimeout(id);
  }, [copyState]);

  const baseDimensions = useMemo(() => {
    if (customPhoto) {
      return { width: customPhoto.width, height: customPhoto.height };
    }
    const spec = getTemplateSpec(templateId);
    return { width: spec.width, height: spec.height };
  }, [customPhoto, templateId]);

  const canvasLayout = useMemo(
    () => computeCanvasLayout(baseDimensions.width, baseDimensions.height, layoutMode, captionBarPct),
    [baseDimensions, layoutMode, captionBarPct],
  );

  const exportDims = useMemo(
    () =>
      computeExportDimensions(canvasLayout.canvasWidth, canvasLayout.canvasHeight, exportScale),
    [canvasLayout, exportScale],
  );

  const outputFilename = useMemo(
    () => sanitizeFilename(filenameInput, exportFormat),
    [filenameInput, exportFormat],
  );

  const activeContrast = useMemo(() => {
    if (!selectedLayer) return null;
    let referenceBg = '#1E293B';
    if (selectedLayer.pillBg) {
      referenceBg = selectedLayer.pillColorHex;
    } else if (selectedLayer.strokeWidth >= 2) {
      referenceBg = selectedLayer.strokeColorHex;
    } else if (
      layoutMode !== 'classic-overlay' &&
      ((layoutMode === 'header-top' &&
        (selectedLayer.yPct / 100) * canvasLayout.canvasHeight <= canvasLayout.barHeight) ||
        (layoutMode === 'header-bottom' &&
          (selectedLayer.yPct / 100) * canvasLayout.canvasHeight >= canvasLayout.barY))
    ) {
      referenceBg = captionBarTheme === 'dark' ? '#111827' : '#FFFFFF';
    } else if (templateId === 'two-panel-choice' || templateId === 'expanding-brain') {
      referenceBg = '#FFFFFF';
    }
    return contrastRatio(selectedLayer.colorHex, referenceBg);
  }, [selectedLayer, layoutMode, canvasLayout, captionBarTheme, templateId]);

  // Redraw live preview canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (
      canvas.width !== canvasLayout.canvasWidth ||
      canvas.height !== canvasLayout.canvasHeight
    ) {
      canvas.width = canvasLayout.canvasWidth;
      canvas.height = canvasLayout.canvasHeight;
    }

    const result = renderMemeCanvas({
      ctx,
      scaleFactor: 1,
      baseWidth: baseDimensions.width,
      baseHeight: baseDimensions.height,
      templateId,
      customPhoto,
      layoutMode,
      captionBarTheme,
      captionBarPct,
      layers,
      selectedLayerId,
      showGuides: true,
      snapGuides,
    });

    boundsRef.current = result.boundsList;
    if (selectedLayerId) {
      setActiveMetrics(result.metricsMap.get(selectedLayerId) ?? null);
    } else {
      setActiveMetrics(null);
    }
  }, [
    canvasLayout,
    baseDimensions,
    templateId,
    customPhoto,
    layoutMode,
    captionBarTheme,
    captionBarPct,
    layers,
    selectedLayerId,
    snapGuides,
  ]);

  const updateSelectedLayer = useCallback(
    <K extends keyof TextLayer>(key: K, value: TextLayer[K]) => {
      if (!selectedLayerId) return;
      setLayers((prev) =>
        prev.map((layer) => (layer.id === selectedLayerId ? { ...layer, [key]: value } : layer)),
      );
    },
    [selectedLayerId],
  );

  const handleSelectTemplate = useCallback(
    (nextId: TemplateId) => {
      const spec = getTemplateSpec(nextId);
      setTemplateId(nextId);
      if (customPhotoUrlRef.current) {
        URL.revokeObjectURL(customPhotoUrlRef.current);
        customPhotoUrlRef.current = null;
      }
      setCustomPhoto(null);
      setLayoutMode(spec.defaultLayoutMode);
      setCaptionBarTheme(spec.defaultCaptionBarTheme);
      setCaptionBarPct(spec.defaultCaptionBarPct);
      const nextLayers = buildTemplateLayers(
        nextId,
        resolveText,
        spec.defaultLayoutMode,
        spec.defaultCaptionBarPct,
      );
      setLayers(nextLayers);
      setSelectedLayerId(nextLayers[0]?.id ?? null);
      setErrorMsg('');
      setStatusMsg('');
    },
    [resolveText],
  );

  const handleUploadFile = useCallback(
    (file: File | null) => {
      if (!file) return;
      setErrorMsg('');
      setStatusMsg('');

      const err = validateImageFileMeta(file);
      if (err === 'empty') {
        setErrorMsg(ui.errorFileEmpty);
        return;
      }
      if (err === 'too-large') {
        setErrorMsg(ui.errorFileTooLarge);
        return;
      }
      if (err === 'bad-type') {
        setErrorMsg(ui.errorFileType);
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        if (customPhotoUrlRef.current) {
          URL.revokeObjectURL(customPhotoUrlRef.current);
        }
        customPhotoUrlRef.current = objectUrl;
        setCustomPhoto({
          name: file.name,
          width: img.naturalWidth || 1000,
          height: img.naturalHeight || 750,
          sizeBytes: file.size,
          image: img,
          objectUrl,
        });
        const cleanBase = file.name.replace(/\.(png|jpe?g|webp)$/i, '');
        if (cleanBase) setFilenameInput(`${cleanBase}-meme`);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        setErrorMsg(ui.errorFileDecode);
      };
      img.src = objectUrl;
    },
    [ui],
  );

  const handleAddLayer = useCallback(() => {
    if (layers.length >= MAX_LAYERS) return;
    layerCounterRef.current += 1;
    const newId = `layer-custom-${layerCounterRef.current}`;
    const newLayer = createBlankLayer(newId, ui.textPlaceholder, layers.length);
    setLayers((prev) => [...prev, newLayer]);
    setSelectedLayerId(newId);
  }, [layers.length, ui.textPlaceholder]);

  const handleDuplicateLayer = useCallback(() => {
    if (!selectedLayer || layers.length >= MAX_LAYERS) return;
    layerCounterRef.current += 1;
    const newId = `layer-custom-${layerCounterRef.current}`;
    const clone: TextLayer = {
      ...selectedLayer,
      id: newId,
      xPct: clamp(selectedLayer.xPct + 3, 5, 95),
      yPct: clamp(selectedLayer.yPct + 5, 5, 95),
    };
    setLayers((prev) => [...prev, clone]);
    setSelectedLayerId(newId);
  }, [selectedLayer, layers.length]);

  const handleDeleteLayer = useCallback(() => {
    if (!selectedLayerId) return;
    setLayers((prev) => {
      const next = prev.filter((l) => l.id !== selectedLayerId);
      setSelectedLayerId(next[next.length - 1]?.id ?? null);
      return next;
    });
  }, [selectedLayerId]);

  const handleResetAll = useCallback(() => {
    handleSelectTemplate(templateId);
    setFilenameInput('my-meme');
    setExportFormat('png');
    setExportQualityPct(DEFAULT_QUALITY_PCT);
    setExportScale(2);
    setCopyState('idle');
    setSnapGuides({ x: false, y: false });
  }, [handleSelectTemplate, templateId]);

  const getCanvasPoint = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const pt = getCanvasPoint(e.clientX, e.clientY);
      if (!pt) return;
      const hit = hitTestLayer(pt.x, pt.y, boundsRef.current);
      if (!hit) return;

      setSelectedLayerId(hit.id);
      dragRef.current = {
        pointerId: e.pointerId,
        layerId: hit.id,
        startCanvasX: pt.x,
        startCanvasY: pt.y,
        startCenterX: hit.centerX,
        startCenterY: hit.centerY,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [getCanvasPoint],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      const pt = getCanvasPoint(e.clientX, e.clientY);
      if (!pt) return;

      const updated = computeLayerDragUpdate(
        drag.startCenterX,
        drag.startCenterY,
        pt.x - drag.startCanvasX,
        pt.y - drag.startCanvasY,
        canvasLayout.canvasWidth,
        canvasLayout.canvasHeight,
        SNAP_THRESHOLD_PX,
      );

      setSnapGuides({ x: updated.snappedX, y: updated.snappedY });
      setLayers((prev) =>
        prev.map((layer) =>
          layer.id === drag.layerId
            ? { ...layer, xPct: updated.xPct, yPct: updated.yPct }
            : layer,
        ),
      );
    },
    [getCanvasPoint, canvasLayout],
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setSnapGuides({ x: false, y: false });
  }, []);

  const handleCanvasKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLCanvasElement>) => {
      if (!selectedLayer) return;
      const step = e.shiftKey ? 0.25 : 1;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        updateSelectedLayer('xPct', clamp(Math.round((selectedLayer.xPct - step) * 100) / 100, 2, 98));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        updateSelectedLayer('xPct', clamp(Math.round((selectedLayer.xPct + step) * 100) / 100, 2, 98));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        updateSelectedLayer('yPct', clamp(Math.round((selectedLayer.yPct - step) * 100) / 100, 2, 98));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        updateSelectedLayer('yPct', clamp(Math.round((selectedLayer.yPct + step) * 100) / 100, 2, 98));
      }
    },
    [selectedLayer, updateSelectedLayer],
  );

  const renderExportBlob = useCallback(
    (format: ExportFormat): Promise<Blob | null> => {
      const offscreen = document.createElement('canvas');
      offscreen.width = exportDims.width;
      offscreen.height = exportDims.height;
      const ctx = offscreen.getContext('2d');
      if (!ctx) return Promise.resolve(null);

      renderMemeCanvas({
        ctx,
        scaleFactor: exportDims.effectiveScale,
        baseWidth: baseDimensions.width,
        baseHeight: baseDimensions.height,
        templateId,
        customPhoto,
        layoutMode,
        captionBarTheme,
        captionBarPct,
        layers,
        selectedLayerId: null,
        showGuides: false,
        snapGuides: { x: false, y: false },
      });

      const mime = getExportMime(format);
      const q = format === 'png' ? undefined : clamp(exportQualityPct, MIN_QUALITY_PCT, MAX_QUALITY_PCT) / 100;
      return new Promise<Blob | null>((resolve) => {
        offscreen.toBlob((blob) => resolve(blob), mime, q);
      });
    },
    [
      exportDims,
      baseDimensions,
      templateId,
      customPhoto,
      layoutMode,
      captionBarTheme,
      captionBarPct,
      layers,
      exportQualityPct,
    ],
  );

  const handleDownload = useCallback(async () => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      const blob = await renderExportBlob(exportFormat);
      if (!blob) {
        setErrorMsg(ui.errorExport);
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = outputFilename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setStatusMsg(`${ui.exportSuccessStatus} (${formatByteSize(blob.size)})`);
    } catch {
      setErrorMsg(ui.errorExport);
    }
  }, [renderExportBlob, exportFormat, outputFilename, ui]);

  const handleCopyImage = useCallback(async () => {
    setErrorMsg('');
    setStatusMsg('');
    if (
      typeof ClipboardItem === 'undefined' ||
      !navigator.clipboard ||
      typeof navigator.clipboard.write !== 'function'
    ) {
      setCopyState('unsupported');
      return;
    }

    setCopyState('copying');
    try {
      const pngBlob = await renderExportBlob('png');
      if (!pngBlob) {
        setCopyState('unsupported');
        return;
      }
      const item = new ClipboardItem({ 'image/png': pngBlob });
      await navigator.clipboard.write([item]);
      setCopyState('copied');
    } catch {
      setCopyState('unsupported');
    }
  }, [renderExportBlob]);

  const templateLabels: Record<TemplateId, string> = {
    'two-panel-choice': ui.templateTwoPanel,
    'top-bottom-classic': ui.templateClassic,
    'expanding-brain': ui.templateBrain,
    'modern-caption-header': ui.templateHeader,
    'comparison-split': ui.templateCompare,
    'minimal-dark-poster': ui.templatePoster,
  };

  const fontLabels: Record<FontFamilyId, string> = {
    impact: ui.fontImpact,
    sans: ui.fontSans,
    serif: ui.fontSerif,
    mono: ui.fontMono,
  };

  const layoutLabels: Record<LayoutMode, string> = {
    'classic-overlay': ui.layoutClassic,
    'header-top': ui.layoutHeaderTop,
    'header-bottom': ui.layoutHeaderBottom,
  };

  const alignLabels: Record<TextAlignMode, string> = {
    left: ui.alignLeft,
    center: ui.alignCenter,
    right: ui.alignRight,
  };

  const textHexValid = isValidHexColor(textColorDraft);
  const strokeHexValid = isValidHexColor(strokeColorDraft);
  const pillHexValid = isValidHexColor(pillColorDraft);

  const contrastLabel =
    activeContrast === null
      ? ui.valueNone
      : activeContrast >= 7
        ? ui.contrastGood
        : activeContrast >= 4.5
          ? ui.contrastFair
          : ui.contrastLow;

  const activeWordCount = selectedLayer ? countActiveWords(selectedLayer.text) : 0;

  return (
    <div className="stack" dir={dir} style={{ gap: '1.25rem' }}>
      <div className="split" style={{ alignItems: 'start', gap: '1.25rem' }}>
        {/* Left: Live interactive meme canvas & quick stats */}
        <div className="stack" style={{ gap: '1rem', minWidth: 0 }}>
          <section
            className="panel stack"
            style={{
              gap: '0.75rem',
              outline: isDraggingFile ? '2px dashed var(--accent, #0ea5e9)' : undefined,
              outlineOffset: '-4px',
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFile(false);
              const file = e.dataTransfer.files?.[0] ?? null;
              handleUploadFile(file);
            }}
          >
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong className="row" style={{ gap: '0.4rem' }}>
                <IconPhoto size={18} aria-hidden />
                {ui.canvasHeading}
              </strong>
              <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {canvasLayout.canvasWidth} × {canvasLayout.canvasHeight}
                {ui.pxUnit}
              </span>
            </div>

            <div
              style={{
                position: 'relative',
                width: '100%',
                borderRadius: '0.5rem',
                overflow: 'hidden',
                border: '1px solid var(--border, rgba(148,163,184,0.35))',
                background: '#0f172a',
              }}
            >
              <canvas
                ref={canvasRef}
                role="img"
                tabIndex={0}
                aria-label={ui.canvasAria}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onKeyDown={handleCanvasKeyDown}
                style={{
                  display: 'block',
                  width: '100%',
                  height: 'auto',
                  touchAction: 'none',
                  cursor: 'grab',
                }}
              />
              {isDraggingFile && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'rgba(15, 23, 42, 0.82)',
                    color: '#f8fafc',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    padding: '1rem',
                    textAlign: 'center',
                    pointerEvents: 'none',
                  }}
                >
                  <IconPhotoUp size={32} aria-hidden />
                  <strong>{ui.dropOverlayText}</strong>
                </div>
              )}
            </div>

            <p className="meta" style={{ margin: 0 }}>
              {ui.dragHint}
            </p>

            {/* Primary export actions */}
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <button type="button" className="btn primary" onClick={handleDownload}>
                <IconDownload size={18} aria-hidden />
                {ui.downloadButton}
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleCopyImage}
                disabled={copyState === 'copying'}
              >
                {copyState === 'copied' ? (
                  <IconCheck size={18} aria-hidden />
                ) : (
                  <IconClipboard size={18} aria-hidden />
                )}
                {copyState === 'copying'
                  ? ui.copyingStatus
                  : copyState === 'copied'
                    ? ui.copiedImageStatus
                    : ui.copyImageButton}
              </button>
              <button type="button" className="btn" onClick={handleResetAll}>
                <IconRestore size={18} aria-hidden />
                {common.reset || ui.resetAllButton}
              </button>
            </div>

            {copyState === 'unsupported' && (
              <div role="alert" className="row" style={{ gap: '0.4rem', alignItems: 'flex-start' }}>
                <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0 }} />
                <span className="meta">{ui.copyUnsupportedNotice}</span>
              </div>
            )}

            {errorMsg && (
              <div role="alert" className="row" style={{ gap: '0.4rem', alignItems: 'flex-start' }}>
                <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0 }} />
                <span>{errorMsg}</span>
              </div>
            )}

            {statusMsg && (
              <div role="status" className="row" style={{ gap: '0.4rem', alignItems: 'flex-start' }}>
                <IconCheck size={18} aria-hidden style={{ flexShrink: 0 }} />
                <span className="meta">{statusMsg}</span>
              </div>
            )}
          </section>

          {/* Compact stats bar */}
          <div className="pair" style={{ gap: '0.75rem' }}>
            <div className="stat">
              <span className="meta">{ui.statCanvasSize}</span>
              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {canvasLayout.canvasWidth} × {canvasLayout.canvasHeight}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statExportSize}</span>
              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {exportDims.width} × {exportDims.height}
              </strong>
            </div>
          </div>
          <div className="pair" style={{ gap: '0.75rem' }}>
            <div className="stat">
              <span className="meta">{ui.statLayers}</span>
              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {layers.length} / {MAX_LAYERS}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statContrast}</span>
              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {activeContrast !== null ? `${activeContrast.toFixed(2)}:1` : '—'}
              </strong>
              <span className="meta">{contrastLabel}</span>
            </div>
          </div>

          {/* Metrics breakdown table */}
          <section className="panel stack" style={{ gap: '0.5rem' }}>
            <strong>{ui.detailsHeading}</strong>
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
                    <td>{ui.rowSource}</td>
                    <td>
                      {customPhoto ? (
                        <span dir="ltr">{customPhoto.name}</span>
                      ) : (
                        templateLabels[templateId]
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowLayout}</td>
                    <td>
                      {layoutLabels[layoutMode]}
                      {canvasLayout.barHeight > 0
                        ? ` (${canvasLayout.barHeight}${ui.pxUnit})`
                        : ''}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowActiveLayer}</td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {selectedLayer
                        ? `X ${selectedLayer.xPct}% · Y ${selectedLayer.yPct}%`
                        : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowFittedSize}</td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {activeMetrics ? `${activeMetrics.fontSize}${ui.pxUnit}` : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowAutoShrinkStatus}</td>
                    <td>{activeMetrics?.didShrink ? ui.valueYes : ui.valueNo}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowLineCount}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {activeMetrics ? `${activeMetrics.lines.length} ${ui.valueLines}` : '—'} ·{' '}
                      {`${activeWordCount} ${ui.valueWords}`}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowOutputFile}</td>
                    <td>
                      <code className="output" dir="ltr">
                        {outputFilename}
                      </code>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.privacyNote}
            </p>
          </section>
        </div>

        {/* Right: Controls stack */}
        <div className="stack" style={{ gap: '1rem', minWidth: 0 }}>
          {/* Templates & local upload */}
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong className="row" style={{ gap: '0.4rem' }}>
                <IconSparkles size={18} aria-hidden />
                {ui.templatesHeading}
              </strong>
              <input
                ref={fileInputRef}
                type="file"
                accept={[...ACCEPTED_IMAGE_MIMES, ...ACCEPTED_IMAGE_EXTENSIONS].join(',')}
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  handleUploadFile(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                className="btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={16} aria-hidden />
                {ui.uploadPhotoButton}
              </button>
            </div>

            {customPhoto && (
              <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                <span className="meta">
                  {ui.customPhotoBadge}: <strong dir="ltr">{customPhoto.name}</strong> (
                  {formatByteSize(customPhoto.sizeBytes)})
                </span>
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleSelectTemplate(templateId)}
                >
                  <IconRefresh size={15} aria-hidden />
                  {ui.useTemplateButton}
                </button>
              </div>
            )}

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: '0.45rem',
              }}
            >
              {TEMPLATE_IDS.map((id) => {
                const active = !customPhoto && templateId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => handleSelectTemplate(id)}
                    style={{ justifyContent: 'flex-start', textAlign: 'start' }}
                  >
                    {templateLabels[id]}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Layout mode & caption header bar */}
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <strong className="row" style={{ gap: '0.4rem' }}>
              <IconLayoutColumns size={18} aria-hidden />
              {ui.layoutHeading}
            </strong>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {LAYOUT_MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={layoutMode === mode ? 'btn primary' : 'btn'}
                  aria-pressed={layoutMode === mode}
                  onClick={() => setLayoutMode(mode)}
                >
                  {layoutLabels[mode]}
                </button>
              ))}
            </div>

            {layoutMode !== 'classic-overlay' && (
              <div className="pair" style={{ gap: '0.75rem', alignItems: 'end' }}>
                <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
                  <span>{ui.barThemeLabel}</span>
                  <div className="actions" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
                    {CAPTION_BAR_THEMES.map((theme) => (
                      <button
                        key={theme}
                        type="button"
                        className={captionBarTheme === theme ? 'btn primary' : 'btn'}
                        aria-pressed={captionBarTheme === theme}
                        onClick={() => setCaptionBarTheme(theme)}
                      >
                        {theme === 'light' ? ui.barThemeLight : ui.barThemeDark}
                      </button>
                    ))}
                  </div>
                </div>
                <Range
                  label={ui.barHeightLabel}
                  value={captionBarPct}
                  min={MIN_CAPTION_BAR_PCT}
                  max={MAX_CAPTION_BAR_PCT}
                  step={1}
                  unit={ui.pctUnit}
                  onChange={setCaptionBarPct}
                />
              </div>
            )}
          </section>

          {/* Text layer manager */}
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong className="row" style={{ gap: '0.4rem' }}>
                <IconStack2 size={18} aria-hidden />
                {ui.layersHeading}
              </strong>
              <div className="actions" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={layers.length >= MAX_LAYERS}
                  onClick={handleAddLayer}
                >
                  <IconPlus size={16} aria-hidden />
                  {ui.addLayerButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!selectedLayer || layers.length >= MAX_LAYERS}
                  onClick={handleDuplicateLayer}
                >
                  <IconCopy size={16} aria-hidden />
                  {ui.duplicateLayerButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!selectedLayer}
                  onClick={handleDeleteLayer}
                  aria-label={ui.deleteLayerButton}
                >
                  <IconTrash size={16} aria-hidden />
                  {ui.deleteLayerButton}
                </button>
              </div>
            </div>

            {layers.length >= MAX_LAYERS && (
              <p className="meta" style={{ margin: 0 }}>
                {ui.layerLimitNotice}
              </p>
            )}

            {layers.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.noLayersNotice}
              </p>
            ) : (
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                {layers.map((layer, index) => {
                  const snippet = layer.text.trim().slice(0, 18);
                  const active = layer.id === selectedLayerId;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      className={active ? 'btn primary' : 'btn'}
                      aria-pressed={active}
                      onClick={() => setSelectedLayerId(layer.id)}
                    >
                      {ui.layerLabelPrefix} {index + 1}
                      {snippet ? `: ${snippet}${layer.text.trim().length > 18 ? '…' : ''}` : ''}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Active layer styling editor */}
          {selectedLayer && (
            <section className="panel stack" style={{ gap: '0.85rem' }}>
              <strong className="row" style={{ gap: '0.4rem' }}>
                <IconTypography size={18} aria-hidden />
                {ui.editorHeading}
              </strong>

              <label className="stack" style={{ gap: '0.3rem' }}>
                <span>{ui.textInputLabel}</span>
                <textarea
                  rows={2}
                  maxLength={MAX_TEXT_LENGTH}
                  placeholder={ui.textPlaceholder}
                  value={selectedLayer.text}
                  onChange={(e) => updateSelectedLayer('text', e.target.value)}
                />
              </label>

              <div className="pair" style={{ gap: '0.75rem' }}>
                <label className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                  <span>{ui.fontFamilyLabel}</span>
                  <select
                    value={selectedLayer.fontFamily}
                    onChange={(e) =>
                      updateSelectedLayer('fontFamily', e.target.value as FontFamilyId)
                    }
                  >
                    {FONT_FAMILIES.map((fam) => (
                      <option key={fam} value={fam}>
                        {fontLabels[fam]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                  <span>{ui.alignLabel}</span>
                  <select
                    value={selectedLayer.align}
                    onChange={(e) =>
                      updateSelectedLayer('align', e.target.value as TextAlignMode)
                    }
                  >
                    {TEXT_ALIGN_MODES.map((mode) => (
                      <option key={mode} value={mode}>
                        {alignLabels[mode]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="stack" style={{ gap: '0.35rem' }}>
                <span>{ui.styleTogglesLabel}</span>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
                  <button
                    type="button"
                    className={selectedLayer.bold ? 'btn primary' : 'btn'}
                    aria-pressed={selectedLayer.bold}
                    onClick={() => updateSelectedLayer('bold', !selectedLayer.bold)}
                  >
                    {ui.boldLabel}
                  </button>
                  <button
                    type="button"
                    className={selectedLayer.italic ? 'btn primary' : 'btn'}
                    aria-pressed={selectedLayer.italic}
                    onClick={() => updateSelectedLayer('italic', !selectedLayer.italic)}
                  >
                    {ui.italicLabel}
                  </button>
                  <button
                    type="button"
                    className={selectedLayer.uppercase ? 'btn primary' : 'btn'}
                    aria-pressed={selectedLayer.uppercase}
                    onClick={() => updateSelectedLayer('uppercase', !selectedLayer.uppercase)}
                  >
                    {ui.uppercaseLabel}
                  </button>
                  <button
                    type="button"
                    className={selectedLayer.autoShrink ? 'btn primary' : 'btn'}
                    aria-pressed={selectedLayer.autoShrink}
                    onClick={() => updateSelectedLayer('autoShrink', !selectedLayer.autoShrink)}
                  >
                    {ui.autoShrinkLabel}
                  </button>
                  <button
                    type="button"
                    className={selectedLayer.shadow ? 'btn primary' : 'btn'}
                    aria-pressed={selectedLayer.shadow}
                    onClick={() => updateSelectedLayer('shadow', !selectedLayer.shadow)}
                  >
                    {ui.shadowLabel}
                  </button>
                  <button
                    type="button"
                    className={selectedLayer.pillBg ? 'btn primary' : 'btn'}
                    aria-pressed={selectedLayer.pillBg}
                    onClick={() => updateSelectedLayer('pillBg', !selectedLayer.pillBg)}
                  >
                    {ui.pillBgLabel}
                  </button>
                </div>
              </div>

              <div className="pair" style={{ gap: '0.75rem' }}>
                <Range
                  label={ui.fontSizeLabel}
                  value={selectedLayer.fontSize}
                  min={MIN_FONT_SIZE}
                  max={MAX_FONT_SIZE}
                  step={1}
                  unit={ui.pxUnit}
                  onChange={(v) => updateSelectedLayer('fontSize', v)}
                />
                <Range
                  label={ui.strokeWidthLabel}
                  value={selectedLayer.strokeWidth}
                  min={MIN_STROKE_WIDTH}
                  max={MAX_STROKE_WIDTH}
                  step={1}
                  unit={ui.pxUnit}
                  onChange={(v) => updateSelectedLayer('strokeWidth', v)}
                />
              </div>

              <div className="pair" style={{ gap: '0.75rem' }}>
                <label className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                  <span className="row" style={{ gap: '0.35rem' }}>
                    <IconPalette size={15} aria-hidden />
                    {ui.textColorLabel}
                  </span>
                  <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                    <input
                      type="color"
                      aria-label={ui.textColorLabel}
                      value={selectedLayer.colorHex}
                      onChange={(e) => {
                        const hex = e.target.value.toUpperCase();
                        setTextColorDraft(hex);
                        updateSelectedLayer('colorHex', hex);
                      }}
                      style={{ width: '2.5rem', height: '2.3rem', padding: 0, cursor: 'pointer' }}
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={textColorDraft}
                      onChange={(e) => {
                        const v = e.target.value;
                        setTextColorDraft(v);
                        if (isValidHexColor(v)) {
                          updateSelectedLayer('colorHex', normalizeHexColor(v));
                        }
                      }}
                      style={{ minWidth: 0, flex: 1 }}
                    />
                  </div>
                  {!textHexValid && (
                    <small role="alert" className="meta">
                      {ui.hexInvalidError}
                    </small>
                  )}
                </label>

                <label className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                  <span>{ui.strokeColorLabel}</span>
                  <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                    <input
                      type="color"
                      aria-label={ui.strokeColorLabel}
                      value={selectedLayer.strokeColorHex}
                      onChange={(e) => {
                        const hex = e.target.value.toUpperCase();
                        setStrokeColorDraft(hex);
                        updateSelectedLayer('strokeColorHex', hex);
                      }}
                      style={{ width: '2.5rem', height: '2.3rem', padding: 0, cursor: 'pointer' }}
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={strokeColorDraft}
                      onChange={(e) => {
                        const v = e.target.value;
                        setStrokeColorDraft(v);
                        if (isValidHexColor(v)) {
                          updateSelectedLayer('strokeColorHex', normalizeHexColor(v));
                        }
                      }}
                      style={{ minWidth: 0, flex: 1 }}
                    />
                  </div>
                  {!strokeHexValid && (
                    <small role="alert" className="meta">
                      {ui.hexInvalidError}
                    </small>
                  )}
                </label>
              </div>

              {selectedLayer.pillBg && (
                <div className="pair" style={{ gap: '0.75rem', alignItems: 'end' }}>
                  <label className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                    <span>{ui.pillColorLabel}</span>
                    <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                      <input
                        type="color"
                        aria-label={ui.pillColorLabel}
                        value={selectedLayer.pillColorHex}
                        onChange={(e) => {
                          const hex = e.target.value.toUpperCase();
                          setPillColorDraft(hex);
                          updateSelectedLayer('pillColorHex', hex);
                        }}
                        style={{ width: '2.5rem', height: '2.3rem', padding: 0, cursor: 'pointer' }}
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={pillColorDraft}
                        onChange={(e) => {
                          const v = e.target.value;
                          setPillColorDraft(v);
                          if (isValidHexColor(v)) {
                            updateSelectedLayer('pillColorHex', normalizeHexColor(v));
                          }
                        }}
                        style={{ minWidth: 0, flex: 1 }}
                      />
                    </div>
                    {!pillHexValid && (
                      <small role="alert" className="meta">
                        {ui.hexInvalidError}
                      </small>
                    )}
                  </label>
                  <Range
                    label={ui.pillOpacityLabel}
                    value={selectedLayer.pillOpacityPct}
                    min={MIN_PILL_OPACITY_PCT}
                    max={MAX_PILL_OPACITY_PCT}
                    step={1}
                    unit={ui.pctUnit}
                    onChange={(v) => updateSelectedLayer('pillOpacityPct', v)}
                  />
                </div>
              )}

              <div className="pair" style={{ gap: '0.75rem' }}>
                <Range
                  label={ui.boxWidthLabel}
                  value={selectedLayer.widthPct}
                  min={MIN_BOX_WIDTH_PCT}
                  max={MAX_BOX_WIDTH_PCT}
                  step={1}
                  unit={ui.pctUnit}
                  onChange={(v) => updateSelectedLayer('widthPct', v)}
                />
                <Range
                  label={ui.rotationLabel}
                  value={selectedLayer.rotationDeg}
                  min={MIN_ROTATION_DEG}
                  max={MAX_ROTATION_DEG}
                  step={1}
                  unit={ui.degUnit}
                  onChange={(v) => updateSelectedLayer('rotationDeg', v)}
                />
              </div>

              <div className="pair" style={{ gap: '0.75rem' }}>
                <Range
                  label={ui.posXLabel}
                  value={selectedLayer.xPct}
                  min={2}
                  max={98}
                  step={0.5}
                  unit={ui.pctUnit}
                  onChange={(v) => updateSelectedLayer('xPct', v)}
                />
                <Range
                  label={ui.posYLabel}
                  value={selectedLayer.yPct}
                  min={2}
                  max={98}
                  step={0.5}
                  unit={ui.pctUnit}
                  onChange={(v) => updateSelectedLayer('yPct', v)}
                />
              </div>

              <div className="actions" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => updateSelectedLayer('xPct', 50)}
                >
                  <IconAdjustments size={15} aria-hidden />
                  {ui.centerXButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => updateSelectedLayer('yPct', 50)}
                >
                  <IconAdjustments size={15} aria-hidden />
                  {ui.centerYButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => updateSelectedLayer('rotationDeg', 0)}
                >
                  <IconRotate2 size={15} aria-hidden />
                  {ui.rotationLabel} 0{ui.degUnit}
                </button>
              </div>
            </section>
          )}

          {/* Export settings */}
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <strong className="row" style={{ gap: '0.4rem' }}>
              <IconDownload size={18} aria-hidden />
              {ui.exportHeading}
            </strong>

            <div className="pair" style={{ gap: '0.75rem' }}>
              <label className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                <span>{ui.filenameLabel}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={filenameInput}
                  placeholder={ui.filenamePlaceholder}
                  onChange={(e) => setFilenameInput(e.target.value)}
                />
              </label>
              <label className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                <span>{ui.formatLabel}</span>
                <select
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
                >
                  {EXPORT_FORMATS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt === 'png'
                        ? ui.formatPng
                        : fmt === 'jpeg'
                          ? ui.formatJpeg
                          : ui.formatWebp}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair" style={{ gap: '0.75rem', alignItems: 'end' }}>
              <div className="stack" style={{ gap: '0.35rem', minWidth: 0 }}>
                <span>{ui.scaleLabel}</span>
                <div className="actions" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
                  {EXPORT_SCALES.map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      className={exportScale === sc ? 'btn primary' : 'btn'}
                      aria-pressed={exportScale === sc}
                      onClick={() => setExportScale(sc)}
                    >
                      {sc === 1 ? ui.scale1x : ui.scale2x}
                    </button>
                  ))}
                </div>
              </div>

              {exportFormat !== 'png' && (
                <Range
                  label={ui.qualityLabel}
                  value={exportQualityPct}
                  min={MIN_QUALITY_PCT}
                  max={MAX_QUALITY_PCT}
                  step={1}
                  unit={ui.pctUnit}
                  onChange={setExportQualityPct}
                />
              )}
            </div>

            {exportDims.wasCapped && (
              <p className="meta" style={{ margin: 0 }}>
                {ui.scaleCappedNote}
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
