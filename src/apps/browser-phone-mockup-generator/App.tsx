import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCopy,
  IconDeviceDesktop,
  IconDeviceMobile,
  IconDownload,
  IconInfoCircle,
  IconPalette,
  IconPhoto,
  IconPhotoUp,
  IconRestore,
  IconSparkles,
  IconTypography,
  IconUpload,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  ACCEPTED_IMAGE_EXTENSIONS,
  ACCEPTED_IMAGE_MIMES,
  ASPECT_PRESETS,
  buildExportFilename,
  computeMockupLayout,
  DEFAULT_SETTINGS,
  DEFAULT_SOLID_HEX,
  DEMO_FILENAME,
  DEMO_HEIGHT,
  DEMO_PHONE_HEIGHT,
  DEMO_PHONE_WIDTH,
  DEMO_WIDTH,
  EXPORT_FORMATS,
  EXPORT_SCALES,
  FRAME_PRESETS,
  getGradientPreset,
  GRADIENT_PRESETS,
  isBrowserFrame,
  isValidHexColor,
  MAX_BADGE_LENGTH,
  MAX_HEADLINE_LENGTH,
  MAX_OFFSET_PCT,
  MAX_PADDING_PCT,
  MAX_QUALITY_PCT,
  MAX_RADIUS_PX,
  MAX_SCALE_PCT,
  MAX_SHADOW_PCT,
  MAX_TILT_DEG,
  MAX_URL_LENGTH,
  MIN_OFFSET_PCT,
  MIN_PADDING_PCT,
  MIN_QUALITY_PCT,
  MIN_RADIUS_PX,
  MIN_SCALE_PCT,
  MIN_SHADOW_PCT,
  MIN_TILT_DEG,
  normalizeHexColor,
  resolveCaptionTone,
  sanitizeCaptionText,
  sanitizeUrlDisplay,
  validateImageFileMeta,
  type AspectRatioId,
  type BackdropMode,
  type ExportFormat,
  type ExportScale,
  type FrameId,
  type GradientPresetId,
  type MockupLayout,
  type MockupSettings,
} from './mockup';

type LoadedShot = {
  source: HTMLImageElement | HTMLCanvasElement;
  width: number;
  height: number;
  fileName: string;
  objectUrl: string;
  isDemo: boolean;
};

const MAX_PREVIEW_EDGE = 1400;

function traceRoundedRect(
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

function traceTopRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function createDesktopDemoCanvas(): HTMLCanvasElement {
  const w = DEMO_WIDTH;
  const h = DEMO_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const fontSans = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  // App surface background
  ctx.fillStyle = '#F5F7FB';
  ctx.fillRect(0, 0, w, h);

  // Left sidebar
  const sideW = 246;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, sideW, h);
  ctx.fillStyle = '#E6EAF2';
  ctx.fillRect(sideW - 1, 0, 1, h);

  // Brand mark in sidebar
  const brandGrad = ctx.createLinearGradient(28, 30, 62, 64);
  brandGrad.addColorStop(0, '#4F46E5');
  brandGrad.addColorStop(1, '#06B6D4');
  traceRoundedRect(ctx, 28, 30, 34, 34, 10);
  ctx.fillStyle = brandGrad;
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(45, 47, 6.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 18px ${fontSans}`;
  ctx.fillText('Northstar', 74, 53);

  // Sidebar navigation items (abstract bars + minimal crisp pills)
  const navY0 = 104;
  for (let i = 0; i < 6; i++) {
    const ny = navY0 + i * 50;
    if (i === 0) {
      traceRoundedRect(ctx, 18, ny, sideW - 36, 40, 10);
      ctx.fillStyle = '#EEF2FF';
      ctx.fill();
      ctx.fillStyle = '#4F46E5';
      traceRoundedRect(ctx, 32, ny + 13, 14, 14, 4);
      ctx.fill();
      traceRoundedRect(ctx, 58, ny + 15, 92, 10, 5);
      ctx.fillStyle = '#312E81';
      ctx.fill();
    } else {
      ctx.fillStyle = '#CBD5E1';
      traceRoundedRect(ctx, 32, ny + 13, 14, 14, 4);
      ctx.fill();
      const widths = [108, 86, 122, 94, 78];
      traceRoundedRect(ctx, 58, ny + 15, widths[i - 1], 10, 5);
      ctx.fillStyle = '#94A3B8';
      ctx.fill();
    }
  }

  // Sidebar bottom plan card
  traceRoundedRect(ctx, 20, h - 128, sideW - 40, 104, 14);
  const planGrad = ctx.createLinearGradient(20, h - 128, sideW - 20, h - 24);
  planGrad.addColorStop(0, '#0F172A');
  planGrad.addColorStop(1, '#1E293B');
  ctx.fillStyle = planGrad;
  ctx.fill();
  ctx.fillStyle = '#E2E8F0';
  ctx.font = `600 13px ${fontSans}`;
  ctx.fillText('MRR Goal', 38, h - 94);
  ctx.fillStyle = '#38BDF8';
  ctx.font = `700 18px ${fontSans}`;
  ctx.fillText('84%', 164, h - 92);
  traceRoundedRect(ctx, 38, h - 72, sideW - 76, 8, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();
  traceRoundedRect(ctx, 38, h - 72, Math.round((sideW - 76) * 0.84), 8, 4);
  const progGrad = ctx.createLinearGradient(38, 0, sideW - 38, 0);
  progGrad.addColorStop(0, '#6366F1');
  progGrad.addColorStop(1, '#22D3EE');
  ctx.fillStyle = progGrad;
  ctx.fill();
  ctx.fillStyle = '#94A3B8';
  ctx.font = `500 12px ${fontSans}`;
  ctx.fillText('$128.4K / $152K', 38, h - 42);

  // Main workspace header
  const mainX = sideW + 42;
  const mainW = w - sideW - 84;
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 28px ${fontSans}`;
  ctx.fillText('Revenue Overview', mainX, 62);
  ctx.fillStyle = '#64748B';
  ctx.font = `500 14px ${fontSans}`;
  ctx.fillText('Q4 2026  ·  USD', mainX, 86);

  // Top-right filter pill + CTA
  traceRoundedRect(ctx, w - 266, 36, 108, 38, 10);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#334155';
  ctx.font = `600 13px ${fontSans}`;
  ctx.fillText('Last 90d', w - 242, 60);

  traceRoundedRect(ctx, w - 146, 36, 104, 38, 10);
  ctx.fillStyle = '#4F46E5';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 13px ${fontSans}`;
  ctx.fillText('Export', w - 114, 60);

  // 3 KPI Cards
  const kpiGap = 22;
  const kpiW = (mainW - kpiGap * 2) / 3;
  const kpiY = 118;
  const kpiH = 128;
  const kpis = [
    { label: 'MRR', value: '$128,420', delta: '+18.4%', tone: '#059669', bg: '#ECFDF5', spark: [38, 44, 42, 56, 62, 74, 88] },
    { label: 'Active Users', value: '42,890', delta: '+12.1%', tone: '#0284C7', bg: '#F0F9FF', spark: [48, 52, 50, 58, 65, 63, 79] },
    { label: 'Uptime SLA', value: '99.98%', delta: '+0.04%', tone: '#7C3AED', bg: '#F5F3FF', spark: [82, 84, 85, 84, 87, 86, 91] },
  ];

  kpis.forEach((k, idx) => {
    const x = mainX + idx * (kpiW + kpiGap);
    traceRoundedRect(ctx, x, kpiY, kpiW, kpiH, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E6EAF2';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = `600 14px ${fontSans}`;
    ctx.fillText(k.label, x + 24, kpiY + 34);

    // Delta pill
    traceRoundedRect(ctx, x + kpiW - 86, kpiY + 18, 64, 24, 12);
    ctx.fillStyle = k.bg;
    ctx.fill();
    ctx.fillStyle = k.tone;
    ctx.font = `700 12px ${fontSans}`;
    ctx.fillText(k.delta, x + kpiW - 76, kpiY + 34);

    // Main figure
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 32px ${fontSans}`;
    ctx.fillText(k.value, x + 24, kpiY + 86);

    // Mini sparkline
    const spX0 = x + kpiW - 108;
    const spY0 = kpiY + 94;
    const spW = 84;
    const spH = 30;
    ctx.beginPath();
    k.spark.forEach((val, sIdx) => {
      const sx = spX0 + (sIdx / (k.spark.length - 1)) * spW;
      const sy = spY0 - ((val - 30) / 70) * spH;
      if (sIdx === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.strokeStyle = k.tone;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  });

  // Main Area Chart Card + Right Channels Card
  const midY = 270;
  const midH = 356;
  const chartW = Math.round(mainW * 0.68);
  const chanW = mainW - chartW - 22;

  traceRoundedRect(ctx, mainX, midY, chartW, midH, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E6EAF2';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 17px ${fontSans}`;
  ctx.fillText('Net Recurring Revenue', mainX + 26, midY + 38);
  ctx.fillStyle = '#64748B';
  ctx.font = `500 13px ${fontSans}`;
  ctx.fillText('Jan – Dec', mainX + 26, midY + 59);

  // Legend dots
  ctx.fillStyle = '#4F46E5';
  ctx.beginPath();
  ctx.arc(mainX + chartW - 134, midY + 34, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#334155';
  ctx.font = `600 12px ${fontSans}`;
  ctx.fillText('2026', mainX + chartW - 122, midY + 38);

  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.arc(mainX + chartW - 72, midY + 34, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#64748B';
  ctx.fillText('2025', mainX + chartW - 60, midY + 38);

  const plotX = mainX + 34;
  const plotY = midY + 86;
  const plotW = chartW - 68;
  const plotH = midH - 134;

  // Gridlines
  for (let i = 0; i <= 4; i++) {
    const gy = plotY + (plotH * i) / 4;
    ctx.strokeStyle = '#F1F5F9';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
    ctx.stroke();
  }

  // Secondary 2025 dashed line
  const prevPts = [0.22, 0.28, 0.26, 0.34, 0.38, 0.42, 0.45, 0.48, 0.52, 0.56, 0.61, 0.64];
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  prevPts.forEach((v, i) => {
    const px = plotX + (i / (prevPts.length - 1)) * plotW;
    const py = plotY + plotH * (1 - v);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Primary 2026 smooth bezier curve
  const curPts = [0.3, 0.36, 0.33, 0.46, 0.54, 0.51, 0.66, 0.72, 0.69, 0.81, 0.88, 0.94];
  const coords = curPts.map((v, i) => ({
    x: plotX + (i / (curPts.length - 1)) * plotW,
    y: plotY + plotH * (1 - v),
  }));

  ctx.beginPath();
  ctx.moveTo(coords[0].x, coords[0].y);
  for (let i = 0; i < coords.length - 1; i++) {
    const xc = (coords[i].x + coords[i + 1].x) / 2;
    ctx.bezierCurveTo(xc, coords[i].y, xc, coords[i + 1].y, coords[i + 1].x, coords[i + 1].y);
  }
  ctx.lineTo(coords[coords.length - 1].x, plotY + plotH);
  ctx.lineTo(coords[0].x, plotY + plotH);
  ctx.closePath();
  const areaGrad = ctx.createLinearGradient(0, plotY, 0, plotY + plotH);
  areaGrad.addColorStop(0, 'rgba(79, 70, 229, 0.24)');
  areaGrad.addColorStop(1, 'rgba(6, 182, 212, 0.01)');
  ctx.fillStyle = areaGrad;
  ctx.fill();

  const strokeGrad = ctx.createLinearGradient(plotX, 0, plotX + plotW, 0);
  strokeGrad.addColorStop(0, '#4F46E5');
  strokeGrad.addColorStop(0.55, '#6366F1');
  strokeGrad.addColorStop(1, '#06B6D4');
  ctx.beginPath();
  ctx.moveTo(coords[0].x, coords[0].y);
  for (let i = 0; i < coords.length - 1; i++) {
    const xc = (coords[i].x + coords[i + 1].x) / 2;
    ctx.bezierCurveTo(xc, coords[i].y, xc, coords[i + 1].y, coords[i + 1].x, coords[i + 1].y);
  }
  ctx.strokeStyle = strokeGrad;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Active marker + tooltip on Oct (index 9)
  const activePt = coords[9];
  ctx.strokeStyle = 'rgba(79, 70, 229, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(activePt.x, activePt.y);
  ctx.lineTo(activePt.x, plotY + plotH);
  ctx.stroke();

  ctx.fillStyle = 'rgba(79, 70, 229, 0.2)';
  ctx.beginPath();
  ctx.arc(activePt.x, activePt.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(activePt.x, activePt.y, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4F46E5';
  ctx.lineWidth = 3;
  ctx.stroke();

  traceRoundedRect(ctx, activePt.x - 52, activePt.y - 54, 104, 38, 10);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 14px ${fontSans}`;
  ctx.textAlign = 'center';
  ctx.fillText('$128.4K', activePt.x, activePt.y - 30);
  ctx.textAlign = 'left';

  // X-axis quarter labels
  const xLabels = ['Jan', 'Mar', 'May', 'Jul', 'Sep', 'Nov'];
  ctx.fillStyle = '#94A3B8';
  ctx.font = `500 12px ${fontSans}`;
  xLabels.forEach((lbl, idx) => {
    const lx = plotX + (idx / (xLabels.length - 1)) * (plotW - 22);
    ctx.fillText(lbl, lx, plotY + plotH + 26);
  });

  // Right Channels Card
  const chanX = mainX + chartW + 22;
  traceRoundedRect(ctx, chanX, midY, chanW, midH, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E6EAF2';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 17px ${fontSans}`;
  ctx.fillText('Top Channels', chanX + 24, midY + 38);

  const channels = [
    { name: 'Organic', pct: 0.78, color: '#4F46E5', val: '48%' },
    { name: 'Direct', pct: 0.56, color: '#06B6D4', val: '29%' },
    { name: 'Partner', pct: 0.34, color: '#8B5CF6', val: '15%' },
    { name: 'Social', pct: 0.2, color: '#10B981', val: '8%' },
  ];
  channels.forEach((ch, idx) => {
    const cy = midY + 86 + idx * 62;
    ctx.fillStyle = '#334155';
    ctx.font = `600 14px ${fontSans}`;
    ctx.fillText(ch.name, chanX + 24, cy);
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 14px ${fontSans}`;
    ctx.textAlign = 'right';
    ctx.fillText(ch.val, chanX + chanW - 24, cy);
    ctx.textAlign = 'left';

    traceRoundedRect(ctx, chanX + 24, cy + 12, chanW - 48, 10, 5);
    ctx.fillStyle = '#F1F5F9';
    ctx.fill();
    traceRoundedRect(ctx, chanX + 24, cy + 12, Math.round((chanW - 48) * ch.pct), 10, 5);
    ctx.fillStyle = ch.color;
    ctx.fill();
  });

  // Bottom table card
  const tblY = midY + midH + 22;
  const tblH = h - tblY - 34;
  traceRoundedRect(ctx, mainX, tblY, mainW, tblH, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E6EAF2';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 16px ${fontSans}`;
  ctx.fillText('Recent Upgrades', mainX + 26, tblY + 38);

  const rows = [
    { acc: 'Atelier Kōbō', tier: 'Enterprise', amt: '$2,400/mo', color: '#4F46E5', bg: '#EEF2FF' },
    { acc: 'Studio Verbena', tier: 'Growth', amt: '$890/mo', color: '#0284C7', bg: '#F0F9FF' },
    { acc: 'Helio Robotics', tier: 'Scale', amt: '$1,450/mo', color: '#059669', bg: '#ECFDF5' },
  ];
  rows.forEach((r, idx) => {
    const ry = tblY + 68 + idx * 46;
    if (idx > 0) {
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(mainX + 24, ry - 18, mainW - 48, 1.5);
    }
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.arc(mainX + 38, ry + 2, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = r.color;
    ctx.font = `700 11px ${fontSans}`;
    ctx.textAlign = 'center';
    ctx.fillText(r.acc[0], mainX + 38, ry + 6);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#0F172A';
    ctx.font = `600 14px ${fontSans}`;
    ctx.fillText(r.acc, mainX + 64, ry + 7);

    traceRoundedRect(ctx, mainX + 360, ry - 10, 102, 24, 12);
    ctx.fillStyle = r.bg;
    ctx.fill();
    ctx.fillStyle = r.color;
    ctx.font = `600 12px ${fontSans}`;
    ctx.textAlign = 'center';
    ctx.fillText(r.tier, mainX + 411, ry + 6);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#0F172A';
    ctx.font = `700 14px ${fontSans}`;
    ctx.textAlign = 'right';
    ctx.fillText(r.amt, mainX + mainW - 28, ry + 7);
    ctx.textAlign = 'left';
  });

  return canvas;
}

function createMobileDemoCanvas(): HTMLCanvasElement {
  const w = DEMO_PHONE_WIDTH;
  const h = DEMO_PHONE_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const fontSans = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  ctx.fillStyle = '#F6F7FB';
  ctx.fillRect(0, 0, w, h);

  // Status bar
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 30px ${fontSans}`;
  ctx.fillText('9:41', 64, 78);

  // Signal / battery icon cluster
  for (let i = 0; i < 4; i++) {
    const bh = 10 + i * 5;
    traceRoundedRect(ctx, w - 166 + i * 10, 76 - bh, 6, bh, 2);
    ctx.fill();
  }
  traceRoundedRect(ctx, w - 112, 54, 48, 24, 7);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 3;
  ctx.stroke();
  traceRoundedRect(ctx, w - 106, 60, 32, 12, 3);
  ctx.fillStyle = '#0F172A';
  ctx.fill();

  // Header
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 50px ${fontSans}`;
  ctx.fillText('Overview', 52, 188);
  ctx.fillStyle = '#64748B';
  ctx.font = `500 28px ${fontSans}`;
  ctx.fillText('Q4 2026', 52, 232);

  // Hero balance card
  traceRoundedRect(ctx, 48, 286, w - 96, 360, 42);
  const heroGrad = ctx.createLinearGradient(48, 286, w - 48, 646);
  heroGrad.addColorStop(0, '#312E81');
  heroGrad.addColorStop(0.55, '#4F46E5');
  heroGrad.addColorStop(1, '#0891B2');
  ctx.fillStyle = heroGrad;
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.76)';
  ctx.font = `600 28px ${fontSans}`;
  ctx.fillText('Monthly Revenue', 92, 362);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 84px ${fontSans}`;
  ctx.fillText('$128.4K', 92, 466);

  traceRoundedRect(ctx, 92, 502, 166, 52, 26);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fill();
  ctx.fillStyle = '#A7F3D0';
  ctx.font = `700 26px ${fontSans}`;
  ctx.fillText('+18.4%  ↗', 118, 537);

  // Mini white sparkline inside card
  const mPts = [0.22, 0.3, 0.27, 0.45, 0.56, 0.52, 0.78, 0.92];
  ctx.beginPath();
  mPts.forEach((v, i) => {
    const px = 92 + (i / (mPts.length - 1)) * (w - 184);
    const py = 610 - v * 62;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Two compact KPI tiles
  const tileW = (w - 96 - 28) / 2;
  const tileY = 682;
  const tiles = [
    { label: 'Active Users', val: '42.8K', sub: '+12.1%', col: '#0284C7' },
    { label: 'Uptime SLA', val: '99.98%', sub: '+0.04%', col: '#059669' },
  ];
  tiles.forEach((t, idx) => {
    const tx = 48 + idx * (tileW + 28);
    traceRoundedRect(ctx, tx, tileY, tileW, 210, 34);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E6EAF2';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = `600 26px ${fontSans}`;
    ctx.fillText(t.label, tx + 34, tileY + 62);
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 54px ${fontSans}`;
    ctx.fillText(t.val, tx + 34, tileY + 134);
    ctx.fillStyle = t.col;
    ctx.font = `700 24px ${fontSans}`;
    ctx.fillText(t.sub, tx + 34, tileY + 178);
  });

  // Activity cards
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 34px ${fontSans}`;
  ctx.fillText('Recent Activity', 52, 976);

  const items = [
    { title: 'Atelier Kōbō', sub: 'Enterprise', amt: '+$2,400', col: '#4F46E5', bg: '#EEF2FF' },
    { title: 'Studio Verbena', sub: 'Growth', amt: '+$890', col: '#0284C7', bg: '#F0F9FF' },
    { title: 'Helio Robotics', sub: 'Scale', amt: '+$1,450', col: '#059669', bg: '#ECFDF5' },
  ];
  items.forEach((it, idx) => {
    const iy = 1018 + idx * 164;
    traceRoundedRect(ctx, 48, iy, w - 96, 138, 30);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E6EAF2';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = it.bg;
    ctx.beginPath();
    ctx.arc(118, iy + 69, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = it.col;
    ctx.font = `700 32px ${fontSans}`;
    ctx.textAlign = 'center';
    ctx.fillText(it.title[0], 118, iy + 81);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#0F172A';
    ctx.font = `700 30px ${fontSans}`;
    ctx.fillText(it.title, 180, iy + 64);
    ctx.fillStyle = '#64748B';
    ctx.font = `500 24px ${fontSans}`;
    ctx.fillText(it.sub, 180, iy + 102);

    ctx.fillStyle = '#059669';
    ctx.font = `700 30px ${fontSans}`;
    ctx.textAlign = 'right';
    ctx.fillText(it.amt, w - 84, iy + 80);
    ctx.textAlign = 'left';
  });

  // Bottom tab bar
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, h - 146, w, 146);
  ctx.fillStyle = '#E6EAF2';
  ctx.fillRect(0, h - 146, w, 2);
  for (let i = 0; i < 4; i++) {
    const tx = 114 + i * 184;
    ctx.fillStyle = i === 0 ? '#4F46E5' : '#CBD5E1';
    traceRoundedRect(ctx, tx - 22, h - 108, 44, 44, 14);
    ctx.fill();
  }

  return canvas;
}

function createNoisePatternCanvas(): HTMLCanvasElement {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const img = ctx.createImageData(size, size);
  let seed = 42197;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = (seed >>> 24) & 255;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 22;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  settings: MockupSettings,
  solidHex: string,
  grainCanvas: HTMLCanvasElement | null,
  forceOpaqueWhite: boolean,
): void {
  if (settings.backdropMode === 'transparent') {
    ctx.clearRect(0, 0, w, h);
    if (forceOpaqueWhite) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
    }
    return;
  }

  if (settings.backdropMode === 'solid') {
    ctx.fillStyle = solidHex;
    ctx.fillRect(0, 0, w, h);
  } else {
    const preset = getGradientPreset(settings.gradientId);
    const rad = (preset.angleDeg * Math.PI) / 180;
    const dx = Math.cos(rad) * w * 0.5;
    const dy = Math.sin(rad) * h * 0.5;
    const baseGrad = ctx.createLinearGradient(w / 2 - dx, h / 2 - dy, w / 2 + dx, h / 2 + dy);
    baseGrad.addColorStop(0, preset.baseStops[0]);
    baseGrad.addColorStop(0.5, preset.baseStops[1]);
    baseGrad.addColorStop(1, preset.baseStops[2]);
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    const maxDim = Math.max(w, h);
    for (const blob of preset.meshBlobs) {
      const bx = blob.x * w;
      const by = blob.y * h;
      const br = blob.radius * maxDim;
      const rg = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      rg.addColorStop(0, blob.color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
    }
  }

  if (settings.grainEnabled && grainCanvas) {
    const pat = ctx.createPattern(grainCanvas, 'repeat');
    if (pat) {
      ctx.save();
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }
}

function drawCaptionHeader(
  ctx: CanvasRenderingContext2D,
  layout: MockupLayout,
  settings: MockupSettings,
  solidHex: string,
): void {
  const headline = sanitizeCaptionText(settings.headlineText, MAX_HEADLINE_LENGTH);
  const badge = sanitizeCaptionText(settings.badgeText, MAX_BADGE_LENGTH);
  if (!headline && !badge) return;

  const tone = resolveCaptionTone(settings.backdropMode, settings.gradientId, solidHex);
  const isLightText = tone === 'light';
  const fontSans = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const centerX = layout.canvasWidth / 2;
  const minEdge = Math.min(layout.canvasWidth, layout.canvasHeight);

  const badgeFontSize = Math.max(12, Math.round(minEdge * 0.022));
  const headlineFontSize = Math.max(18, Math.round(minEdge * 0.052));
  const both = Boolean(headline && badge);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (badge) {
    ctx.font = `700 ${badgeFontSize}px ${fontSans}`;
    const textW = ctx.measureText(badge).width;
    const pillW = textW + badgeFontSize * 2.1;
    const pillH = badgeFontSize * 2.05;
    const pillY = both
      ? layout.captionCenterY - headlineFontSize * 0.92 - pillH / 2
      : layout.captionCenterY - pillH / 2;

    traceRoundedRect(ctx, centerX - pillW / 2, pillY, pillW, pillH, pillH / 2);
    ctx.fillStyle = isLightText ? 'rgba(255, 255, 255, 0.16)' : 'rgba(15, 23, 42, 0.08)';
    ctx.fill();
    ctx.strokeStyle = isLightText ? 'rgba(255, 255, 255, 0.34)' : 'rgba(15, 23, 42, 0.14)';
    ctx.lineWidth = Math.max(1, minEdge * 0.0018);
    ctx.stroke();

    ctx.fillStyle = isLightText ? '#FFFFFF' : '#0F172A';
    ctx.fillText(badge, centerX, pillY + pillH / 2 + 0.5);
  }

  if (headline) {
    ctx.font = `700 ${headlineFontSize}px ${fontSans}`;
    ctx.fillStyle = isLightText ? '#FFFFFF' : '#0F172A';
    if (isLightText && settings.backdropMode === 'gradient') {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.18)';
      ctx.shadowBlur = Math.round(minEdge * 0.02);
      ctx.shadowOffsetY = Math.round(minEdge * 0.004);
    }
    const maxW = layout.canvasWidth - layout.paddingX * 1.4;
    const hy = both ? layout.captionCenterY + badgeFontSize * 0.78 : layout.captionCenterY;
    ctx.fillText(headline, centerX, hy, maxW);
  }

  ctx.restore();
}

function drawBrowserChrome(
  ctx: CanvasRenderingContext2D,
  layout: MockupLayout,
  isDark: boolean,
  urlText: string,
): void {
  const { deviceX, deviceY, deviceWidth, chromeTopHeight, frameRadius } = layout;

  traceTopRoundedRect(ctx, deviceX, deviceY, deviceWidth, chromeTopHeight, frameRadius);
  ctx.fillStyle = isDark ? '#1E212B' : '#F3F4F6';
  ctx.fill();

  // Subtle bottom hairline under toolbar
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.08)';
  ctx.fillRect(deviceX, deviceY + chromeTopHeight - 1, deviceWidth, 1);

  const midY = deviceY + chromeTopHeight / 2;
  const dotR = Math.max(4, Math.min(6.5, chromeTopHeight * 0.165));
  const dotGap = dotR * 3.1;
  const dotStartX = deviceX + Math.max(16, chromeTopHeight * 0.58);
  const dotColors = ['#FF5F57', '#FEBC2E', '#28C840'];
  dotColors.forEach((col, i) => {
    ctx.beginPath();
    ctx.arc(dotStartX + i * dotGap, midY, dotR, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  });

  // Back / forward chevrons
  if (deviceWidth >= 360) {
    const navX = dotStartX + dotGap * 3 + 14;
    const chev = Math.max(3.5, chromeTopHeight * 0.12);
    ctx.strokeStyle = isDark ? 'rgba(226,232,240,0.48)' : 'rgba(100,116,139,0.68)';
    ctx.lineWidth = Math.max(1.3, chromeTopHeight * 0.045);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(navX + chev * 0.5, midY - chev);
    ctx.lineTo(navX - chev * 0.5, midY);
    ctx.lineTo(navX + chev * 0.5, midY + chev);
    ctx.stroke();

    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(navX + chev * 3.2 - chev * 0.5, midY - chev);
    ctx.lineTo(navX + chev * 3.2 + chev * 0.5, midY);
    ctx.lineTo(navX + chev * 3.2 - chev * 0.5, midY + chev);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Center URL bar pill
  const barW = Math.min(deviceWidth * 0.48, 420);
  const barH = Math.max(18, Math.round(chromeTopHeight * 0.62));
  const barX = deviceX + (deviceWidth - barW) / 2;
  const barY = midY - barH / 2;

  traceRoundedRect(ctx, barX, barY, barW, barH, Math.min(9, barH / 2));
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.08)' : '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.09)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const cleanedUrl = sanitizeUrlDisplay(urlText);
  if (cleanedUrl) {
    const fontSize = Math.max(9.5, Math.min(13.5, Math.round(barH * 0.49)));
    ctx.save();
    ctx.font = `500 ${fontSize}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    ctx.fillStyle = isDark ? '#CBD5E1' : '#475569';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const maxTextW = barW - fontSize * 2.8;
    ctx.beginPath();
    ctx.rect(barX + 10, barY, barW - 20, barH);
    ctx.clip();
    ctx.fillText(cleanedUrl, deviceX + deviceWidth / 2 + fontSize * 0.35, midY + 0.5, maxTextW);

    // Mini padlock icon left of URL text
    const measuredW = Math.min(ctx.measureText(cleanedUrl).width, maxTextW);
    const lockX = deviceX + deviceWidth / 2 - measuredW / 2 - fontSize * 0.65;
    const lw = Math.max(6, fontSize * 0.62);
    const lh = Math.max(5, fontSize * 0.5);
    ctx.fillStyle = isDark ? 'rgba(148,163,184,0.8)' : 'rgba(100,116,139,0.75)';
    ctx.fillRect(lockX - lw / 2, midY - lh * 0.15, lw, lh);
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = Math.max(1, fontSize * 0.1);
    ctx.beginPath();
    ctx.arc(lockX, midY - lh * 0.15, lw * 0.34, Math.PI, 0, false);
    ctx.stroke();
    ctx.restore();
  }
}

function renderMockupToCanvas(
  canvas: HTMLCanvasElement,
  shot: LoadedShot,
  settings: MockupSettings,
  solidHex: string,
  grainCanvas: HTMLCanvasElement | null,
  renderScale: number,
  forceOpaqueWhite = false,
): MockupLayout {
  const layout = computeMockupLayout(shot.width, shot.height, settings);
  const pixelW = Math.max(1, Math.round(layout.canvasWidth * renderScale));
  const pixelH = Math.max(1, Math.round(layout.canvasHeight * renderScale));

  canvas.width = pixelW;
  canvas.height = pixelH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return layout;

  ctx.save();
  ctx.scale(renderScale, renderScale);

  // 1. Backdrop + grain
  drawBackdrop(
    ctx,
    layout.canvasWidth,
    layout.canvasHeight,
    settings,
    solidHex,
    grainCanvas,
    forceOpaqueWhite,
  );

  // 2. Optional headline + badge header
  drawCaptionHeader(ctx, layout, settings, solidHex);

  // 3. Transform origin around device center for subtle tilt
  const cx = layout.deviceX + layout.deviceWidth / 2;
  const cy = layout.deviceY + layout.deviceHeight / 2;
  ctx.save();
  if (settings.tiltDeg !== 0) {
    ctx.translate(cx, cy);
    ctx.rotate((settings.tiltDeg * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  const { deviceX, deviceY, deviceWidth, deviceHeight, frameRadius } = layout;

  // Phone side hardware buttons outside frame
  if (settings.frame === 'phone') {
    const btnW = Math.max(2.5, deviceWidth * 0.011);
    ctx.fillStyle = '#334155';
    traceRoundedRect(ctx, deviceX - btnW, deviceY + deviceHeight * 0.19, btnW + 1, deviceHeight * 0.06, 2);
    ctx.fill();
    traceRoundedRect(ctx, deviceX - btnW, deviceY + deviceHeight * 0.28, btnW + 1, deviceHeight * 0.06, 2);
    ctx.fill();
    traceRoundedRect(
      ctx,
      deviceX + deviceWidth - 1,
      deviceY + deviceHeight * 0.24,
      btnW + 1,
      deviceHeight * 0.1,
      2,
    );
    ctx.fill();
  }

  // 4. Multi-layer soft studio shadows
  for (const layer of layout.shadowLayers) {
    ctx.save();
    ctx.shadowColor = `rgba(9, 13, 22, ${layer.alpha})`;
    ctx.shadowBlur = layer.blur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = layer.offsetY;
    traceRoundedRect(ctx, deviceX, deviceY, deviceWidth, deviceHeight, frameRadius);
    ctx.fillStyle = settings.frame === 'glass' ? 'rgba(255,255,255,0.22)' : '#0F172A';
    ctx.fill();
    ctx.restore();
  }

  // 5. Device body / outer frame shell
  if (settings.frame === 'glass') {
    traceRoundedRect(ctx, deviceX, deviceY, deviceWidth, deviceHeight, frameRadius);
    const glassGrad = ctx.createLinearGradient(deviceX, deviceY, deviceX + deviceWidth, deviceY + deviceHeight);
    glassGrad.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
    glassGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.14)');
    glassGrad.addColorStop(1, 'rgba(255, 255, 255, 0.24)');
    ctx.fillStyle = glassGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.lineWidth = Math.max(1.2, Math.min(2, deviceWidth * 0.002));
    ctx.stroke();
  } else if (settings.frame === 'phone' || settings.frame === 'tablet') {
    traceRoundedRect(ctx, deviceX, deviceY, deviceWidth, deviceHeight, frameRadius);
    const rimGrad = ctx.createLinearGradient(deviceX, deviceY, deviceX + deviceWidth, deviceY + deviceHeight);
    rimGrad.addColorStop(0, '#3B4254');
    rimGrad.addColorStop(0.35, '#111827');
    rimGrad.addColorStop(0.7, '#0B0F19');
    rimGrad.addColorStop(1, '#334155');
    ctx.fillStyle = rimGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = Math.max(1.4, deviceWidth * 0.003);
    ctx.stroke();
  } else if (settings.frame === 'macos-dark') {
    traceRoundedRect(ctx, deviceX, deviceY, deviceWidth, deviceHeight, frameRadius);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
  } else {
    traceRoundedRect(ctx, deviceX, deviceY, deviceWidth, deviceHeight, frameRadius);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
  }

  // 6. Clipped screenshot content inside inner viewport
  ctx.save();
  if (settings.frame === 'macos-light' || settings.frame === 'macos-dark') {
    ctx.beginPath();
    ctx.moveTo(layout.screenX, layout.screenY);
    ctx.lineTo(layout.screenX + layout.screenWidth, layout.screenY);
    ctx.lineTo(layout.screenX + layout.screenWidth, layout.screenY + layout.screenHeight - frameRadius);
    ctx.quadraticCurveTo(
      layout.screenX + layout.screenWidth,
      layout.screenY + layout.screenHeight,
      layout.screenX + layout.screenWidth - frameRadius,
      layout.screenY + layout.screenHeight,
    );
    ctx.lineTo(layout.screenX + frameRadius, layout.screenY + layout.screenHeight);
    ctx.quadraticCurveTo(
      layout.screenX,
      layout.screenY + layout.screenHeight,
      layout.screenX,
      layout.screenY + layout.screenHeight - frameRadius,
    );
    ctx.closePath();
  } else {
    traceRoundedRect(
      ctx,
      layout.screenX,
      layout.screenY,
      layout.screenWidth,
      layout.screenHeight,
      layout.screenRadius,
    );
  }
  ctx.clip();

  ctx.fillStyle = settings.frame === 'macos-dark' ? '#0B0F19' : '#FFFFFF';
  ctx.fillRect(layout.screenX, layout.screenY, layout.screenWidth, layout.screenHeight);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(shot.source, layout.drawX, layout.drawY, layout.drawWidth, layout.drawHeight);

  // Subtle Dynamic Island & Home indicator overlays for phone
  if (settings.frame === 'phone') {
    const islandW = Math.round(layout.screenWidth * 0.31);
    const islandH = Math.max(14, Math.round(layout.screenWidth * 0.088));
    const islandX = layout.screenX + (layout.screenWidth - islandW) / 2;
    const islandY = layout.screenY + Math.round(layout.screenWidth * 0.03);
    traceRoundedRect(ctx, islandX, islandY, islandW, islandH, islandH / 2);
    ctx.fillStyle = '#090D16';
    ctx.fill();

    // Subtle lens glint inside Dynamic Island
    ctx.beginPath();
    ctx.arc(islandX + islandW - islandH * 0.56, islandY + islandH / 2, islandH * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(islandX + islandW - islandH * 0.56, islandY + islandH / 2, islandH * 0.09, 0, Math.PI * 2);
    ctx.fillStyle = '#38BDF8';
    ctx.fill();

    // Home indicator pill
    const homeW = Math.round(layout.screenWidth * 0.36);
    const homeH = Math.max(3, Math.round(layout.screenWidth * 0.014));
    traceRoundedRect(
      ctx,
      layout.screenX + (layout.screenWidth - homeW) / 2,
      layout.screenY + layout.screenHeight - homeH * 3.1,
      homeW,
      homeH,
      homeH / 2,
    );
    ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
    ctx.fill();
  }
  ctx.restore();

  // 7. Browser chrome top bar
  if (settings.frame === 'macos-light' || settings.frame === 'macos-dark') {
    drawBrowserChrome(ctx, layout, settings.frame === 'macos-dark', settings.urlText);
  }

  // 8. Tablet camera dot
  if (settings.frame === 'tablet') {
    const camX = deviceX + deviceWidth / 2;
    const camY = deviceY + layout.bezelTop / 2;
    const camR = Math.max(2.8, Math.min(5, layout.bezelTop * 0.16));
    ctx.beginPath();
    ctx.arc(camX, camY, camR, 0, Math.PI * 2);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(camX, camY, camR * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = '#38BDF8';
    ctx.fill();
  }

  // 9. Outer crisp rim highlight for browser & plain card
  if (settings.frame === 'macos-light' || settings.frame === 'macos-dark' || settings.frame === 'plain') {
    traceRoundedRect(ctx, deviceX, deviceY, deviceWidth, deviceHeight, frameRadius);
    ctx.strokeStyle =
      settings.frame === 'macos-dark' ? 'rgba(255, 255, 255, 0.16)' : 'rgba(15, 23, 42, 0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
  return layout;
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

export default function App({ ui }: AppProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const grainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const desktopDemoRef = useRef<HTMLCanvasElement | null>(null);
  const mobileDemoRef = useRef<HTMLCanvasElement | null>(null);
  const customObjectUrlRef = useRef<string>('');

  const [settings, setSettings] = useState<MockupSettings>(DEFAULT_SETTINGS);
  const [solidHexInput, setSolidHexInput] = useState<string>(DEFAULT_SOLID_HEX);
  const [customShot, setCustomShot] = useState<LoadedShot | null>(null);
  const [dragOver, setDragOver] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [copySuccess, setCopySuccess] = useState<boolean>(false);
  const [demoReady, setDemoReady] = useState<boolean>(false);

  useEffect(() => {
    desktopDemoRef.current = createDesktopDemoCanvas();
    mobileDemoRef.current = createMobileDemoCanvas();
    grainCanvasRef.current = createNoisePatternCanvas();
    setDemoReady(true);

    return () => {
      if (customObjectUrlRef.current) {
        URL.revokeObjectURL(customObjectUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!copySuccess) return;
    const id = setTimeout(() => setCopySuccess(false), 2200);
    return () => clearTimeout(id);
  }, [copySuccess]);

  const solidHexValid = isValidHexColor(solidHexInput);
  const resolvedSolidHex = useMemo(
    () => normalizeHexColor(solidHexInput, DEFAULT_SOLID_HEX),
    [solidHexInput],
  );

  const activeShot = useMemo<LoadedShot | null>(() => {
    if (customShot) return customShot;
    if (!demoReady) return null;
    if (settings.frame === 'phone' && mobileDemoRef.current) {
      return {
        source: mobileDemoRef.current,
        width: DEMO_PHONE_WIDTH,
        height: DEMO_PHONE_HEIGHT,
        fileName: DEMO_FILENAME,
        objectUrl: '',
        isDemo: true,
      };
    }
    if (desktopDemoRef.current) {
      return {
        source: desktopDemoRef.current,
        width: DEMO_WIDTH,
        height: DEMO_HEIGHT,
        fileName: DEMO_FILENAME,
        objectUrl: '',
        isDemo: true,
      };
    }
    return null;
  }, [customShot, demoReady, settings.frame]);

  const layout = useMemo(() => {
    const w = activeShot?.width ?? (settings.frame === 'phone' ? DEMO_PHONE_WIDTH : DEMO_WIDTH);
    const h = activeShot?.height ?? (settings.frame === 'phone' ? DEMO_PHONE_HEIGHT : DEMO_HEIGHT);
    return computeMockupLayout(w, h, settings);
  }, [activeShot, settings]);

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !activeShot) return;
    const longEdge = Math.max(layout.canvasWidth, layout.canvasHeight);
    const previewScale = Math.min(1, MAX_PREVIEW_EDGE / Math.max(1, longEdge));
    renderMockupToCanvas(
      canvas,
      activeShot,
      settings,
      resolvedSolidHex,
      grainCanvasRef.current,
      previewScale,
      false,
    );
  }, [activeShot, layout.canvasHeight, layout.canvasWidth, resolvedSolidHex, settings]);

  const updateSetting = useCallback(
    <K extends keyof MockupSettings>(key: K, value: MockupSettings[K]) => {
      setStatusMsg('');
      setErrorMsg('');
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const handleFileSelected = useCallback(
    (file: File | null) => {
      if (!file) return;
      setErrorMsg('');
      setStatusMsg('');
      const check = validateImageFileMeta(file.name, file.type, file.size);
      if (!check.ok) {
        if (check.error === 'empty') setErrorMsg(ui.errorFileEmpty);
        else if (check.error === 'too_large') setErrorMsg(ui.errorFileTooLarge);
        else setErrorMsg(ui.errorFileType);
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        if (customObjectUrlRef.current) {
          URL.revokeObjectURL(customObjectUrlRef.current);
        }
        customObjectUrlRef.current = objectUrl;
        setCustomShot({
          source: img,
          width: img.naturalWidth || DEMO_WIDTH,
          height: img.naturalHeight || DEMO_HEIGHT,
          fileName: file.name,
          objectUrl,
          isDemo: false,
        });
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        setErrorMsg(ui.errorFileDecode);
      };
      img.src = objectUrl;
    },
    [ui.errorFileDecode, ui.errorFileEmpty, ui.errorFileTooLarge, ui.errorFileType],
  );

  const handleLoadDemo = useCallback(() => {
    if (customObjectUrlRef.current) {
      URL.revokeObjectURL(customObjectUrlRef.current);
      customObjectUrlRef.current = '';
    }
    setCustomShot(null);
    setErrorMsg('');
    setStatusMsg('');
  }, []);

  const handleReset = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    setSolidHexInput(DEFAULT_SOLID_HEX);
    setErrorMsg('');
    setStatusMsg('');
    setCopySuccess(false);
  }, []);

  const outputFilename = useMemo(
    () =>
      buildExportFilename(
        activeShot?.fileName ?? DEMO_FILENAME,
        settings.frame,
        settings.exportScale,
        settings.exportFormat,
      ),
    [activeShot?.fileName, settings.exportFormat, settings.exportScale, settings.frame],
  );

  const handleDownload = useCallback(async () => {
    if (!activeShot) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      const off = document.createElement('canvas');
      const finalLayout = computeMockupLayout(activeShot.width, activeShot.height, settings);
      renderMockupToCanvas(
        off,
        activeShot,
        settings,
        resolvedSolidHex,
        grainCanvasRef.current,
        finalLayout.effectiveScale,
        settings.exportFormat === 'image/jpeg',
      );
      const blob = await canvasToBlob(off, settings.exportFormat, settings.qualityPct);
      triggerDownload(blob, outputFilename);
    } catch {
      setErrorMsg(ui.exportFailedNotice);
    }
  }, [activeShot, outputFilename, resolvedSolidHex, settings, ui.exportFailedNotice]);

  const handleCopyImage = useCallback(async () => {
    if (!activeShot) return;
    setErrorMsg('');
    setStatusMsg('');
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
      setStatusMsg(ui.copyUnsupportedNotice);
      return;
    }
    try {
      const off = document.createElement('canvas');
      const finalLayout = computeMockupLayout(activeShot.width, activeShot.height, settings);
      renderMockupToCanvas(
        off,
        activeShot,
        settings,
        resolvedSolidHex,
        grainCanvasRef.current,
        finalLayout.effectiveScale,
        false,
      );
      const pngBlob = await canvasToBlob(off, 'image/png', 100);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
      setCopySuccess(true);
      setStatusMsg(ui.copiedImageStatus);
    } catch {
      setStatusMsg(ui.copyUnsupportedNotice);
    }
  }, [
    activeShot,
    resolvedSolidHex,
    settings,
    ui.copiedImageStatus,
    ui.copyUnsupportedNotice,
  ]);

  const frameLabel = useCallback(
    (id: FrameId): string => {
      switch (id) {
        case 'macos-light':
          return ui.frameMacosLight;
        case 'macos-dark':
          return ui.frameMacosDark;
        case 'glass':
          return ui.frameGlass;
        case 'phone':
          return ui.framePhone;
        case 'tablet':
          return ui.frameTablet;
        case 'plain':
          return ui.framePlain;
      }
    },
    [
      ui.frameGlass,
      ui.frameMacosDark,
      ui.frameMacosLight,
      ui.framePhone,
      ui.framePlain,
      ui.frameTablet,
    ],
  );

  const aspectLabel = useCallback(
    (id: AspectRatioId): string => {
      switch (id) {
        case 'auto':
          return ui.aspectAuto;
        case '16:9':
          return ui.aspect16x9;
        case 'og':
          return ui.aspectOg;
        case '4:3':
          return ui.aspect4x3;
        case '1:1':
          return ui.aspect1x1;
        case '9:16':
          return ui.aspect9x16;
      }
    },
    [ui.aspect16x9, ui.aspect1x1, ui.aspect4x3, ui.aspect9x16, ui.aspectAuto, ui.aspectOg],
  );

  const gradientLabel = useCallback(
    (id: GradientPresetId): string => {
      switch (id) {
        case 'aurora':
          return ui.gradAurora;
        case 'sunset':
          return ui.gradSunset;
        case 'ocean':
          return ui.gradOcean;
        case 'matcha':
          return ui.gradMatcha;
        case 'obsidian':
          return ui.gradObsidian;
        case 'lavender':
          return ui.gradLavender;
        case 'citrus':
          return ui.gradCitrus;
        case 'mono':
          return ui.gradMono;
      }
    },
    [
      ui.gradAurora,
      ui.gradCitrus,
      ui.gradLavender,
      ui.gradMatcha,
      ui.gradMono,
      ui.gradObsidian,
      ui.gradOcean,
      ui.gradSunset,
    ],
  );

  const formatLabel = useCallback(
    (fmt: ExportFormat): string => {
      if (fmt === 'image/webp') return ui.formatWebp;
      if (fmt === 'image/jpeg') return ui.formatJpeg;
      return ui.formatPng;
    },
    [ui.formatJpeg, ui.formatPng, ui.formatWebp],
  );

  const scaleLabel = useCallback(
    (sc: ExportScale): string => {
      if (sc === 1) return ui.scale1x;
      if (sc === 2) return ui.scale2x;
      return ui.scale3x;
    },
    [ui.scale1x, ui.scale2x, ui.scale3x],
  );

  const checkerStyle =
    settings.backdropMode === 'transparent'
      ? {
          backgroundImage:
            'linear-gradient(45deg, rgba(148,163,184,0.18) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.18) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.18) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.18) 75%)',
          backgroundSize: '20px 20px',
          backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0',
        }
      : undefined;

  return (
    <div className="split" style={{ alignItems: 'start' }}>
      {/* LEFT STAGE: Live Preview + Toolbar + Geometry Readout */}
      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong className="row" style={{ gap: '0.45rem' }}>
              <IconPhoto size={18} aria-hidden />
              {ui.previewHeading}
            </strong>
            <span className="meta">
              {customShot ? ui.customBadge : ui.demoBadge}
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
              const file = e.dataTransfer.files?.[0] ?? null;
              handleFileSelected(file);
            }}
            style={{
              position: 'relative',
              borderRadius: '14px',
              border: dragOver ? '2px dashed var(--accent, #4f46e5)' : '1px solid var(--border, rgba(148,163,184,0.28))',
              overflow: 'hidden',
              padding: '0.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: '220px',
              ...checkerStyle,
            }}
          >
            <canvas
              ref={previewCanvasRef}
              aria-label={ui.previewCanvasAria}
              style={{
                width: '100%',
                height: 'auto',
                maxHeight: '560px',
                objectFit: 'contain',
                borderRadius: '8px',
                display: 'block',
              }}
            />
            {dragOver && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(15, 23, 42, 0.72)',
                  color: '#fff',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  fontWeight: 600,
                }}
              >
                <IconUpload size={28} aria-hidden />
                <span>{ui.dropPrompt}</span>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept={[...ACCEPTED_IMAGE_MIMES, ...ACCEPTED_IMAGE_EXTENSIONS].join(',')}
            style={{ display: 'none' }}
            onChange={(e) => {
              handleFileSelected(e.target.files?.[0] ?? null);
              e.target.value = '';
            }}
          />

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconPhotoUp size={18} aria-hidden />
              {ui.uploadButton}
            </button>
            <button type="button" className="btn" onClick={handleLoadDemo}>
              <IconSparkles size={18} aria-hidden />
              {ui.loadDemoButton}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={18} aria-hidden />
              {ui.resetButton}
            </button>
          </div>

          {errorMsg && (
            <div className="row" role="alert" style={{ gap: '0.45rem', color: '#dc2626', fontSize: '0.92rem' }}>
              <IconAlertTriangle size={18} aria-hidden />
              <span>{errorMsg}</span>
            </div>
          )}

          {statusMsg && (
            <div className="row" aria-live="polite" style={{ gap: '0.45rem', fontSize: '0.92rem' }}>
              <IconInfoCircle size={18} aria-hidden />
              <span>{statusMsg}</span>
            </div>
          )}

          <div className="pair" style={{ gap: '0.75rem' }}>
            <div className="stat">
              <span className="meta">{ui.statCanvas}</span>
              <strong dir="ltr">
                {layout.canvasWidth} × {layout.canvasHeight}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statExport}</span>
              <strong dir="ltr">
                {layout.exportWidth} × {layout.exportHeight}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statFrame}</span>
              <strong>{frameLabel(settings.frame)}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statScaleRatio}</span>
              <strong dir="ltr">
                {layout.screenshotScaleRatio}
                {ui.timesUnit}
              </strong>
            </div>
          </div>
        </div>

        {/* Geometry & Privacy Panel */}
        <div className="panel stack">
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
                    <code className="output" dir="ltr">
                      {activeShot?.width ?? DEMO_WIDTH} × {activeShot?.height ?? DEMO_HEIGHT}
                      {ui.pxUnit}
                    </code>
                  </td>
                </tr>
                <tr>
                  <td>{ui.rowCanvas}</td>
                  <td>
                    <code className="output" dir="ltr">
                      {layout.canvasWidth} × {layout.canvasHeight}
                      {ui.pxUnit}
                    </code>
                  </td>
                </tr>
                <tr>
                  <td>{ui.rowPadding}</td>
                  <td>
                    <code className="output" dir="ltr">
                      {layout.paddingX}
                      {ui.pxUnit} / {layout.paddingY}
                      {ui.pxUnit}
                    </code>
                  </td>
                </tr>
                <tr>
                  <td>{ui.rowDeviceBox}</td>
                  <td>
                    <code className="output" dir="ltr">
                      {layout.deviceWidth} × {layout.deviceHeight}
                      {ui.pxUnit} ({layout.deviceX}, {layout.deviceY})
                    </code>
                  </td>
                </tr>
                <tr>
                  <td>{ui.rowScreenViewport}</td>
                  <td>
                    <code className="output" dir="ltr">
                      {layout.screenWidth} × {layout.screenHeight}
                      {ui.pxUnit}
                    </code>
                  </td>
                </tr>
                <tr>
                  <td>{ui.rowExportOutput}</td>
                  <td>
                    <code className="output" dir="ltr">
                      {layout.exportWidth} × {layout.exportHeight}
                      {ui.pxUnit} ({layout.effectiveScale}
                      {ui.timesUnit})
                    </code>
                  </td>
                </tr>
                <tr>
                  <td>{ui.rowFilename}</td>
                  <td>
                    <code className="output" dir="ltr">
                      {outputFilename}
                    </code>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="meta">{ui.privacyNote}</p>
        </div>
      </div>

      {/* RIGHT CONTROLS: Frames, URL/Caption, Backdrop, Studio, Export */}
      <div className="stack">
        {/* 1. Device & Window Frame */}
        <div className="panel stack">
          <strong className="row" style={{ gap: '0.45rem' }}>
            <IconDeviceDesktop size={18} aria-hidden />
            {ui.frameHeading}
          </strong>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
              gap: '0.5rem',
            }}
          >
            {FRAME_PRESETS.map((f) => {
              const active = settings.frame === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => updateSetting('frame', f.id)}
                  style={{ justifyContent: 'flex-start', textAlign: 'start' }}
                >
                  {f.id === 'phone' ? (
                    <IconDeviceMobile size={16} aria-hidden />
                  ) : (
                    <IconDeviceDesktop size={16} aria-hidden />
                  )}
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {frameLabel(f.id)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Browser Bar & Caption */}
        <div className="panel stack">
          <strong className="row" style={{ gap: '0.45rem' }}>
            <IconTypography size={18} aria-hidden />
            {ui.textHeading}
          </strong>
          {isBrowserFrame(settings.frame) && (
            <label className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta">{ui.urlLabel}</span>
              <input
                type="text"
                dir="ltr"
                maxLength={MAX_URL_LENGTH}
                placeholder={ui.urlPlaceholder}
                value={settings.urlText}
                onChange={(e) => updateSetting('urlText', e.target.value)}
              />
            </label>
          )}
          <label className="stack" style={{ gap: '0.3rem' }}>
            <span className="meta">{ui.headlineLabel}</span>
            <input
              type="text"
              maxLength={MAX_HEADLINE_LENGTH}
              placeholder={ui.headlinePlaceholder}
              value={settings.headlineText}
              onChange={(e) => updateSetting('headlineText', e.target.value)}
            />
          </label>
          <label className="stack" style={{ gap: '0.3rem' }}>
            <span className="meta">{ui.badgeLabel}</span>
            <input
              type="text"
              maxLength={MAX_BADGE_LENGTH}
              placeholder={ui.badgePlaceholder}
              value={settings.badgeText}
              onChange={(e) => updateSetting('badgeText', e.target.value)}
            />
          </label>
        </div>

        {/* 3. Canvas Ratio & Backdrop */}
        <div className="panel stack">
          <strong className="row" style={{ gap: '0.45rem' }}>
            <IconPalette size={18} aria-hidden />
            {ui.backdropHeading}
          </strong>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.aspectLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {ASPECT_PRESETS.map((a) => {
                const active = settings.aspect === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => updateSetting('aspect', a.id)}
                  >
                    {aspectLabel(a.id)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.backdropModeLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {(['gradient', 'solid', 'transparent'] as const).map((mode: BackdropMode) => {
                const active = settings.backdropMode === mode;
                const label =
                  mode === 'gradient'
                    ? ui.modeGradient
                    : mode === 'solid'
                      ? ui.modeSolid
                      : ui.modeTransparent;
                return (
                  <button
                    key={mode}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => updateSetting('backdropMode', mode)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {settings.backdropMode === 'gradient' && (
            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta">{ui.gradientLabel}</span>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                  gap: '0.45rem',
                }}
              >
                {GRADIENT_PRESETS.map((g) => {
                  const active = settings.gradientId === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      className={active ? 'btn primary' : 'btn'}
                      aria-pressed={active}
                      onClick={() => updateSetting('gradientId', g.id)}
                      style={{ justifyContent: 'flex-start', gap: '0.45rem', padding: '0.45rem 0.6rem' }}
                    >
                      <span
                        aria-hidden
                        style={{
                          width: '18px',
                          height: '18px',
                          borderRadius: '6px',
                          background: g.cssPreview,
                          border: '1px solid rgba(255,255,255,0.45)',
                          flexShrink: 0,
                        }}
                      />
                      <span>{gradientLabel(g.id)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {settings.backdropMode === 'solid' && (
            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.solidColorLabel}</span>
              <div className="row" style={{ gap: '0.5rem' }}>
                <input
                  type="color"
                  aria-label={ui.solidColorLabel}
                  value={resolvedSolidHex}
                  onChange={(e) => {
                    setSolidHexInput(e.target.value.toUpperCase());
                    updateSetting('solidHex', e.target.value.toUpperCase());
                  }}
                  style={{ width: '48px', height: '38px', padding: '2px', flexShrink: 0 }}
                />
                <input
                  type="text"
                  dir="ltr"
                  maxLength={7}
                  placeholder={ui.solidHexPlaceholder}
                  value={solidHexInput}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSolidHexInput(next);
                    if (isValidHexColor(next)) {
                      updateSetting('solidHex', normalizeHexColor(next));
                    }
                  }}
                />
              </div>
              {!solidHexValid && (
                <span role="alert" style={{ color: '#dc2626', fontSize: '0.85rem' }}>
                  {ui.hexInvalidError}
                </span>
              )}
            </div>
          )}
        </div>

        {/* 4. Studio Styling */}
        <div className="panel stack">
          <strong className="row" style={{ gap: '0.45rem' }}>
            <IconAdjustments size={18} aria-hidden />
            {ui.styleHeading}
          </strong>
          <div className="pair" style={{ gap: '0.75rem' }}>
            <Range
              label={ui.paddingLabel}
              value={settings.paddingPct}
              min={MIN_PADDING_PCT}
              max={MAX_PADDING_PCT}
              unit={ui.percentUnit}
              onChange={(v) => updateSetting('paddingPct', v)}
            />
            <Range
              label={ui.radiusLabel}
              value={settings.radiusPx}
              min={MIN_RADIUS_PX}
              max={MAX_RADIUS_PX}
              unit={ui.pxUnit}
              onChange={(v) => updateSetting('radiusPx', v)}
            />
            <Range
              label={ui.shadowLabel}
              value={settings.shadowPct}
              min={MIN_SHADOW_PCT}
              max={MAX_SHADOW_PCT}
              unit={ui.percentUnit}
              onChange={(v) => updateSetting('shadowPct', v)}
            />
            <Range
              label={ui.scaleLabel}
              value={settings.scalePct}
              min={MIN_SCALE_PCT}
              max={MAX_SCALE_PCT}
              unit={ui.percentUnit}
              onChange={(v) => updateSetting('scalePct', v)}
            />
            <Range
              label={ui.tiltLabel}
              value={settings.tiltDeg}
              min={MIN_TILT_DEG}
              max={MAX_TILT_DEG}
              unit={ui.degUnit}
              onChange={(v) => updateSetting('tiltDeg', v)}
            />
            <Range
              label={ui.offsetXLabel}
              value={settings.offsetXPct}
              min={MIN_OFFSET_PCT}
              max={MAX_OFFSET_PCT}
              unit={ui.percentUnit}
              onChange={(v) => updateSetting('offsetXPct', v)}
            />
            <Range
              label={ui.offsetYLabel}
              value={settings.offsetYPct}
              min={MIN_OFFSET_PCT}
              max={MAX_OFFSET_PCT}
              unit={ui.percentUnit}
              onChange={(v) => updateSetting('offsetYPct', v)}
            />
          </div>
          {settings.backdropMode !== 'transparent' && (
            <label className="row" style={{ gap: '0.5rem', cursor: 'pointer', justifyContent: 'flex-start' }}>
              <input
                type="checkbox"
                checked={settings.grainEnabled}
                onChange={(e) => updateSetting('grainEnabled', e.target.checked)}
              />
              <span>{ui.grainToggleLabel}</span>
            </label>
          )}
        </div>

        {/* 5. Export & Clipboard */}
        <div className="panel stack">
          <strong className="row" style={{ gap: '0.45rem' }}>
            <IconDownload size={18} aria-hidden />
            {ui.exportHeading}
          </strong>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.exportScaleLabel}</span>
            <div className="actions" style={{ gap: '0.4rem' }}>
              {EXPORT_SCALES.map((sc) => {
                const active = settings.exportScale === sc;
                return (
                  <button
                    key={sc}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => updateSetting('exportScale', sc)}
                  >
                    {scaleLabel(sc)}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="stack" style={{ gap: '0.3rem' }}>
            <span className="meta">{ui.formatLabel}</span>
            <select
              value={settings.exportFormat}
              onChange={(e) => updateSetting('exportFormat', e.target.value as ExportFormat)}
            >
              {EXPORT_FORMATS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {formatLabel(fmt)}
                </option>
              ))}
            </select>
          </label>

          {settings.exportFormat !== 'image/png' && (
            <Range
              label={ui.qualityLabel}
              value={settings.qualityPct}
              min={MIN_QUALITY_PCT}
              max={MAX_QUALITY_PCT}
              unit={ui.percentUnit}
              onChange={(v) => updateSetting('qualityPct', v)}
            />
          )}

          {settings.backdropMode === 'transparent' && settings.exportFormat === 'image/jpeg' && (
            <p className="meta" role="status">
              {ui.jpegTransparencyNotice}
            </p>
          )}

          {layout.wasCapped && (
            <p className="meta" role="status">
              {ui.scaleCappedNotice}
            </p>
          )}

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn primary" onClick={handleDownload}>
              <IconDownload size={18} aria-hidden />
              {ui.downloadButton}
            </button>
            <button type="button" className="btn" onClick={handleCopyImage}>
              {copySuccess ? (
                <IconCheck size={18} aria-hidden />
              ) : (
                <IconCopy size={18} aria-hidden />
              )}
              {copySuccess ? ui.copiedImageStatus : ui.copyImageButton}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
