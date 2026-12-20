import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconCheck,
  IconClipboard,
  IconCode,
  IconCopy,
  IconDownload,
  IconPhotoUp,
  IconRestore,
  IconShieldCheck,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  ACCEPTED_EXTENSIONS,
  ACCEPTED_IMAGE_MIMES,
  ASPECT_PRESETS,
  buildExportFilename,
  CHROME_STYLES,
  CHROME_THEMES,
  computeBeautifierLayout,
  DEFAULT_CUSTOM_ANGLE,
  DEFAULT_CUSTOM_END,
  DEFAULT_CUSTOM_START,
  DEFAULT_NOISE,
  DEFAULT_OUTER_RADIUS,
  DEFAULT_PADDING,
  DEFAULT_QUALITY_PCT,
  DEFAULT_SHADOW_ELEVATION,
  DEFAULT_SHADOW_SOFTNESS,
  DEFAULT_WINDOW_RADIUS,
  EXPORT_FORMATS,
  EXPORT_SCALES,
  formatByteSize,
  getAutoWatermarkColor,
  getGradientEndpoints,
  getGradientPresetById,
  GRADIENT_PRESETS,
  isLosslessExport,
  isValidHexColor,
  MAX_NOISE,
  MAX_OUTER_RADIUS,
  MAX_PADDING,
  MAX_QUALITY_PCT,
  MAX_SHADOW_ELEVATION,
  MAX_SHADOW_SOFTNESS,
  MAX_TITLE_LENGTH,
  MAX_WATERMARK_LENGTH,
  MAX_WINDOW_RADIUS,
  MIN_NOISE,
  MIN_OUTER_RADIUS,
  MIN_PADDING,
  MIN_QUALITY_PCT,
  MIN_SHADOW_ELEVATION,
  MIN_SHADOW_SOFTNESS,
  MIN_WINDOW_RADIUS,
  normalizeHexColor,
  SAMPLE_HEIGHT,
  SAMPLE_IMAGE_NAME,
  SAMPLE_WIDTH,
  validateImageFileMeta,
  type AspectPresetId,
  type BackdropMode,
  type BeautifierLayout,
  type ChromeStyle,
  type ChromeTheme,
  type ExportFormat,
  type ExportScale,
  type GradientPresetId,
} from './canvas';

type SourceImage = {
  name: string;
  width: number;
  height: number;
  image: HTMLCanvasElement | HTMLImageElement;
  isSample: boolean;
  objectUrl: string;
};

type CodeToken = {
  text: string;
  color: string;
};

const CHECKERBOARD_STYLE = {
  backgroundImage:
    'linear-gradient(45deg, rgba(148,163,184,0.2) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.2) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.2) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.2) 75%)',
  backgroundSize: '20px 20px',
  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
} as const;

const FLATTEN_JPEG_HEX = '#1E1F29';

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

function createNoiseTile(size: number): HTMLCanvasElement | null {
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const ctx = tile.getContext('2d');
  if (!ctx) return null;
  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;
  let seed = 0x9e3779b9;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = seed >>> 24;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);
  return tile;
}

/**
 * Draws a crisp dark-mode code editor screenshot (1200 x 760) procedurally so users can
 * experiment with gradients, shadows, and window frames immediately.
 */
function createSampleCodeWindowCanvas(): HTMLCanvasElement {
  const w = SAMPLE_WIDTH;
  const h = SAMPLE_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const sidebarW = 246;
  const tabBarH = 44;
  const statusBarH = 32;

  // Base background
  ctx.fillStyle = '#0F111A';
  ctx.fillRect(0, 0, w, h);

  // Subtle ambient glow inside code area
  const glow = ctx.createRadialGradient(w * 0.72, h * 0.3, 40, w * 0.72, h * 0.3, 540);
  glow.addColorStop(0, 'rgba(99, 102, 241, 0.14)');
  glow.addColorStop(0.55, 'rgba(56, 189, 248, 0.05)');
  glow.addColorStop(1, 'rgba(15, 17, 26, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sidebarW, tabBarH, w - sidebarW, h - tabBarH - statusBarH);

  // Sidebar
  ctx.fillStyle = '#141724';
  ctx.fillRect(0, 0, sidebarW, h - statusBarH);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.fillRect(sidebarW, 0, 1, h - statusBarH);

  // Sidebar project title
  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  ctx.fillStyle = '#64748B';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('LUMI-STUDIO', 22, 26);

  const treeItems: readonly { label: string; indent: number; active: boolean; dot: string }[] = [
    { label: 'src', indent: 0, active: false, dot: '#64748B' },
    { label: 'canvas.ts', indent: 1, active: true, dot: '#38BDF8' },
    { label: 'App.tsx', indent: 1, active: false, dot: '#60A5FA' },
    { label: 'meta.ts', indent: 1, active: false, dot: '#38BDF8' },
    { label: 'locales', indent: 1, active: false, dot: '#64748B' },
    { label: 'en.json', indent: 2, active: false, dot: '#FBBF24' },
    { label: 'vi.json', indent: 2, active: false, dot: '#FBBF24' },
    { label: 'tests', indent: 0, active: false, dot: '#64748B' },
    { label: 'canvas.test.ts', indent: 1, active: false, dot: '#34D399' },
    { label: 'package.json', indent: 0, active: false, dot: '#FBBF24' },
  ];

  treeItems.forEach((item, idx) => {
    const y = 66 + idx * 34;
    if (item.active) {
      ctx.fillStyle = 'rgba(99, 102, 241, 0.18)';
      ctx.fillRect(0, y - 15, sidebarW, 30);
      ctx.fillStyle = '#818CF8';
      ctx.fillRect(0, y - 15, 3, 30);
    }
    const x = 22 + item.indent * 18;
    ctx.fillStyle = item.dot;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = item.active
      ? '600 14px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
      : '400 14px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.fillStyle = item.active ? '#E2E8F0' : '#94A3B8';
    ctx.fillText(item.label, x + 14, y);
  });

  // Top tab bar
  ctx.fillStyle = '#121521';
  ctx.fillRect(sidebarW + 1, 0, w - sidebarW - 1, tabBarH);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.fillRect(sidebarW + 1, tabBarH - 1, w - sidebarW - 1, 1);

  // Active tab
  ctx.fillStyle = '#0F111A';
  ctx.fillRect(sidebarW + 1, 0, 178, tabBarH);
  ctx.fillStyle = '#818CF8';
  ctx.fillRect(sidebarW + 1, 0, 178, 2.5);
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(sidebarW + 24, tabBarH / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '500 14px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  ctx.fillStyle = '#F1F5F9';
  ctx.fillText('canvas.ts', sidebarW + 38, tabBarH / 2);

  // Inactive tab
  ctx.fillStyle = '#64748B';
  ctx.fillText('App.tsx', sidebarW + 206, tabBarH / 2);
  ctx.fillText('canvas.test.ts', sidebarW + 306, tabBarH / 2);

  // Syntax colors
  const cKw = '#C792EA';
  const cFn = '#82AAFF';
  const cType = '#FFCB6B';
  const cId = '#EEFFFF';
  const cProp = '#89DDFF';
  const cNum = '#F78C6C';
  const cStr = '#C3E88D';
  const cCom = '#5C6773';
  const cPunct = '#94A3B8';

  const codeLines: readonly (readonly CodeToken[])[] = [
    [{ text: '// Pure layout geometry — zero DOM imports', color: cCom }],
    [
      { text: 'export type ', color: cKw },
      { text: 'FrameRect', color: cType },
      { text: ' = { ', color: cPunct },
      { text: 'x', color: cId },
      { text: ': ', color: cProp },
      { text: 'number', color: cType },
      { text: '; ', color: cPunct },
      { text: 'y', color: cId },
      { text: ': ', color: cProp },
      { text: 'number', color: cType },
      { text: '; ', color: cPunct },
      { text: 'w', color: cId },
      { text: ': ', color: cProp },
      { text: 'number', color: cType },
      { text: '; ', color: cPunct },
      { text: 'h', color: cId },
      { text: ': ', color: cProp },
      { text: 'number', color: cType },
      { text: ' };', color: cPunct },
    ],
    [],
    [
      { text: 'export function ', color: cKw },
      { text: 'composeFrame', color: cFn },
      { text: '(', color: cPunct },
    ],
    [
      { text: '  src', color: cId },
      { text: ': ', color: cProp },
      { text: 'FrameSize', color: cType },
      { text: ',', color: cPunct },
    ],
    [
      { text: '  padding', color: cId },
      { text: ' = ', color: cProp },
      { text: '64', color: cNum },
      { text: ',', color: cPunct },
    ],
    [
      { text: '  scale', color: cId },
      { text: ': ', color: cProp },
      { text: '1', color: cNum },
      { text: ' | ', color: cProp },
      { text: '2', color: cNum },
      { text: ' = ', color: cProp },
      { text: '2', color: cNum },
      { text: ',', color: cPunct },
    ],
    [
      { text: '): ', color: cPunct },
      { text: 'OutputPlan', color: cType },
      { text: ' {', color: cPunct },
    ],
    [
      { text: '  const ', color: cKw },
      { text: 'chromeHeight', color: cId },
      { text: ' = ', color: cProp },
      { text: '40', color: cNum },
      { text: ';', color: cPunct },
    ],
    [
      { text: '  const ', color: cKw },
      { text: 'baseWidth', color: cId },
      { text: ' = src.width + padding * ', color: cPunct },
      { text: '2', color: cNum },
      { text: ';', color: cPunct },
    ],
    [
      { text: '  const ', color: cKw },
      { text: 'baseHeight', color: cId },
      { text: ' = src.height + chromeHeight + padding * ', color: cPunct },
      { text: '2', color: cNum },
      { text: ';', color: cPunct },
    ],
    [],
    [
      { text: '  return ', color: cKw },
      { text: '{', color: cPunct },
    ],
    [
      { text: '    label', color: cId },
      { text: ': ', color: cProp },
      { text: "'retina-png'", color: cStr },
      { text: ',', color: cPunct },
    ],
    [
      { text: '    outputWidth', color: cId },
      { text: ': baseWidth * scale,', color: cPunct },
    ],
    [
      { text: '    outputHeight', color: cId },
      { text: ': baseHeight * scale,', color: cPunct },
    ],
    [
      { text: '    shadow', color: cId },
      { text: ': { ', color: cPunct },
      { text: 'blur', color: cId },
      { text: ': ', color: cProp },
      { text: '54', color: cNum },
      { text: ', ', color: cPunct },
      { text: 'offsetY', color: cId },
      { text: ': ', color: cProp },
      { text: '20', color: cNum },
      { text: ' },', color: cPunct },
    ],
    [
      { text: '    imageRect', color: cId },
      { text: ': { x: padding, y: padding + chromeHeight, ...src },', color: cPunct },
    ],
    [{ text: '  };', color: cPunct }],
    [{ text: '}', color: cPunct }],
  ];

  const startY = 82;
  const lineH = 30.5;
  const gutterX = sidebarW + 46;
  const codeX = sidebarW + 76;

  // Highlight active line (line 14)
  const activeIdx = 13;
  ctx.fillStyle = 'rgba(99, 102, 241, 0.11)';
  ctx.fillRect(sidebarW + 1, startY + activeIdx * lineH - lineH / 2, w - sidebarW - 1, lineH);
  ctx.fillStyle = 'rgba(129, 140, 248, 0.65)';
  ctx.fillRect(sidebarW + 1, startY + activeIdx * lineH - lineH / 2, 3, lineH);

  ctx.font = '500 18.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  ctx.textBaseline = 'middle';

  codeLines.forEach((tokens, idx) => {
    const y = startY + idx * lineH;
    // Line number
    ctx.textAlign = 'right';
    ctx.fillStyle = idx === activeIdx ? '#94A3B8' : '#3B4252';
    ctx.fillText(String(idx + 1).padStart(2, ' '), gutterX, y);

    // Tokens
    ctx.textAlign = 'left';
    let cursorX = codeX;
    for (const token of tokens) {
      ctx.fillStyle = token.color;
      ctx.fillText(token.text, cursorX, y);
      cursorX += ctx.measureText(token.text).width;
    }

    if (idx === activeIdx) {
      ctx.fillStyle = '#818CF8';
      ctx.fillRect(cursorX + 2, y - 10, 2.5, 20);
    }
  });

  // Subtle status bar at bottom
  ctx.fillStyle = '#141724';
  ctx.fillRect(0, h - statusBarH, w, statusBarH);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.fillRect(0, h - statusBarH, w, 1);

  ctx.font = '500 12.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  ctx.fillStyle = '#64748B';
  ctx.textAlign = 'left';
  ctx.fillText('main  ·  0 errors  ·  0 warnings', 20, h - statusBarH / 2);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('TypeScript 5.8    UTF-8    Ln 14, Col 24    Spaces: 2', w - 20, h - statusBarH / 2);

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

type RenderBeautifierParams = {
  canvas: HTMLCanvasElement;
  source: SourceImage;
  layout: BeautifierLayout;
  renderScale: number;
  backdropMode: BackdropMode;
  customStartHex: string;
  customEndHex: string;
  customAngleDeg: number;
  chromeTheme: ChromeTheme;
  chromeTitle: string;
  chromeUrl: string;
  noisePct: number;
  watermarkText: string;
  noiseTile: HTMLCanvasElement | null;
  flattenForJpeg: boolean;
};

function renderBeautifiedCanvas(params: RenderBeautifierParams): void {
  const {
    canvas,
    source,
    layout,
    renderScale,
    backdropMode,
    customStartHex,
    customEndHex,
    customAngleDeg,
    chromeTheme,
    chromeTitle,
    chromeUrl,
    noisePct,
    watermarkText,
    noiseTile,
    flattenForJpeg,
  } = params;

  const targetW = Math.max(1, Math.round(layout.baseWidth * renderScale));
  const targetH = Math.max(1, Math.round(layout.baseHeight * renderScale));
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, targetW, targetH);
  ctx.save();
  ctx.scale(renderScale, renderScale);

  const w = layout.baseWidth;
  const h = layout.baseHeight;

  // For JPEG, flatten any alpha areas outside rounded corners or transparent backdrop
  if (flattenForJpeg) {
    ctx.fillStyle = FLATTEN_JPEG_HEX;
    ctx.fillRect(0, 0, w, h);
  }

  // Outer rounded clip
  ctx.save();
  drawRoundedRectPath(ctx, 0, 0, w, h, layout.outerRadius);
  ctx.clip();

  // Backdrop gradient
  if (backdropMode === 'transparent') {
    if (flattenForJpeg) {
      ctx.fillStyle = FLATTEN_JPEG_HEX;
      ctx.fillRect(0, 0, w, h);
    }
  } else if (backdropMode === 'custom') {
    const pts = getGradientEndpoints(w, h, customAngleDeg);
    const grad = ctx.createLinearGradient(pts.x0, pts.y0, pts.x1, pts.y1);
    grad.addColorStop(0, customStartHex);
    grad.addColorStop(1, customEndHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  } else {
    const preset = getGradientPresetById(backdropMode);
    if (preset.isTransparent) {
      if (flattenForJpeg) {
        ctx.fillStyle = FLATTEN_JPEG_HEX;
        ctx.fillRect(0, 0, w, h);
      }
    } else {
      const pts = getGradientEndpoints(w, h, preset.angleDeg);
      const grad = ctx.createLinearGradient(pts.x0, pts.y0, pts.x1, pts.y1);
      for (const stop of preset.stops) {
        grad.addColorStop(stop.offset, stop.color);
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }
  }

  // Subtle top-left specular sheen on non-transparent gradients
  if (backdropMode !== 'transparent') {
    const sheen = ctx.createRadialGradient(w * 0.22, h * 0.16, 10, w * 0.22, h * 0.16, Math.max(w, h) * 0.65);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);
  }

  // Optional subtle noise grain texture over the backdrop
  if (noisePct > 0 && noiseTile && backdropMode !== 'transparent') {
    const pattern = ctx.createPattern(noiseTile, 'repeat');
    if (pattern) {
      ctx.save();
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = (noisePct / 100) * 0.22;
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  const shadowRect = layout.chromeStyle === 'glass' ? layout.glassRect : layout.frameRect;
  const shadowRadius =
    layout.chromeStyle === 'glass'
      ? Math.min(layout.windowRadius + layout.glassBezel * 0.7, Math.min(shadowRect.w, shadowRect.h) / 2)
      : layout.windowRadius;

  // Two-stage realistic drop shadow
  if (layout.shadow.blur > 0 || layout.shadow.offsetY > 0) {
    ctx.save();
    drawRoundedRectPath(ctx, shadowRect.x, shadowRect.y, shadowRect.w, shadowRect.h, shadowRadius);
    ctx.shadowColor = `rgba(9, 12, 24, ${layout.shadow.ambientAlpha})`;
    ctx.shadowBlur = layout.shadow.blur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = layout.shadow.offsetY;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
    ctx.fill();

    // Tighter contact shadow directly under the frame
    ctx.shadowColor = `rgba(9, 12, 24, ${layout.shadow.contactAlpha})`;
    ctx.shadowBlur = layout.shadow.contactBlur;
    ctx.shadowOffsetY = layout.shadow.contactOffsetY;
    ctx.fill();
    ctx.restore();
  }

  // Soft frosted glass outer bezel
  if (layout.chromeStyle === 'glass') {
    const gr = layout.glassRect;
    const glassBg = chromeTheme === 'dark' ? 'rgba(18, 20, 32, 0.34)' : 'rgba(255, 255, 255, 0.38)';
    const glassEdge = chromeTheme === 'dark' ? 'rgba(255, 255, 255, 0.26)' : 'rgba(255, 255, 255, 0.72)';

    ctx.save();
    drawRoundedRectPath(ctx, gr.x, gr.y, gr.w, gr.h, shadowRadius);
    ctx.fillStyle = glassBg;
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = glassEdge;
    ctx.stroke();
    ctx.restore();
  }

  // Clip full window frame (header + screenshot)
  const fr = layout.frameRect;
  ctx.save();
  drawRoundedRectPath(ctx, fr.x, fr.y, fr.w, fr.h, layout.windowRadius);
  ctx.clip();

  const isDarkChrome = chromeTheme === 'dark';

  // macOS Traffic Lights header bar
  if (layout.chromeStyle === 'macos') {
    const hr = layout.headerRect;
    ctx.fillStyle = isDarkChrome ? '#1E202B' : '#F3F4F6';
    ctx.fillRect(hr.x, hr.y, hr.w, hr.h);

    ctx.fillStyle = isDarkChrome ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.09)';
    ctx.fillRect(hr.x, hr.y + hr.h - 1, hr.w, 1);

    const cy = hr.y + hr.h / 2;
    const dotColors: readonly string[] = ['#FF5F56', '#FFBD2E', '#27C93F'];
    dotColors.forEach((hex, idx) => {
      ctx.fillStyle = hex;
      ctx.beginPath();
      ctx.arc(hr.x + 20 + idx * 20, cy, 6, 0, Math.PI * 2);
      ctx.fill();
    });

    const trimmedTitle = chromeTitle.trim();
    if (trimmedTitle.length > 0) {
      ctx.font = '500 13px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.fillStyle = isDarkChrome ? 'rgba(226,232,240,0.78)' : 'rgba(51,65,85,0.82)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(trimmedTitle, hr.x + hr.w / 2, cy, Math.max(80, hr.w - 170));
    }
  }

  // Minimal Browser Bar with dots + URL pill
  if (layout.chromeStyle === 'browser') {
    const hr = layout.headerRect;
    ctx.fillStyle = isDarkChrome ? '#1B1E29' : '#F1F5F9';
    ctx.fillRect(hr.x, hr.y, hr.w, hr.h);

    ctx.fillStyle = isDarkChrome ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.09)';
    ctx.fillRect(hr.x, hr.y + hr.h - 1, hr.w, 1);

    const cy = hr.y + hr.h / 2;
    const dotColors: readonly string[] = ['#FF5F56', '#FFBD2E', '#27C93F'];
    dotColors.forEach((hex, idx) => {
      ctx.fillStyle = isDarkChrome ? 'rgba(148,163,184,0.45)' : hex;
      ctx.beginPath();
      ctx.arc(hr.x + 20 + idx * 18, cy, 5.2, 0, Math.PI * 2);
      ctx.fill();
    });

    const pillW = Math.min(Math.max(160, hr.w * 0.54), hr.w - 168);
    const pillH = 26;
    const pillX = hr.x + (hr.w - pillW) / 2;
    const pillY = cy - pillH / 2;
    drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fillStyle = isDarkChrome ? 'rgba(15,17,26,0.72)' : '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = isDarkChrome ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const trimmedUrl = chromeUrl.trim();
    if (trimmedUrl.length > 0) {
      ctx.font = '500 12.5px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.fillStyle = isDarkChrome ? 'rgba(226,232,240,0.82)' : 'rgba(51,65,85,0.82)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(trimmedUrl, pillX + pillW / 2, cy, Math.max(60, pillW - 28));
    }
  }

  // Draw the screenshot image crisp and sharp
  const ir = layout.imageRect;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source.image, ir.x, ir.y, ir.w, ir.h);

  ctx.restore(); // end window frame clip

  // Crisp subtle hairline border around window frame
  ctx.save();
  drawRoundedRectPath(ctx, fr.x + 0.5, fr.y + 0.5, fr.w - 1, fr.h - 1, layout.windowRadius);
  ctx.lineWidth = 1;
  ctx.strokeStyle =
    layout.chromeStyle === 'glass'
      ? 'rgba(255,255,255,0.18)'
      : isDarkChrome
        ? 'rgba(255,255,255,0.16)'
        : 'rgba(15,23,42,0.14)';
  ctx.stroke();
  ctx.restore();

  // Optional corner watermark label
  const trimmedWatermark = watermarkText.trim();
  if (trimmedWatermark.length > 0) {
    ctx.save();
    ctx.font = `600 ${layout.watermark.fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.fillStyle = getAutoWatermarkColor(backdropMode, customStartHex, customEndHex);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(trimmedWatermark, layout.watermark.x, layout.watermark.y);
    ctx.restore();
  }

  ctx.restore(); // end outer clip
  ctx.restore(); // end renderScale
}

export default function App({ ui, common }: AppProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const noiseTileRef = useRef<HTMLCanvasElement | null>(null);

  const [source, setSource] = useState<SourceImage | null>(null);
  const [dragOver, setDragOver] = useState<boolean>(false);
  const [fileError, setFileError] = useState<string>('');
  const [pasteNotice, setPasteNotice] = useState<boolean>(false);
  const [exportError, setExportError] = useState<string>('');
  const [copyState, setCopyState] = useState<'idle' | 'copying' | 'copied' | 'error'>('idle');
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [estFileBytes, setEstFileBytes] = useState<number>(0);

  // Backdrop state
  const [backdropMode, setBackdropMode] = useState<BackdropMode>('midnight-indigo');
  const [customStartInput, setCustomStartInput] = useState<string>(DEFAULT_CUSTOM_START);
  const [customEndInput, setCustomEndInput] = useState<string>(DEFAULT_CUSTOM_END);
  const [customAngleDeg, setCustomAngleDeg] = useState<number>(DEFAULT_CUSTOM_ANGLE);

  // Chrome state
  const [chromeStyle, setChromeStyle] = useState<ChromeStyle>('macos');
  const [chromeTheme, setChromeTheme] = useState<ChromeTheme>('dark');
  const [chromeTitle, setChromeTitle] = useState<string>('canvas.ts — lumi-studio');
  const [chromeUrl, setChromeUrl] = useState<string>('https://runlumi.app/webapps');

  // Aspect & polish state
  const [aspectId, setAspectId] = useState<AspectPresetId>('auto');
  const [padding, setPadding] = useState<number>(DEFAULT_PADDING);
  const [windowRadius, setWindowRadius] = useState<number>(DEFAULT_WINDOW_RADIUS);
  const [outerRadius, setOuterRadius] = useState<number>(DEFAULT_OUTER_RADIUS);
  const [shadowSoftness, setShadowSoftness] = useState<number>(DEFAULT_SHADOW_SOFTNESS);
  const [shadowElevation, setShadowElevation] = useState<number>(DEFAULT_SHADOW_ELEVATION);
  const [noisePct, setNoisePct] = useState<number>(DEFAULT_NOISE);
  const [watermarkText, setWatermarkText] = useState<string>('');

  // Export state
  const [scale, setScale] = useState<ExportScale>(2);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('image/png');
  const [qualityPct, setQualityPct] = useState<number>(DEFAULT_QUALITY_PCT);

  const customStartValid = isValidHexColor(customStartInput);
  const customEndValid = isValidHexColor(customEndInput);
  const customStartHex = useMemo(
    () => normalizeHexColor(customStartInput, DEFAULT_CUSTOM_START),
    [customStartInput],
  );
  const customEndHex = useMemo(
    () => normalizeHexColor(customEndInput, DEFAULT_CUSTOM_END),
    [customEndInput],
  );

  const loadSample = useCallback(() => {
    setFileError('');
    setExportError('');
    setPasteNotice(false);
    const sampleCanvas = createSampleCodeWindowCanvas();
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
  }, []);

  useEffect(() => {
    noiseTileRef.current = createNoiseTile(160);
    loadSample();
  }, [loadSample]);

  useEffect(() => {
    return () => {
      if (source?.objectUrl) URL.revokeObjectURL(source.objectUrl);
    };
  }, [source?.objectUrl]);

  useEffect(() => {
    if (!pasteNotice) return;
    const id = window.setTimeout(() => setPasteNotice(false), 3000);
    return () => window.clearTimeout(id);
  }, [pasteNotice]);

  useEffect(() => {
    if (copyState !== 'copied') return;
    const id = window.setTimeout(() => setCopyState('idle'), 2400);
    return () => window.clearTimeout(id);
  }, [copyState]);

  const handleFile = useCallback(
    async (file: File, fromPaste = false) => {
      setFileError('');
      setExportError('');
      const meta = validateImageFileMeta(file.name || 'pasted-screenshot.png', file.type, file.size);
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
            name: file.name || 'pasted-screenshot.png',
            width: loaded.img.naturalWidth || SAMPLE_WIDTH,
            height: loaded.img.naturalHeight || SAMPLE_HEIGHT,
            image: loaded.img,
            isSample: false,
            objectUrl: loaded.objectUrl,
          };
        });
        if (fromPaste) setPasteNotice(true);
      } catch {
        setFileError(ui.errorImageDecode);
      }
    },
    [ui.errorFileEmpty, ui.errorFileTooLarge, ui.errorFileType, ui.errorImageDecode],
  );

  // Global clipboard paste support (Ctrl+V / Cmd+V)
  useEffect(() => {
    const onPaste = (event: ClipboardEvent): void => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase() ?? '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      const items = event.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            event.preventDefault();
            void handleFile(blob, true);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleFile]);

  const handleResetAll = useCallback(() => {
    setBackdropMode('midnight-indigo');
    setCustomStartInput(DEFAULT_CUSTOM_START);
    setCustomEndInput(DEFAULT_CUSTOM_END);
    setCustomAngleDeg(DEFAULT_CUSTOM_ANGLE);
    setChromeStyle('macos');
    setChromeTheme('dark');
    setChromeTitle('canvas.ts — lumi-studio');
    setChromeUrl('https://runlumi.app/webapps');
    setAspectId('auto');
    setPadding(DEFAULT_PADDING);
    setWindowRadius(DEFAULT_WINDOW_RADIUS);
    setOuterRadius(DEFAULT_OUTER_RADIUS);
    setShadowSoftness(DEFAULT_SHADOW_SOFTNESS);
    setShadowElevation(DEFAULT_SHADOW_ELEVATION);
    setNoisePct(DEFAULT_NOISE);
    setWatermarkText('');
    setScale(2);
    setExportFormat('image/png');
    setQualityPct(DEFAULT_QUALITY_PCT);
    setExportError('');
    setCopyState('idle');
  }, []);

  const layout = useMemo(
    () =>
      computeBeautifierLayout({
        sourceWidth: source?.width ?? SAMPLE_WIDTH,
        sourceHeight: source?.height ?? SAMPLE_HEIGHT,
        aspectId,
        chromeStyle,
        padding,
        windowRadius,
        outerRadius,
        shadowSoftness,
        shadowElevation,
        scale,
      }),
    [
      source?.width,
      source?.height,
      aspectId,
      chromeStyle,
      padding,
      windowRadius,
      outerRadius,
      shadowSoftness,
      shadowElevation,
      scale,
    ],
  );

  const exportFilename = useMemo(
    () => buildExportFilename(source?.name ?? SAMPLE_IMAGE_NAME, aspectId, scale, exportFormat),
    [source?.name, aspectId, scale, exportFormat],
  );

  const hasAlphaOutput = backdropMode === 'transparent' || outerRadius > 0;

  // Render live preview smoothly at capped logical resolution
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !source) return;
    const maxPreviewEdge = 1280;
    const previewScale = Math.min(
      1,
      maxPreviewEdge / Math.max(layout.baseWidth, layout.baseHeight),
    );
    renderBeautifiedCanvas({
      canvas,
      source,
      layout,
      renderScale: previewScale,
      backdropMode,
      customStartHex,
      customEndHex,
      customAngleDeg,
      chromeTheme,
      chromeTitle,
      chromeUrl,
      noisePct,
      watermarkText,
      noiseTile: noiseTileRef.current,
      flattenForJpeg: exportFormat === 'image/jpeg',
    });
  }, [
    source,
    layout,
    backdropMode,
    customStartHex,
    customEndHex,
    customAngleDeg,
    chromeTheme,
    chromeTitle,
    chromeUrl,
    noisePct,
    watermarkText,
    exportFormat,
  ]);

  // Estimate exported file size debounced from preview canvas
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
            (layout.outputWidth * layout.outputHeight) /
            Math.max(1, canvas.width * canvas.height);
          setEstFileBytes(Math.round(blob.size * Math.pow(areaRatio, 0.72)));
        },
        exportFormat,
        quality,
      );
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [source, layout, exportFormat, qualityPct, backdropMode, noisePct, watermarkText]);

  const handleDownload = useCallback(() => {
    if (!source) return;
    setIsExporting(true);
    setExportError('');
    const offscreen = document.createElement('canvas');
    try {
      renderBeautifiedCanvas({
        canvas: offscreen,
        source,
        layout,
        renderScale: layout.scale,
        backdropMode,
        customStartHex,
        customEndHex,
        customAngleDeg,
        chromeTheme,
        chromeTitle,
        chromeUrl,
        noisePct,
        watermarkText,
        noiseTile: noiseTileRef.current,
        flattenForJpeg: exportFormat === 'image/jpeg',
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
    layout,
    backdropMode,
    customStartHex,
    customEndHex,
    customAngleDeg,
    chromeTheme,
    chromeTitle,
    chromeUrl,
    noisePct,
    watermarkText,
    exportFormat,
    qualityPct,
    exportFilename,
    ui.errorExport,
  ]);

  const handleCopyImage = useCallback(async () => {
    if (!source) return;
    if (
      typeof navigator === 'undefined' ||
      !navigator.clipboard?.write ||
      typeof ClipboardItem === 'undefined'
    ) {
      setCopyState('error');
      return;
    }
    setCopyState('copying');
    setExportError('');
    const offscreen = document.createElement('canvas');
    try {
      renderBeautifiedCanvas({
        canvas: offscreen,
        source,
        layout,
        renderScale: layout.scale,
        backdropMode,
        customStartHex,
        customEndHex,
        customAngleDeg,
        chromeTheme,
        chromeTitle,
        chromeUrl,
        noisePct,
        watermarkText,
        noiseTile: noiseTileRef.current,
        flattenForJpeg: false,
      });

      const pngBlob = await new Promise<Blob | null>((resolve) =>
        offscreen.toBlob((b) => resolve(b), 'image/png'),
      );
      offscreen.width = 0;
      offscreen.height = 0;
      if (!pngBlob) {
        setCopyState('error');
        return;
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
      setCopyState('copied');
    } catch {
      offscreen.width = 0;
      offscreen.height = 0;
      setCopyState('error');
    }
  }, [
    source,
    layout,
    backdropMode,
    customStartHex,
    customEndHex,
    customAngleDeg,
    chromeTheme,
    chromeTitle,
    chromeUrl,
    noisePct,
    watermarkText,
  ]);

  const gradientLabels: Record<GradientPresetId, string> = {
    'sunset-peach': ui.gradSunsetPeach,
    'midnight-indigo': ui.gradMidnightIndigo,
    'ocean-breeze': ui.gradOceanBreeze,
    'emerald-mist': ui.gradEmeraldMist,
    'graphite-minimal': ui.gradGraphiteMinimal,
    'cotton-candy': ui.gradCottonCandy,
    'warm-sand': ui.gradWarmSand,
    transparent: ui.gradTransparent,
  };

  const chromeLabels: Record<ChromeStyle, string> = {
    none: ui.chromeNone,
    macos: ui.chromeMacos,
    browser: ui.chromeBrowser,
    glass: ui.chromeGlass,
  };

  const aspectLabels: Record<AspectPresetId, { title: string; meta: string }> = {
    auto: { title: ui.aspectAuto, meta: ui.aspectAutoMeta },
    '16:9': { title: ui.aspect16x9, meta: ui.aspect16x9Meta },
    '4:3': { title: ui.aspect4x3, meta: ui.aspect4x3Meta },
    '1:1': { title: ui.aspect1x1, meta: ui.aspect1x1Meta },
    og: { title: ui.aspectOg, meta: ui.aspectOgMeta },
    '9:16': { title: ui.aspect9x16, meta: ui.aspect9x16Meta },
  };

  const formatLabels: Record<ExportFormat, string> = {
    'image/png': ui.formatPng,
    'image/jpeg': ui.formatJpeg,
    'image/webp': ui.formatWebp,
  };

  return (
    <div className="split">
      {/* Controls column */}
      <div className="stack">
        {/* Source upload + Paste */}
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
                <IconCode size={17} aria-hidden />
                {ui.loadSample}
              </button>
            </div>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconClipboard size={15} aria-hidden />
              {ui.pasteHint}
            </span>
            <span className="meta">{ui.formatsHint}</span>
          </div>
          {pasteNotice && (
            <p className="meta" role="status">
              {ui.pastedNotice}
            </p>
          )}
          {fileError && <p role="alert">{fileError}</p>}
        </div>

        {/* Gradient Backdrop */}
        <div className="panel stack">
          <h2>{ui.backdropHeading}</h2>
          <span className="meta">{ui.presetLabel}</span>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(126px, 1fr))',
              gap: 8,
            }}
          >
            {GRADIENT_PRESETS.map((preset) => {
              const active = backdropMode === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  className={active ? 'btn primary' : 'btn'}
                  onClick={() => setBackdropMode(preset.id)}
                  style={{
                    justifyContent: 'flex-start',
                    gap: 8,
                    padding: '8px 10px',
                    textAlign: 'start',
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: 6,
                      backgroundImage: preset.previewCss,
                      backgroundSize: preset.isTransparent ? '8px 8px' : 'cover',
                      backgroundPosition: preset.isTransparent
                        ? '0 0, 0 4px, 4px -4px, -4px 0'
                        : 'center',
                      border: '1px solid rgba(128,128,128,0.45)',
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ fontSize: '0.84rem', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {gradientLabels[preset.id]}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={backdropMode === 'custom'}
              className={backdropMode === 'custom' ? 'btn primary' : 'btn'}
              onClick={() => setBackdropMode('custom')}
              style={{
                justifyContent: 'flex-start',
                gap: 8,
                padding: '8px 10px',
                textAlign: 'start',
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 6,
                  background: `linear-gradient(${customAngleDeg}deg, ${customStartHex}, ${customEndHex})`,
                  border: '1px solid rgba(128,128,128,0.45)',
                  flexShrink: 0,
                }}
              />
              <span style={{ fontSize: '0.84rem' }}>{ui.gradCustom}</span>
            </button>
          </div>

          {backdropMode === 'custom' && (
            <div className="stack" style={{ gap: 10 }}>
              <div className="pair">
                <label>
                  {ui.customStartLabel}
                  <div className="row" style={{ gap: 8 }}>
                    <input
                      type="color"
                      aria-label={ui.customStartLabel}
                      value={customStartHex}
                      onChange={(e) => setCustomStartInput(e.target.value.toUpperCase())}
                      style={{ width: 44, height: 36, padding: 2, flexShrink: 0 }}
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={customStartInput}
                      onChange={(e) => setCustomStartInput(e.target.value)}
                      style={{ flex: 1, minWidth: 0 }}
                    />
                  </div>
                </label>
                <label>
                  {ui.customEndLabel}
                  <div className="row" style={{ gap: 8 }}>
                    <input
                      type="color"
                      aria-label={ui.customEndLabel}
                      value={customEndHex}
                      onChange={(e) => setCustomEndInput(e.target.value.toUpperCase())}
                      style={{ width: 44, height: 36, padding: 2, flexShrink: 0 }}
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={customEndInput}
                      onChange={(e) => setCustomEndInput(e.target.value)}
                      style={{ flex: 1, minWidth: 0 }}
                    />
                  </div>
                </label>
              </div>
              {(!customStartValid || !customEndValid) && <p role="alert">{ui.hexInvalidHint}</p>}
              <Range
                label={ui.customAngleLabel}
                min={0}
                max={360}
                step={5}
                value={customAngleDeg}
                unit={ui.degUnit}
                onChange={setCustomAngleDeg}
              />
            </div>
          )}
        </div>

        {/* Window Frame Chrome */}
        <div className="panel stack">
          <h2>{ui.chromeHeading}</h2>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {CHROME_STYLES.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={chromeStyle === item}
                className={chromeStyle === item ? 'btn primary' : 'btn'}
                onClick={() => setChromeStyle(item)}
              >
                {chromeLabels[item]}
              </button>
            ))}
          </div>

          {chromeStyle !== 'none' && (
            <>
              <div className="stack" style={{ gap: 6 }}>
                <span className="meta">{ui.chromeThemeLabel}</span>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  {CHROME_THEMES.map((theme) => (
                    <button
                      key={theme}
                      type="button"
                      aria-pressed={chromeTheme === theme}
                      className={chromeTheme === theme ? 'btn primary' : 'btn'}
                      onClick={() => setChromeTheme(theme)}
                    >
                      {theme === 'dark' ? ui.themeDark : ui.themeLight}
                    </button>
                  ))}
                </div>
              </div>

              {chromeStyle === 'macos' && (
                <label>
                  {ui.chromeTitleLabel}
                  <input
                    type="text"
                    maxLength={MAX_TITLE_LENGTH}
                    value={chromeTitle}
                    placeholder={ui.chromeTitlePlaceholder}
                    onChange={(e) => setChromeTitle(e.target.value)}
                  />
                </label>
              )}

              {chromeStyle === 'browser' && (
                <label>
                  {ui.chromeUrlLabel}
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={MAX_TITLE_LENGTH}
                    value={chromeUrl}
                    placeholder={ui.chromeUrlPlaceholder}
                    onChange={(e) => setChromeUrl(e.target.value)}
                  />
                </label>
              )}
            </>
          )}
        </div>

        {/* Social Aspect Ratio */}
        <div className="panel stack">
          <h2>{ui.aspectHeading}</h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))',
              gap: 8,
            }}
          >
            {ASPECT_PRESETS.map((preset) => {
              const active = aspectId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  className={active ? 'btn primary' : 'btn'}
                  onClick={() => setAspectId(preset.id)}
                  style={{
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: 2,
                    padding: '9px 10px',
                    textAlign: 'start',
                    height: 'auto',
                  }}
                >
                  <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                    {aspectLabels[preset.id].title}
                  </span>
                  <span
                    style={{
                      fontSize: '0.74rem',
                      opacity: active ? 0.9 : 0.72,
                      fontWeight: 400,
                    }}
                  >
                    {aspectLabels[preset.id].meta}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Polish Controls */}
        <div className="panel stack">
          <h2>{ui.polishHeading}</h2>
          <Range
            label={ui.paddingLabel}
            min={MIN_PADDING}
            max={MAX_PADDING}
            step={4}
            value={padding}
            unit={ui.pxUnit}
            onChange={setPadding}
          />
          <Range
            label={ui.windowRadiusLabel}
            min={MIN_WINDOW_RADIUS}
            max={MAX_WINDOW_RADIUS}
            step={1}
            value={windowRadius}
            unit={ui.pxUnit}
            onChange={setWindowRadius}
          />
          <Range
            label={ui.outerRadiusLabel}
            min={MIN_OUTER_RADIUS}
            max={MAX_OUTER_RADIUS}
            step={2}
            value={outerRadius}
            unit={ui.pxUnit}
            onChange={setOuterRadius}
          />
          <Range
            label={ui.shadowSoftnessLabel}
            min={MIN_SHADOW_SOFTNESS}
            max={MAX_SHADOW_SOFTNESS}
            step={5}
            value={shadowSoftness}
            unit={ui.percentUnit}
            onChange={setShadowSoftness}
          />
          <Range
            label={ui.shadowElevationLabel}
            min={MIN_SHADOW_ELEVATION}
            max={MAX_SHADOW_ELEVATION}
            step={5}
            value={shadowElevation}
            unit={ui.percentUnit}
            onChange={setShadowElevation}
          />
          <Range
            label={ui.noiseLabel}
            min={MIN_NOISE}
            max={MAX_NOISE}
            step={5}
            value={noisePct}
            unit={ui.percentUnit}
            onChange={setNoisePct}
          />
          <label>
            {ui.watermarkLabel}
            <input
              type="text"
              maxLength={MAX_WATERMARK_LENGTH}
              value={watermarkText}
              placeholder={ui.watermarkPlaceholder}
              onChange={(e) => setWatermarkText(e.target.value)}
            />
          </label>
        </div>

        {/* Export & Copy */}
        <div className="panel stack">
          <h2>{ui.exportHeading}</h2>
          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.scaleLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {EXPORT_SCALES.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={scale === s}
                  className={scale === s ? 'btn primary' : 'btn'}
                  onClick={() => setScale(s)}
                >
                  {s === 1 ? ui.scale1x : ui.scale2x}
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

          {hasAlphaOutput && exportFormat === 'image/jpeg' && (
            <p className="meta" role="status">
              {ui.jpegAlphaNote}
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
            <button
              type="button"
              className="btn"
              onClick={() => void handleCopyImage()}
              disabled={!source || copyState === 'copying'}
            >
              {copyState === 'copied' ? (
                <IconCheck size={18} aria-hidden />
              ) : (
                <IconCopy size={18} aria-hidden />
              )}
              {copyState === 'copying'
                ? ui.copyingLabel
                : copyState === 'copied'
                  ? ui.copiedImageStatus
                  : ui.copyImageButton}
            </button>
            <button type="button" className="btn" onClick={handleResetAll}>
              <IconRestore size={18} aria-hidden />
              {common.reset}
            </button>
          </div>
          {copyState === 'error' && <p role="alert">{ui.errorCopyImage}</p>}
          {exportError && <p role="alert">{exportError}</p>}
        </div>
      </div>

      {/* Preview & Geometry column */}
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
              ...(hasAlphaOutput && exportFormat !== 'image/jpeg'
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
              }}
            />
          </div>

          {/* Live KPI Readouts */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(122px, 1fr))',
              gap: 10,
            }}
          >
            <div className="stat">
              <span className="meta">{ui.statOutputSize}</span>
              <strong dir="ltr">{`${layout.outputWidth} × ${layout.outputHeight}`}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statBaseSize}</span>
              <strong dir="ltr">{`${layout.baseWidth} × ${layout.baseHeight}`}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statImageSize}</span>
              <strong dir="ltr">{`${layout.imageRect.w} × ${layout.imageRect.h}`}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statEstFile}</span>
              <strong dir="ltr">{estFileBytes > 0 ? formatByteSize(estFileBytes) : '—'}</strong>
            </div>
          </div>

          {/* Geometry Breakdown Table */}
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
                    <td>{ui.rowOutputPixels}</td>
                    <td dir="ltr">{`${layout.outputWidth} × ${layout.outputHeight}${ui.pxUnit} (${layout.scale}×)`}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowAspect}</td>
                    <td dir="ltr">{layout.aspectLabel}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowPadding}</td>
                    <td dir="ltr">{`${layout.padding}${ui.pxUnit}`}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowChrome}</td>
                    <td dir="ltr">{`${layout.headerHeight}${ui.pxUnit} / ${layout.glassBezel}${ui.pxUnit}`}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowImageRect}</td>
                    <td dir="ltr">
                      {`(${layout.imageRect.x}, ${layout.imageRect.y}) · ${layout.imageRect.w} × ${layout.imageRect.h}${ui.pxUnit}`}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowShadow}</td>
                    <td dir="ltr">{`${layout.shadow.blur}${ui.pxUnit} / ${layout.shadow.offsetY}${ui.pxUnit}`}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowFilename}</td>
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
