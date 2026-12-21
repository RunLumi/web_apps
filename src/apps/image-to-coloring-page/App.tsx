import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type DragEvent,
  type PointerEvent,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsLeftRight,
  IconCheck,
  IconDownload,
  IconEraser,
  IconInfoCircle,
  IconPalette,
  IconPhoto,
  IconPhotoUp,
  IconPrinter,
  IconRestore,
  IconSparkles,
  IconTypography,
  IconUpload,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCEPTED_IMAGE_EXTENSIONS,
  ACCEPTED_IMAGE_MIMES,
  ALGORITHMS,
  buildExportFilename,
  clamp,
  computePrintableSheetLayout,
  computeProcessSize,
  DEFAULT_SETTINGS,
  DEMO_HEIGHT,
  DEMO_SCENES,
  DEMO_WIDTH,
  INK_COLOR_IDS,
  INK_COLORS,
  MAX_DETAIL,
  MAX_SMOOTHING,
  MAX_SPECKLE,
  MAX_THICKNESS,
  MAX_THRESHOLD,
  MAX_TITLE_LENGTH,
  MIN_DETAIL,
  MIN_SMOOTHING,
  MIN_SPECKLE,
  MIN_THICKNESS,
  MIN_THRESHOLD,
  PAPER_SPECS,
  renderLineArt,
  sanitizeTitle,
  validateImageFileMeta,
  type ColoringStats,
  type DemoSceneId,
  type InkColorId,
  type LineArtAlgorithm,
  type LineArtSettings,
  type PaperSizeId,
  type ViewMode,
} from './lineArt';

type SourceAsset = {
  id: string;
  name: string;
  sourceWidth: number;
  sourceHeight: number;
  processWidth: number;
  processHeight: number;
  sourceCanvas: HTMLCanvasElement;
  imageData: ImageData;
  isDemo: boolean;
  demoScene?: DemoSceneId;
};

type StatusNotice = {
  kind: 'idle' | 'ok' | 'error';
  message: string;
};

const SCOPED_CSS = `
.cp-root {
  --cp-accent: var(--accent, #2563eb);
  --cp-line: var(--line, rgba(148, 163, 184, 0.28));
  --cp-surface: var(--panel, #ffffff);
  --cp-muted: var(--muted, #64748b);
}
.cp-gallery {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 0.55rem;
}
.cp-scene-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  text-align: start;
  padding: 0.5rem 0.65rem;
  border-radius: 0.7rem;
  border: 1px solid var(--cp-line);
  background: var(--cp-surface);
  color: inherit;
  cursor: pointer;
  transition: border-color 140ms ease, box-shadow 140ms ease, transform 120ms ease;
  font-size: 0.88rem;
  font-weight: 600;
}
.cp-scene-btn:hover {
  border-color: var(--cp-accent);
}
.cp-scene-btn[aria-pressed="true"] {
  border-color: var(--cp-accent);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--cp-accent) 22%, transparent);
}
.cp-thumb {
  width: 48px;
  height: 36px;
  border-radius: 0.35rem;
  object-fit: cover;
  flex-shrink: 0;
  border: 1px solid rgba(15, 23, 42, 0.14);
}
.cp-dropzone {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  padding: 0.7rem 0.9rem;
  border-radius: 0.75rem;
  border: 1.5px dashed var(--cp-line);
  background: color-mix(in srgb, var(--cp-accent) 3%, transparent);
  transition: border-color 140ms ease, background 140ms ease;
}
.cp-dropzone.is-drag {
  border-color: var(--cp-accent);
  background: color-mix(in srgb, var(--cp-accent) 10%, transparent);
}
.cp-stage-wrap {
  position: relative;
  width: 100%;
  border-radius: 0.85rem;
  overflow: hidden;
  border: 1px solid var(--cp-line);
  background-color: #ffffff;
  touch-action: none;
  user-select: none;
}
.cp-stage-wrap.is-checker {
  background-image:
    linear-gradient(45deg, #e2e8f0 25%, transparent 25%),
    linear-gradient(-45deg, #e2e8f0 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #e2e8f0 75%),
    linear-gradient(-45deg, transparent 75%, #e2e8f0 75%);
  background-size: 20px 20px;
  background-position: 0 0, 0 10px, 10px -10px, -10px 0;
}
.cp-stage-wrap.is-invert {
  background-color: #161b22;
}
.cp-stage-canvas {
  display: block;
  width: 100%;
  height: auto;
}
.cp-badge {
  position: absolute;
  top: 0.6rem;
  padding: 0.22rem 0.58rem;
  border-radius: 999px;
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.01em;
  background: rgba(15, 23, 42, 0.72);
  color: #ffffff;
  pointer-events: none;
}
.cp-badge-left {
  left: 0.6rem;
}
.cp-badge-right {
  right: 0.6rem;
}
.cp-curtain-line {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: #ffffff;
  box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.55);
  pointer-events: none;
  transform: translateX(-50%);
}
.cp-curtain-knob {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background: #ffffff;
  color: #0f172a;
  border: 2px solid #0f172a;
  display: grid;
  place-items: center;
  box-shadow: 0 3px 10px rgba(15, 23, 42, 0.28);
}
.cp-algo-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.45rem;
}
.cp-algo-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.15rem;
  text-align: start;
  padding: 0.55rem 0.7rem;
  border-radius: 0.65rem;
  border: 1px solid var(--cp-line);
  background: transparent;
  color: inherit;
  cursor: pointer;
  transition: border-color 120ms ease, background 120ms ease;
}
.cp-algo-card:hover {
  border-color: var(--cp-accent);
}
.cp-algo-card[aria-pressed="true"] {
  border-color: var(--cp-accent);
  background: color-mix(in srgb, var(--cp-accent) 9%, transparent);
}
.cp-algo-title {
  font-size: 0.88rem;
  font-weight: 700;
}
.cp-algo-desc {
  font-size: 0.78rem;
  color: var(--cp-muted);
  line-height: 1.35;
}
.cp-swatch-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}
.cp-swatch-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.38rem 0.65rem;
  border-radius: 999px;
  border: 1px solid var(--cp-line);
  background: transparent;
  color: inherit;
  cursor: pointer;
  font-size: 0.82rem;
  font-weight: 600;
}
.cp-swatch-btn[aria-pressed="true"] {
  border-color: var(--cp-accent);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--cp-accent) 22%, transparent);
}
.cp-swatch-dot {
  width: 12px;
  height: 12px;
  border-radius: 999px;
  border: 1px solid rgba(15, 23, 42, 0.28);
  flex-shrink: 0;
}
.cp-check-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.88rem;
  cursor: pointer;
}
.cp-alert {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.6rem 0.75rem;
  border-radius: 0.6rem;
  border: 1px solid #dc2626;
  background: rgba(220, 38, 38, 0.08);
  color: #b91c1c;
  font-size: 0.86rem;
  font-weight: 500;
}
.cp-ok {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.55rem 0.75rem;
  border-radius: 0.6rem;
  border: 1px solid #16a34a;
  background: rgba(22, 163, 74, 0.08);
  color: #15803d;
  font-size: 0.86rem;
  font-weight: 500;
}
.cp-print-only {
  display: none;
}
.cp-seg-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}
.cp-seg-btn {
  padding: 0.34rem 0.65rem;
  border-radius: 0.5rem;
  border: 1px solid var(--cp-line);
  background: transparent;
  color: inherit;
  cursor: pointer;
  font-size: 0.82rem;
  font-weight: 600;
}
.cp-seg-btn[aria-pressed="true"] {
  border-color: var(--cp-accent);
  background: var(--cp-accent);
  color: #ffffff;
}
.cp-text-input {
  width: 100%;
  box-sizing: border-box;
  padding: 0.48rem 0.65rem;
  border-radius: 0.55rem;
  border: 1px solid var(--cp-line);
  background: var(--cp-surface);
  color: inherit;
  font: inherit;
  font-size: 0.9rem;
}
@media print {
  @page {
    margin: 0.25in;
  }
  body * {
    visibility: hidden !important;
  }
  .cp-print-only,
  .cp-print-only * {
    visibility: visible !important;
  }
  .cp-print-only {
    display: flex !important;
    position: fixed;
    inset: 0;
    align-items: center;
    justify-content: center;
    background: #ffffff;
    padding: 0;
    margin: 0;
    z-index: 99999;
  }
  .cp-print-only img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }
}
`;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawCloud(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx - 38 * s, cy + 4 * s, 26 * s, Math.PI * 0.5, Math.PI * 1.45);
  ctx.arc(cx - 10 * s, cy - 16 * s, 32 * s, Math.PI * 1.05, Math.PI * 1.9);
  ctx.arc(cx + 28 * s, cy - 10 * s, 27 * s, Math.PI * 1.15, Math.PI * 2.0);
  ctx.arc(cx + 46 * s, cy + 8 * s, 20 * s, Math.PI * 1.4, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawGardenHouseScene(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
  sky.addColorStop(0, '#7DD3FC');
  sky.addColorStop(1, '#E0F2FE');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Beaming sun
  const sx = 152;
  const sy = 128;
  ctx.save();
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * 66, sy + Math.sin(a) * 66);
    ctx.lineTo(sx + Math.cos(a) * 92, sy + Math.sin(a) * 92);
    ctx.stroke();
  }
  ctx.fillStyle = '#FDE047';
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(sx, sy, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Clouds
  drawCloud(ctx, 400, 128, 1.0);
  drawCloud(ctx, 790, 110, 1.15);

  // Rolling distant hills
  ctx.fillStyle = '#86EFAC';
  ctx.strokeStyle = '#166534';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 495);
  ctx.quadraticCurveTo(230, 385, 500, 480);
  ctx.quadraticCurveTo(750, 395, w, 470);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front lawn
  ctx.fillStyle = '#4ADE80';
  ctx.beginPath();
  ctx.moveTo(0, 540);
  ctx.quadraticCurveTo(480, 495, w, 535);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#15803D';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Winding stone path
  ctx.fillStyle = '#FDE68A';
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(452, 540);
  ctx.quadraticCurveTo(410, 625, 340, h);
  ctx.lineTo(540, h);
  ctx.quadraticCurveTo(510, 625, 524, 540);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Stepping stones
  for (const [x, y, rx, ry] of [
    [474, 575, 24, 12],
    [458, 622, 29, 14],
    [438, 678, 35, 16],
  ] as const) {
    ctx.fillStyle = '#E5E7EB';
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Cozy oak tree on left
  ctx.fillStyle = '#92400E';
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 118, 395, 58, 175, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#22C55E';
  ctx.strokeStyle = '#14532D';
  ctx.lineWidth = 4.5;
  for (const [tx, ty, r] of [
    [146, 330, 74],
    [92, 360, 50],
    [198, 360, 52],
    [122, 286, 46],
    [176, 292, 44],
  ] as const) {
    ctx.beginPath();
    ctx.arc(tx, ty, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Picket fence across background
  ctx.fillStyle = '#FEF3C7';
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 3;
  ctx.fillRect(218, 495, 560, 14);
  ctx.strokeRect(218, 495, 560, 14);
  ctx.fillRect(218, 528, 560, 14);
  ctx.strokeRect(218, 528, 560, 14);
  for (let fx = 224; fx <= 760; fx += 34) {
    if (fx > 300 && fx < 650) continue;
    ctx.beginPath();
    ctx.moveTo(fx, 558);
    ctx.lineTo(fx, 476);
    ctx.lineTo(fx + 10, 458);
    ctx.lineTo(fx + 20, 476);
    ctx.lineTo(fx + 20, 558);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Stone chimney
  ctx.fillStyle = '#CBD5E1';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4;
  ctx.fillRect(584, 212, 54, 118);
  ctx.strokeRect(584, 212, 54, 118);
  ctx.fillRect(576, 200, 70, 20);
  ctx.strokeRect(576, 200, 70, 20);
  // Smoke curls
  for (const [cx, cy, r] of [
    [616, 174, 14],
    [638, 148, 19],
    [664, 116, 22],
  ] as const) {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Cottage body
  ctx.fillStyle = '#FEF9C3';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 5;
  ctx.fillRect(318, 336, 336, 212);
  ctx.strokeRect(318, 336, 336, 212);

  // Terracotta roof with scallop tiles
  ctx.fillStyle = '#F97316';
  ctx.strokeStyle = '#7C2D12';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(278, 350);
  ctx.lineTo(486, 204);
  ctx.lineTo(694, 350);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Roof tile rows
  ctx.strokeStyle = '#9A3412';
  ctx.lineWidth = 3;
  for (let row = 1; row <= 3; row++) {
    const t = row / 4;
    const y = 204 + (350 - 204) * t;
    const half = 208 * t;
    ctx.beginPath();
    ctx.moveTo(486 - half + 10, y);
    ctx.lineTo(486 + half - 10, y);
    ctx.stroke();
  }

  // Attic round window
  ctx.fillStyle = '#BAE6FD';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(486, 286, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(486, 258);
  ctx.lineTo(486, 314);
  ctx.moveTo(458, 286);
  ctx.lineTo(514, 286);
  ctx.stroke();

  // Arched wooden door
  ctx.fillStyle = '#D97706';
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(448, 548);
  ctx.lineTo(448, 468);
  ctx.arc(486, 468, 38, Math.PI, 0);
  ctx.lineTo(524, 548);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(510, 496, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Two cozy cottage windows with flower boxes
  for (const wx of [346, 554]) {
    ctx.fillStyle = '#BAE6FD';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, wx, 404, 72, 72, 8);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx + 36, 404);
    ctx.lineTo(wx + 36, 476);
    ctx.moveTo(wx, 440);
    ctx.lineTo(wx + 72, 440);
    ctx.stroke();

    // Flower box
    ctx.fillStyle = '#B45309';
    ctx.fillRect(wx - 6, 472, 84, 20);
    ctx.strokeRect(wx - 6, 472, 84, 20);
    for (let f = 0; f < 3; f++) {
      ctx.fillStyle = f === 1 ? '#FACC15' : '#FB7185';
      ctx.beginPath();
      ctx.arc(wx + 12 + f * 24, 466, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Garden bushes and daisies in foreground
  const drawFlower = (fx: number, fy: number, petal: string) => {
    ctx.strokeStyle = '#15803D';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy + 44);
    ctx.stroke();
    ctx.fillStyle = petal;
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2.5;
    for (let p = 0; p < 6; p++) {
      const a = (p * Math.PI * 2) / 6;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * 12, fy + Math.sin(a) * 12, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(fx, fy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };

  drawFlower(252, 608, '#F472B6');
  drawFlower(306, 626, '#FFFFFF');
  drawFlower(646, 616, '#C084FC');
  drawFlower(712, 600, '#FB7185');
  drawFlower(796, 626, '#FFFFFF');
}

function drawWhaleWavesScene(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Sunny coastal sky
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  sky.addColorStop(0, '#38BDF8');
  sky.addColorStop(1, '#E0F2FE');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Sun
  ctx.fillStyle = '#FDE047';
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(816, 128, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Clouds
  drawCloud(ctx, 210, 124, 1.0);
  drawCloud(ctx, 560, 96, 0.85);

  // Seagulls
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const [gx, gy, gs] of [
    [350, 190, 1],
    [408, 162, 0.8],
    [680, 214, 0.9],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(gx - 22 * gs, gy);
    ctx.quadraticCurveTo(gx - 10 * gs, gy - 14 * gs, gx, gy);
    ctx.quadraticCurveTo(gx + 10 * gs, gy - 14 * gs, gx + 22 * gs, gy);
    ctx.stroke();
  }

  // Distant lighthouse island
  ctx.fillStyle = '#FDE68A';
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(160, 412, 118, 42, 0, Math.PI, 0);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(132, 390);
  ctx.lineTo(142, 268);
  ctx.lineTo(176, 268);
  ctx.lineTo(186, 390);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(138, 314, 42, 26);
  ctx.strokeRect(138, 314, 42, 26);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(142, 246, 34, 22);
  ctx.strokeRect(142, 246, 34, 22);
  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.moveTo(134, 246);
  ctx.lineTo(159, 218);
  ctx.lineTo(184, 246);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Back ocean layer
  const drawWaveBand = (yBase: number, amp: number, freq: number, phase: number, fill: string, stroke: string) => {
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 12) {
      const y = yBase + Math.sin(x * freq + phase) * amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  drawWaveBand(412, 16, 0.014, 0, '#7DD3FC', '#0369A1');

  // Playful water spout fountain
  ctx.strokeStyle = '#0284C7';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(492, 286);
  ctx.quadraticCurveTo(490, 178, 424, 176);
  ctx.moveTo(492, 286);
  ctx.quadraticCurveTo(496, 176, 562, 174);
  ctx.stroke();
  for (const [bx, by, br] of [
    [412, 198, 12],
    [442, 152, 9],
    [546, 150, 10],
    [578, 198, 12],
  ] as const) {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Friendly big blue whale
  ctx.save();
  ctx.fillStyle = '#3B82F6';
  ctx.strokeStyle = '#1E3A8A';
  ctx.lineWidth = 5.5;
  // Tail flukes
  ctx.beginPath();
  ctx.moveTo(714, 412);
  ctx.quadraticCurveTo(790, 360, 818, 286);
  ctx.quadraticCurveTo(766, 304, 738, 358);
  ctx.quadraticCurveTo(748, 304, 706, 284);
  ctx.quadraticCurveTo(698, 356, 682, 412);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Body
  ctx.beginPath();
  ctx.moveTo(270, 444);
  ctx.bezierCurveTo(254, 280, 560, 240, 672, 376);
  ctx.quadraticCurveTo(724, 430, 740, 480);
  ctx.lineTo(268, 492);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cream belly stripes
  ctx.fillStyle = '#FEF3C7';
  ctx.beginPath();
  ctx.moveTo(278, 444);
  ctx.quadraticCurveTo(420, 418, 560, 466);
  ctx.lineTo(278, 488);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#1E3A8A';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(298 + i * 44, 442 + i * 3);
    ctx.quadraticCurveTo(340 + i * 44, 460 + i * 3, 392 + i * 40, 476);
    ctx.stroke();
  }

  // Flipper
  ctx.fillStyle = '#2563EB';
  ctx.strokeStyle = '#1E3A8A';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(522, 432, 54, 24, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Happy eye + smile
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(366, 378, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(362, 378, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FDA4AF';
  ctx.beginPath();
  ctx.ellipse(396, 404, 15, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1E3A8A';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(278, 424);
  ctx.quadraticCurveTo(334, 444, 378, 412);
  ctx.stroke();
  ctx.restore();

  // Foreground rolling waves
  drawWaveBand(488, 22, 0.017, 1.4, '#38BDF8', '#075985');
  drawWaveBand(566, 20, 0.015, 2.8, '#0EA5E9', '#0C4A6E');

  // Three cheerful little fish in front wave
  const drawFish = (fx: number, fy: number, color: string, scale: number, dir: number) => {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(dir * scale, scale);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-30, 0);
    ctx.lineTo(-56, -18);
    ctx.lineTo(-56, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(16, -4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawFish(204, 616, '#FB923C', 1.0, 1);
  drawFish(516, 650, '#FACC15', 0.9, -1);
  drawFish(784, 624, '#F472B6', 1.05, -1);
}

function drawFlowerVaseScene(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Soft sunlit wall
  ctx.fillStyle = '#FEF3C7';
  ctx.fillRect(0, 0, w, h);

  // Arched window behind bouquet
  ctx.fillStyle = '#BAE6FD';
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(220, 520);
  ctx.lineTo(220, 260);
  ctx.arc(480, 260, 260, Math.PI, 0);
  ctx.lineTo(740, 520);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(480, 0);
  ctx.lineTo(480, 520);
  ctx.moveTo(220, 330);
  ctx.lineTo(740, 330);
  ctx.stroke();

  // Wooden tabletop
  ctx.fillStyle = '#D97706';
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 5;
  ctx.fillRect(0, 520, w, h - 520);
  ctx.strokeRect(0, 520, w, h - 520);

  // Table cloth strip
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3.5;
  ctx.fillRect(0, 560, w, 12);
  ctx.strokeRect(0, 560, w, 12);

  // Leaves & stems
  const drawLeaf = (x: number, y: number, len: number, wid: number, angle: number, color: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#14532D';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
    ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len * 0.85, 0);
    ctx.stroke();
    ctx.restore();
  };

  // Back foliage
  drawLeaf(470, 380, 210, 54, -2.4, '#22C55E');
  drawLeaf(490, 380, 220, 56, -0.7, '#16A34A');
  drawLeaf(462, 370, 180, 44, -1.9, '#4ADE80');
  drawLeaf(502, 370, 190, 48, -1.1, '#86EFAC');
  drawLeaf(444, 410, 165, 38, -2.85, '#15803D');
  drawLeaf(522, 410, 165, 38, -0.3, '#22C55E');

  // Stems into vase
  ctx.strokeStyle = '#166534';
  ctx.lineWidth = 6;
  for (const [tx, ty] of [
    [480, 168],
    [354, 240],
    [608, 228],
    [396, 152],
    [570, 148],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(480, 400);
    ctx.quadraticCurveTo((480 + tx) / 2, 310, tx, ty);
    ctx.stroke();
  }

  // Hero sunflower center
  const drawSunflower = (cx: number, cy: number, r: number) => {
    ctx.save();
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#854D0E';
    ctx.lineWidth = 3.5;
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI * 2) / 14;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(r * 1.15, 0, r * 0.56, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#92400E';
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Crosshatch seeds
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 2;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(cx + k * 11, cy - r * 0.5);
      ctx.lineTo(cx + k * 11, cy + r * 0.5);
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawTulip = (cx: number, cy: number, angle: number, color: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-36, -12);
    ctx.lineTo(-22, -48);
    ctx.lineTo(-8, -22);
    ctx.lineTo(0, -56);
    ctx.lineTo(8, -22);
    ctx.lineTo(22, -48);
    ctx.lineTo(36, -12);
    ctx.arc(0, -12, 36, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  const drawDaisy = (cx: number, cy: number, r: number, color: string) => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(r * 0.9, 0, r * 0.52, r * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  drawTulip(348, 250, -0.35, '#FB7185');
  drawTulip(612, 240, 0.35, '#C084FC');
  drawDaisy(392, 160, 28, '#FFFFFF');
  drawDaisy(576, 156, 26, '#FFFFFF');
  drawSunflower(480, 224, 52);

  // Artisanal ceramic striped vase
  ctx.save();
  ctx.fillStyle = '#F1F5F9';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 5;
  // Curved handles
  ctx.beginPath();
  ctx.arc(388, 456, 46, Math.PI * 0.45, Math.PI * 1.48);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(572, 456, 46, Math.PI * 1.52, Math.PI * 0.55);
  ctx.stroke();

  // Vase body
  ctx.beginPath();
  ctx.moveTo(418, 372);
  ctx.lineTo(542, 372);
  ctx.bezierCurveTo(612, 448, 600, 568, 536, 616);
  ctx.lineTo(424, 616);
  ctx.bezierCurveTo(360, 568, 348, 448, 418, 372);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Decorative stripes & diamond band
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(390, 448, 180, 28);
  ctx.strokeRect(390, 448, 180, 28);
  ctx.fillStyle = '#F472B6';
  ctx.fillRect(382, 514, 196, 28);
  ctx.strokeRect(382, 514, 196, 28);
  // Vase rim
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, 404, 360, 152, 24, 12);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Scattered petals on table
  ctx.fillStyle = '#FB7185';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 3;
  for (const [px, py, rot] of [
    [298, 618, 0.3],
    [654, 612, -0.4],
    [712, 646, 0.2],
  ] as const) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function renderDemoCanvas(scene: DemoSceneId, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  if (scene === 'whale-waves') {
    drawWhaleWavesScene(ctx, width, height);
  } else if (scene === 'flower-vase') {
    drawFlowerVaseScene(ctx, width, height);
  } else {
    drawGardenHouseScene(ctx, width, height);
  }
  return canvas;
}

function buildDemoAsset(scene: DemoSceneId, label: string): SourceAsset {
  const canvas = renderDemoCanvas(scene, DEMO_WIDTH, DEMO_HEIGHT);
  const ctx = canvas.getContext('2d');
  const imageData = ctx
    ? ctx.getImageData(0, 0, DEMO_WIDTH, DEMO_HEIGHT)
    : new ImageData(DEMO_WIDTH, DEMO_HEIGHT);
  return {
    id: `demo-${scene}`,
    name: label,
    sourceWidth: DEMO_WIDTH,
    sourceHeight: DEMO_HEIGHT,
    processWidth: DEMO_WIDTH,
    processHeight: DEMO_HEIGHT,
    sourceCanvas: canvas,
    imageData,
    isDemo: true,
    demoScene: scene,
  };
}

function buildPrintableSheetCanvas(
  lineArtCanvas: HTMLCanvasElement,
  paperSize: PaperSizeId,
  titleText: string,
  includeColorBy: boolean,
  includeFrame: boolean,
  invert: boolean,
  colorByLabel: string,
  footerHint: string,
): HTMLCanvasElement {
  const includeHeader = Boolean(titleText) || includeColorBy;
  const layout = computePrintableSheetLayout(
    lineArtCanvas.width,
    lineArtCanvas.height,
    paperSize,
    includeHeader,
    includeFrame,
  );
  const canvas = document.createElement('canvas');
  canvas.width = layout.canvasWidth;
  canvas.height = layout.canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Crisp paper background
  ctx.fillStyle = invert ? '#161B22' : '#FFFFFF';
  ctx.fillRect(0, 0, layout.canvasWidth, layout.canvasHeight);

  const strokeColor = invert ? '#E2E8F0' : '#0F172A';
  const mutedColor = invert ? '#94A3B8' : '#475569';

  if (includeFrame) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 6;
    drawRoundedRect(ctx, layout.frameX, layout.frameY, layout.frameW, layout.frameH, 24);
    ctx.stroke();
    ctx.lineWidth = 2;
    drawRoundedRect(
      ctx,
      layout.frameX + 16,
      layout.frameY + 16,
      layout.frameW - 32,
      layout.frameH - 32,
      16,
    );
    ctx.stroke();
  }

  if (includeHeader) {
    ctx.fillStyle = strokeColor;
    ctx.textBaseline = 'top';
    const textX = layout.frameX + (includeFrame ? 52 : 16);
    if (titleText) {
      ctx.font = '700 48px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(titleText, textX, layout.headerY + 8, layout.frameW - 104);
    }
    if (includeColorBy) {
      const lineY = layout.headerY + (titleText ? 92 : 48);
      ctx.font = '600 28px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillStyle = mutedColor;
      ctx.textAlign = 'left';
      ctx.fillText(colorByLabel, textX, lineY);
      const metrics = ctx.measureText(colorByLabel);
      const ruleStart = textX + metrics.width + 18;
      const ruleEnd = Math.min(layout.frameX + layout.frameW - 52, ruleStart + 460);
      if (ruleEnd > ruleStart) {
        ctx.strokeStyle = mutedColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ruleStart, lineY + 30);
        ctx.lineTo(ruleEnd, lineY + 30);
        ctx.stroke();
      }
    }
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(lineArtCanvas, layout.drawX, layout.drawY, layout.drawW, layout.drawH);

  if (includeFrame) {
    ctx.fillStyle = mutedColor;
    ctx.font = '500 20px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(footerHint, layout.canvasWidth / 2, layout.footerY);
  }

  return canvas;
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).rtl ? 'rtl' : 'ltr';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const lineArtCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDraggingCurtainRef = useRef(false);

  const [asset, setAsset] = useState<SourceAsset | null>(null);
  const [thumbUrls, setThumbUrls] = useState<Partial<Record<DemoSceneId, string>>>({});
  const [settings, setSettings] = useState<LineArtSettings>(DEFAULT_SETTINGS);
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [splitPct, setSplitPct] = useState(50);
  const [paperSize, setPaperSize] = useState<PaperSizeId>('letter');
  const [sheetTitle, setSheetTitle] = useState('');
  const [includeColorBy, setIncludeColorBy] = useState(true);
  const [includeFrame, setIncludeFrame] = useState(true);
  const [stats, setStats] = useState<ColoringStats | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [notice, setNotice] = useState<StatusNotice>({ kind: 'idle', message: '' });
  const [printDataUrl, setPrintDataUrl] = useState('');

  const sceneLabels = useMemo<Record<DemoSceneId, string>>(
    () => ({
      'garden-house': ui.sceneGardenHouse,
      'whale-waves': ui.sceneWhaleWaves,
      'flower-vase': ui.sceneFlowerVase,
    }),
    [ui.sceneFlowerVase, ui.sceneGardenHouse, ui.sceneWhaleWaves],
  );

  const algoMeta = useMemo<Record<LineArtAlgorithm, { label: string; desc: string }>>(
    () => ({
      xdog: { label: ui.algoXdog, desc: ui.algoXdogDesc },
      'bold-kids': { label: ui.algoBoldKids, desc: ui.algoBoldKidsDesc },
      pencil: { label: ui.algoPencil, desc: ui.algoPencilDesc },
      stencil: { label: ui.algoStencil, desc: ui.algoStencilDesc },
    }),
    [
      ui.algoBoldKids,
      ui.algoBoldKidsDesc,
      ui.algoPencil,
      ui.algoPencilDesc,
      ui.algoStencil,
      ui.algoStencilDesc,
      ui.algoXdog,
      ui.algoXdogDesc,
    ],
  );

  const inkLabels = useMemo<Record<InkColorId, string>>(
    () => ({
      black: ui.inkBlack,
      charcoal: ui.inkCharcoal,
      blueprint: ui.inkBlueprint,
    }),
    [ui.inkBlack, ui.inkBlueprint, ui.inkCharcoal],
  );

  const speckleLabels = useMemo<readonly string[]>(
    () => [ui.speckleOff, ui.speckleLow, ui.speckleMedium, ui.speckleHigh],
    [ui.speckleHigh, ui.speckleLow, ui.speckleMedium, ui.speckleOff],
  );

  // Initialize built-in demo thumbnails and default Sunny Garden House on client
  useEffect(() => {
    const thumbs: Partial<Record<DemoSceneId, string>> = {};
    for (const scene of DEMO_SCENES) {
      const mini = renderDemoCanvas(scene, 192, 144);
      thumbs[scene] = mini.toDataURL('image/jpeg', 0.82);
    }
    setThumbUrls(thumbs);
    const initial = buildDemoAsset('garden-house', ui.sceneGardenHouse);
    setAsset(initial);
    setSheetTitle(ui.sceneGardenHouse);
  }, [ui.sceneGardenHouse]);

  const drawStage = useCallback(
    (source: SourceAsset, lineCanvas: HTMLCanvasElement, mode: ViewMode, pct: number) => {
      const stage = stageCanvasRef.current;
      if (!stage) return;
      if (stage.width !== source.processWidth || stage.height !== source.processHeight) {
        stage.width = source.processWidth;
        stage.height = source.processHeight;
      }
      const ctx = stage.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, stage.width, stage.height);

      if (mode === 'original') {
        ctx.drawImage(source.sourceCanvas, 0, 0, stage.width, stage.height);
        return;
      }
      if (mode === 'line-art') {
        ctx.drawImage(lineCanvas, 0, 0, stage.width, stage.height);
        return;
      }

      // Split curtain: left = Original, right = Line art
      const cutX = Math.round((clamp(pct, 0, 100) / 100) * stage.width);
      ctx.drawImage(lineCanvas, 0, 0, stage.width, stage.height);
      if (cutX > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, cutX, stage.height);
        ctx.clip();
        ctx.drawImage(source.sourceCanvas, 0, 0, stage.width, stage.height);
        ctx.restore();
      }
    },
    [],
  );

  // Re-run pure-TS line-art filter when image or settings change
  useEffect(() => {
    if (!asset) return;
    let cancelled = false;
    const rafId = requestAnimationFrame(() => {
      if (cancelled) return;
      const result = renderLineArt(
        asset.imageData.data,
        asset.processWidth,
        asset.processHeight,
        settings,
      );
      let off = lineArtCanvasRef.current;
      if (!off) {
        off = document.createElement('canvas');
        lineArtCanvasRef.current = off;
      }
      if (off.width !== asset.processWidth || off.height !== asset.processHeight) {
        off.width = asset.processWidth;
        off.height = asset.processHeight;
      }
      const ctx = off.getContext('2d');
      if (ctx) {
        const outImg = new ImageData(
          new Uint8ClampedArray(result.rgba),
          asset.processWidth,
          asset.processHeight,
        );
        ctx.putImageData(outImg, 0, 0);
      }
      setStats(result.stats);
      drawStage(asset, off, viewMode, splitPct);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [asset, drawStage, settings, splitPct, viewMode]);

  const selectDemoScene = useCallback(
    (scene: DemoSceneId) => {
      const label = sceneLabels[scene];
      const next = buildDemoAsset(scene, label);
      setAsset(next);
      setSheetTitle(label);
      setNotice({ kind: 'idle', message: '' });
    },
    [sceneLabels],
  );

  const loadImageFile = useCallback(
    (file: File) => {
      const check = validateImageFileMeta(file.type, file.name, file.size);
      if (!check.ok) {
        const msg =
          check.code === 'size'
            ? ui.errorSize
            : check.code === 'empty'
              ? ui.errorEmpty
              : ui.errorType;
        setNotice({ kind: 'error', message: msg });
        return;
      }
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const proc = computeProcessSize(img.naturalWidth, img.naturalHeight);
          const canvas = document.createElement('canvas');
          canvas.width = proc.width;
          canvas.height = proc.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('canvas');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, proc.width, proc.height);
          ctx.drawImage(img, 0, 0, proc.width, proc.height);
          const imageData = ctx.getImageData(0, 0, proc.width, proc.height);
          const cleanName = sanitizeTitle(file.name.replace(/\.[a-z0-9]{1,8}$/i, ''));
          setAsset({
            id: `upload-${Date.now()}`,
            name: file.name,
            sourceWidth: img.naturalWidth,
            sourceHeight: img.naturalHeight,
            processWidth: proc.width,
            processHeight: proc.height,
            sourceCanvas: canvas,
            imageData,
            isDemo: false,
          });
          setSheetTitle(cleanName);
          setNotice({ kind: 'idle', message: '' });
        } catch {
          setNotice({ kind: 'error', message: ui.errorDecode });
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        setNotice({ kind: 'error', message: ui.errorDecode });
      };
      img.src = objectUrl;
    },
    [ui.errorDecode, ui.errorEmpty, ui.errorSize, ui.errorType],
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) loadImageFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) loadImageFile(file);
  };

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const wrap = stageWrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
    setSplitPct(Math.round(ratio * 100));
  }, []);

  const handleStagePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (viewMode !== 'split') return;
    isDraggingCurtainRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSplitFromClientX(e.clientX);
  };

  const handleStagePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!isDraggingCurtainRef.current || viewMode !== 'split') return;
    updateSplitFromClientX(e.clientX);
  };

  const handleStagePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!isDraggingCurtainRef.current) return;
    isDraggingCurtainRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const downloadCanvasAsPng = useCallback(
    (canvas: HTMLCanvasElement, filename: string) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            setNotice({ kind: 'error', message: ui.errorExport });
            return;
          }
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 30000);
          setNotice({ kind: 'ok', message: `${ui.exportDonePrefix} ${filename}` });
        },
        'image/png',
      );
    },
    [ui.errorExport, ui.exportDonePrefix],
  );

  const handleExportPng = () => {
    if (!asset || !lineArtCanvasRef.current) return;
    const suffix = `${settings.algorithm}${settings.transparentBg ? '-transparent' : ''}`;
    downloadCanvasAsPng(lineArtCanvasRef.current, buildExportFilename(asset.name, suffix));
  };

  const handleExportSheet = () => {
    if (!asset || !lineArtCanvasRef.current) return;
    const sheetCanvas = buildPrintableSheetCanvas(
      lineArtCanvasRef.current,
      paperSize,
      sanitizeTitle(sheetTitle),
      includeColorBy,
      includeFrame,
      settings.invert,
      ui.colorByTemplate,
      ui.printFooterHint,
    );
    const filename = buildExportFilename(asset.name, `${paperSize}-200dpi`);
    downloadCanvasAsPng(sheetCanvas, filename);
  };

  const handlePrint = () => {
    if (!asset || !lineArtCanvasRef.current) return;
    try {
      const sheetCanvas = buildPrintableSheetCanvas(
        lineArtCanvasRef.current,
        paperSize,
        sanitizeTitle(sheetTitle),
        includeColorBy,
        includeFrame,
        settings.invert,
        ui.colorByTemplate,
        ui.printFooterHint,
      );
      const dataUrl = sheetCanvas.toDataURL('image/png');
      setPrintDataUrl(dataUrl);
      setTimeout(() => {
        try {
          window.print();
        } catch {
          setNotice({ kind: 'error', message: ui.errorPrint });
        }
      }, 120);
    } catch {
      setNotice({ kind: 'error', message: ui.errorPrint });
    }
  };

  const handleReset = () => {
    setSettings(DEFAULT_SETTINGS);
    setViewMode('split');
    setSplitPct(50);
    setPaperSize('letter');
    setIncludeColorBy(true);
    setIncludeFrame(true);
    setNotice({ kind: 'idle', message: '' });
  };

  const sheetLayout = useMemo(() => {
    const w = asset?.processWidth ?? DEMO_WIDTH;
    const h = asset?.processHeight ?? DEMO_HEIGHT;
    const includeHeader = Boolean(sanitizeTitle(sheetTitle)) || includeColorBy;
    return computePrintableSheetLayout(w, h, paperSize, includeHeader, includeFrame);
  }, [asset, includeColorBy, includeFrame, paperSize, sheetTitle]);

  const tonerLabel = stats
    ? stats.tonerRating === 'minimal'
      ? ui.tonerMinimal
      : stats.tonerRating === 'balanced'
        ? ui.tonerBalanced
        : ui.tonerHeavy
    : '—';

  const tonerColor = stats
    ? stats.tonerRating === 'minimal'
      ? '#16a34a'
      : stats.tonerRating === 'balanced'
        ? '#d97706'
        : '#dc2626'
    : '#64748b';

  const meterRatio = stats ? clamp(stats.inkCoverage / 0.5, 0, 1) : 0;
  const tabStyle: CSSProperties = { fontVariantNumeric: 'tabular-nums' };
  const acceptAttr = [...ACCEPTED_IMAGE_MIMES, ...ACCEPTED_IMAGE_EXTENSIONS].join(',');

  return (
    <div className="cp-root stack" dir={dir}>
      <style>{SCOPED_CSS}</style>

      {/* Built-in Demo Gallery */}
      <section className="panel stack" aria-label={ui.demoHeading}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconSparkles size={18} aria-hidden />
            {ui.demoHeading}
          </strong>
          <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <IconInfoCircle size={15} aria-hidden />
            {ui.privacyNote}
          </span>
        </div>

        <div className="cp-gallery">
          {DEMO_SCENES.map((scene) => {
            const active = Boolean(asset?.isDemo && asset.demoScene === scene);
            return (
              <button
                key={scene}
                type="button"
                className="cp-scene-btn"
                aria-pressed={active}
                onClick={() => selectDemoScene(scene)}
              >
                {thumbUrls[scene] ? (
                  <img className="cp-thumb" src={thumbUrls[scene]} alt="" aria-hidden />
                ) : (
                  <IconPhoto size={22} aria-hidden />
                )}
                <span>{sceneLabels[scene]}</span>
              </button>
            );
          })}
        </div>

        {/* Drag-and-drop Upload Bar */}
        <div
          className={`cp-dropzone${isDragOver ? ' is-drag' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <IconPhotoUp size={20} aria-hidden />
            <div>
              <strong>{ui.uploadHeading}</strong>
              <div className="meta">{ui.dropPrompt} · {ui.acceptedHint}</div>
            </div>
          </div>
          <div className="actions">
            <input
              ref={fileInputRef}
              type="file"
              accept={acceptAttr}
              hidden
              onChange={handleFileChange}
            />
            <button
              type="button"
              className="btn primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={17} aria-hidden />
              {ui.chooseFileButton}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={17} aria-hidden />
              {ui.resetButton}
            </button>
          </div>
        </div>

        {notice.kind === 'error' && (
          <div className="cp-alert" role="alert">
            <IconAlertTriangle size={17} aria-hidden />
            <span>{notice.message}</span>
          </div>
        )}
        {notice.kind === 'ok' && (
          <div className="cp-ok" role="status" aria-live="polite">
            <IconCheck size={17} aria-hidden />
            <span>{notice.message}</span>
          </div>
        )}
      </section>

      {/* Main Split Workspace */}
      <div className="split">
        {/* Left: Interactive Stage + Stats + Export */}
        <div className="stack">
          <section className="panel stack" aria-label={ui.stageHeading}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong>{ui.stageHeading}</strong>
              <div className="cp-seg-row" role="group" aria-label={ui.viewModeLabel}>
                {([
                  ['split', ui.viewSplit],
                  ['line-art', ui.viewLineArt],
                  ['original', ui.viewOriginal],
                ] as const).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    className="cp-seg-btn"
                    aria-pressed={viewMode === mode}
                    onClick={() => setViewMode(mode)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div
              ref={stageWrapRef}
              className={`cp-stage-wrap${settings.transparentBg && !settings.invert ? ' is-checker' : ''}${settings.invert ? ' is-invert' : ''}`}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerUp}
            >
              <canvas
                ref={stageCanvasRef}
                className="cp-stage-canvas"
                aria-label={ui.canvasAria}
                width={asset?.processWidth ?? DEMO_WIDTH}
                height={asset?.processHeight ?? DEMO_HEIGHT}
              />
              {viewMode === 'split' && (
                <>
                  <span className="cp-badge cp-badge-left">{ui.badgeOriginal}</span>
                  <span className="cp-badge cp-badge-right">{ui.badgeLineArt}</span>
                  <div className="cp-curtain-line" style={{ left: `${splitPct}%` }}>
                    <div className="cp-curtain-knob" aria-hidden>
                      <IconArrowsLeftRight size={17} />
                    </div>
                  </div>
                </>
              )}
              {viewMode === 'original' && (
                <span className="cp-badge cp-badge-left">{ui.badgeOriginal}</span>
              )}
              {viewMode === 'line-art' && (
                <span className="cp-badge cp-badge-right">{ui.badgeLineArt}</span>
              )}
            </div>

            {viewMode === 'split' && (
              <Range
                label={ui.splitSliderAria}
                value={splitPct}
                min={0}
                max={100}
                unit="%"
                onChange={setSplitPct}
              />
            )}

            {/* Live Ink Coverage & Toner Telemetry */}
            <div className="pair">
              <div className="stat">
                <span>{ui.statInkCoverage}</span>
                <strong style={tabStyle}>
                  {stats ? formatPercent(lang, stats.inkCoverage) : '—'}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statPaperWhite}</span>
                <strong style={tabStyle}>
                  {stats ? formatPercent(lang, stats.paperWhiteFraction) : '—'}
                </strong>
              </div>
            </div>
            <div className="pair">
              <div className="stat">
                <span>{ui.statSpecklesRemoved}</span>
                <strong style={tabStyle}>{stats ? stats.removedSpeckles : '—'}</strong>
              </div>
              <div className="stat">
                <span>{ui.statTonerUsage}</span>
                <strong style={{ color: tonerColor }}>{tonerLabel}</strong>
              </div>
            </div>

            {/* Inline SVG Toner Density Meter */}
            <div className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.tonerMeterLabel}</span>
              <svg
                viewBox="0 0 400 28"
                width="100%"
                height="28"
                role="img"
                aria-label={ui.tonerMeterLabel}
              >
                <rect x="0" y="6" width="400" height="12" rx="6" fill="#e2e8f0" />
                <rect x="0" y="6" width="112" height="12" rx="6" fill="rgba(22,163,74,0.22)" />
                <rect
                  x="0"
                  y="6"
                  width={Math.round(meterRatio * 400)}
                  height="12"
                  rx="6"
                  fill={tonerColor}
                />
                <line x1="112" y1="3" x2="112" y2="21" stroke="#0f172a" strokeWidth="1.5" strokeDasharray="3 2" />
                <text x="0" y="27" fontSize="10" fill="#64748b" style={tabStyle}>
                  {ui.tonerMeterLow}
                </text>
                <text x="400" y="27" fontSize="10" textAnchor="end" fill="#64748b" style={tabStyle}>
                  {ui.tonerMeterHigh}
                </text>
              </svg>
            </div>

            {/* Export Action Bar */}
            <div className="actions">
              <button type="button" className="btn" onClick={handleExportPng} disabled={!stats}>
                <IconDownload size={17} aria-hidden />
                {ui.exportPngButton}
              </button>
              <button type="button" className="btn primary" onClick={handleExportSheet} disabled={!stats}>
                <IconDownload size={17} aria-hidden />
                {ui.exportSheetButton}
              </button>
              <button type="button" className="btn" onClick={handlePrint} disabled={!stats}>
                <IconPrinter size={17} aria-hidden />
                {ui.printButton}
              </button>
            </div>
          </section>

          {/* Breakdown Metrics Table */}
          <section className="panel stack" aria-label={ui.metricsHeading}>
            <strong>{ui.metricsHeading}</strong>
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
                    <td>{ui.rowSourceDims}</td>
                    <td style={tabStyle}>
                      {asset ? `${asset.sourceWidth} × ${asset.sourceHeight} px` : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowOutputDims}</td>
                    <td style={tabStyle}>
                      {asset ? `${asset.processWidth} × ${asset.processHeight} px` : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowAlgorithm}</td>
                    <td>{algoMeta[settings.algorithm].label}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowInkColor}</td>
                    <td>{inkLabels[settings.inkColor]}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowInkPixels}</td>
                    <td style={tabStyle}>
                      {stats ? `${stats.inkPixels.toLocaleString(lang)} / ${stats.totalPixels.toLocaleString(lang)}` : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowRemovedDots}</td>
                    <td style={tabStyle}>{stats ? stats.removedSpeckles : '—'}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowSheetDims}</td>
                    <td style={tabStyle}>
                      {`${sheetLayout.canvasWidth} × ${sheetLayout.canvasHeight} px (${PAPER_SPECS[paperSize].dpi} DPI)`}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowDrawArea}</td>
                    <td style={tabStyle}>{`${sheetLayout.drawW} × ${sheetLayout.drawH} px`}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Right: Controls Panel */}
        <aside className="panel stack">
          {/* 4 Algorithms */}
          <section className="stack" style={{ gap: '0.5rem' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAdjustments size={18} aria-hidden />
              {ui.algorithmHeading}
            </strong>
            <div className="cp-algo-grid" role="group" aria-label={ui.algorithmHeading}>
              {ALGORITHMS.map((algo) => (
                <button
                  key={algo}
                  type="button"
                  className="cp-algo-card"
                  aria-pressed={settings.algorithm === algo}
                  onClick={() => setSettings((s) => ({ ...s, algorithm: algo }))}
                >
                  <span className="cp-algo-title">{algoMeta[algo].label}</span>
                  <span className="cp-algo-desc">{algoMeta[algo].desc}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Sliders */}
          <section className="stack" style={{ gap: '0.55rem' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconEraser size={18} aria-hidden />
              {ui.controlsHeading}
            </strong>
            <Range
              label={ui.thicknessLabel}
              value={settings.thickness}
              min={MIN_THICKNESS}
              max={MAX_THICKNESS}
              unit={ui.thicknessUnit}
              onChange={(thickness) => setSettings((s) => ({ ...s, thickness }))}
            />
            <Range
              label={ui.detailLabel}
              value={settings.detail}
              min={MIN_DETAIL}
              max={MAX_DETAIL}
              onChange={(detail) => setSettings((s) => ({ ...s, detail }))}
            />
            <Range
              label={ui.smoothingLabel}
              value={settings.smoothing}
              min={MIN_SMOOTHING}
              max={MAX_SMOOTHING}
              onChange={(smoothing) => setSettings((s) => ({ ...s, smoothing }))}
            />
            <Range
              label={ui.thresholdLabel}
              value={settings.threshold}
              min={MIN_THRESHOLD}
              max={MAX_THRESHOLD}
              onChange={(threshold) => setSettings((s) => ({ ...s, threshold }))}
            />
            <div className="stack" style={{ gap: '0.2rem' }}>
              <Range
                label={ui.speckleLabel}
                value={settings.speckleCleanup}
                min={MIN_SPECKLE}
                max={MAX_SPECKLE}
                onChange={(speckleCleanup) => setSettings((s) => ({ ...s, speckleCleanup }))}
              />
              <span className="meta">{speckleLabels[settings.speckleCleanup]}</span>
            </div>
          </section>

          {/* Ink Color & Look */}
          <section className="stack" style={{ gap: '0.55rem' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconPalette size={18} aria-hidden />
              {ui.styleHeading}
            </strong>
            <div className="cp-swatch-row" role="group" aria-label={ui.inkColorLabel}>
              {INK_COLOR_IDS.map((colorId) => (
                <button
                  key={colorId}
                  type="button"
                  className="cp-swatch-btn"
                  aria-pressed={settings.inkColor === colorId}
                  onClick={() => setSettings((s) => ({ ...s, inkColor: colorId }))}
                >
                  <span
                    className="cp-swatch-dot"
                    style={{ backgroundColor: INK_COLORS[colorId].hex }}
                    aria-hidden
                  />
                  {inkLabels[colorId]}
                </button>
              ))}
            </div>
            <label className="cp-check-row">
              <input
                type="checkbox"
                checked={settings.softShadeHint}
                onChange={(e) => setSettings((s) => ({ ...s, softShadeHint: e.target.checked }))}
              />
              <span>{ui.softShadeLabel}</span>
            </label>
            <label className="cp-check-row">
              <input
                type="checkbox"
                checked={settings.invert}
                onChange={(e) => setSettings((s) => ({ ...s, invert: e.target.checked }))}
              />
              <span>{ui.invertLabel}</span>
            </label>
            <label className="cp-check-row">
              <input
                type="checkbox"
                checked={settings.transparentBg}
                onChange={(e) => setSettings((s) => ({ ...s, transparentBg: e.target.checked }))}
              />
              <span>{ui.transparentBgLabel}</span>
            </label>
          </section>

          {/* Printable Sheet Setup */}
          <section className="stack" style={{ gap: '0.55rem' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconTypography size={18} aria-hidden />
              {ui.printHeading}
            </strong>
            <div className="cp-seg-row" role="group" aria-label={ui.paperSizeLabel}>
              <button
                type="button"
                className="cp-seg-btn"
                aria-pressed={paperSize === 'letter'}
                onClick={() => setPaperSize('letter')}
              >
                {ui.paperLetter}
              </button>
              <button
                type="button"
                className="cp-seg-btn"
                aria-pressed={paperSize === 'a4'}
                onClick={() => setPaperSize('a4')}
              >
                {ui.paperA4}
              </button>
            </div>
            <label className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.sheetTitleLabel}</span>
              <input
                type="text"
                className="cp-text-input"
                maxLength={MAX_TITLE_LENGTH}
                placeholder={ui.sheetTitlePlaceholder}
                value={sheetTitle}
                onChange={(e) => setSheetTitle(e.target.value)}
              />
            </label>
            <label className="cp-check-row">
              <input
                type="checkbox"
                checked={includeColorBy}
                onChange={(e) => setIncludeColorBy(e.target.checked)}
              />
              <span>{ui.includeColorByLabel}</span>
            </label>
            <label className="cp-check-row">
              <input
                type="checkbox"
                checked={includeFrame}
                onChange={(e) => setIncludeFrame(e.target.checked)}
              />
              <span>{ui.includeFrameLabel}</span>
            </label>
            <div className="meta">
              {`${common.download}: ${sheetLayout.canvasWidth} × ${sheetLayout.canvasHeight} px`}
            </div>
          </section>
        </aside>
      </div>

      {/* Dedicated clean @media print target */}
      {printDataUrl && (
        <div className="cp-print-only" aria-hidden="true">
          <img src={printDataUrl} alt="" />
        </div>
      )}
    </div>
  );
}
