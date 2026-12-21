import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconEye,
  IconInfoCircle,
  IconLayoutGrid,
  IconPalette,
  IconPhoto,
  IconPhotoUp,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCEPTED_PHOTO_EXTENSIONS,
  ACCEPTED_PHOTO_MIMES,
  BACKDROP_MODES,
  BG_ZOOM_MAX,
  BG_ZOOM_MIN,
  BLUR_MAX,
  BLUR_MIN,
  BORDER_MAX,
  BORDER_MIN,
  BRIGHTNESS_MAX,
  BRIGHTNESS_MIN,
  buildBlurFilterCss,
  buildOutputFilename,
  checkSafeZoneOverlap,
  computeFrameGeometry,
  computeSafeZoneRects,
  CORNER_RADIUS_MAX,
  CORNER_RADIUS_MIN,
  dedupeFilenames,
  DEFAULT_BORDER_COLOR,
  DEFAULT_GRADIENT_A,
  DEFAULT_GRADIENT_B,
  DEFAULT_SETTINGS,
  DEFAULT_SOLID_COLOR,
  DEFAULT_TINT_COLOR,
  DEMO_SCENES,
  EXPORT_FORMATS,
  extractDominantColorsFromPixels,
  FG_OFFSET_Y_MAX,
  FG_OFFSET_Y_MIN,
  FG_SCALE_MAX,
  FG_SCALE_MIN,
  FORMAT_PRESETS,
  formatAspectRatioLabel,
  formatToMime,
  getFormatPreset,
  GRADIENT_STYLES,
  hexToRgba,
  isValidHexColor,
  MAX_BATCH_FILES,
  MAX_SUFFIX_LENGTH,
  normalizeHexColor,
  QUALITY_MAX,
  QUALITY_MIN,
  resolveSolidBackdropHex,
  SAFE_ZONE_MODES,
  SATURATION_MAX,
  SATURATION_MIN,
  SHADOW_MAX,
  SHADOW_MIN,
  TINT_OPACITY_MAX,
  TINT_OPACITY_MIN,
  validateBatchAdmission,
  validatePhotoFileMeta,
  type BackdropMode,
  type DemoSceneId,
  type DominantPalette,
  type ExportFormat,
  type FormatPresetId,
  type FrameSettings,
  type GradientStyle,
  type SafeZoneMode,
  type SolidMatPreset,
} from './frame';

type QueuePhoto = {
  id: string;
  name: string;
  displayLabel: string;
  width: number;
  height: number;
  ratioLabel: string;
  source: HTMLCanvasElement | HTMLImageElement;
  thumbUrl: string;
  objectUrl: string | null;
  palette: DominantPalette;
  isDemo: boolean;
  demoId?: DemoSceneId;
};

type ExportProgress = {
  active: boolean;
  done: number;
  total: number;
  finished: boolean;
};

type SafeZoneLabels = {
  top: string;
  bottom: string;
  icons: string;
};

function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawDuskRidgeScene(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const rand = createSeededRandom(104729);

  // Twilight sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.72);
  sky.addColorStop(0, '#131738');
  sky.addColorStop(0.28, '#2C2A5C');
  sky.addColorStop(0.55, '#8A486C');
  sky.addColorStop(0.78, '#DF7F58');
  sky.addColorStop(1, '#F8C47C');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Subtle zenith stars
  for (let i = 0; i < 110; i += 1) {
    const sx = rand() * width;
    const sy = rand() * height * 0.34;
    const sr = 0.7 + rand() * 1.9;
    ctx.fillStyle = `rgba(255, 244, 224, ${(0.25 + rand() * 0.65).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Low glowing sun & atmospheric halo
  const sunX = width * 0.64;
  const sunY = height * 0.56;
  const halo = ctx.createRadialGradient(sunX, sunY, width * 0.015, sunX, sunY, width * 0.38);
  halo.addColorStop(0, 'rgba(255, 248, 220, 0.96)');
  halo.addColorStop(0.14, 'rgba(255, 206, 128, 0.62)');
  halo.addColorStop(0.42, 'rgba(232, 118, 86, 0.24)');
  halo.addColorStop(1, 'rgba(232, 118, 86, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#FFF6DC';
  ctx.beginPath();
  ctx.arc(sunX, sunY, width * 0.048, 0, Math.PI * 2);
  ctx.fill();

  // Layered cloud wisps lit from beneath
  for (let i = 0; i < 18; i += 1) {
    const cx = rand() * width;
    const cy = height * (0.14 + rand() * 0.36);
    const cw = width * (0.12 + rand() * 0.24);
    const ch = height * (0.012 + rand() * 0.022);
    const cg = ctx.createLinearGradient(cx, cy - ch, cx, cy + ch);
    cg.addColorStop(0, 'rgba(255, 198, 150, 0.05)');
    cg.addColorStop(0.7, 'rgba(255, 178, 126, 0.24)');
    cg.addColorStop(1, 'rgba(92, 52, 82, 0.14)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Four atmospheric mountain ridges
  const ridges = [
    { baseY: 0.57, amp: 0.09, freq: 0.0024, color: '#69446B', haze: 'rgba(244, 158, 112, 0.22)', seed: 1.2 },
    { baseY: 0.65, amp: 0.1, freq: 0.0031, color: '#472E56', haze: 'rgba(218, 122, 92, 0.16)', seed: 2.9 },
    { baseY: 0.74, amp: 0.09, freq: 0.0038, color: '#2B1F3F', haze: 'rgba(130, 74, 108, 0.14)', seed: 4.5 },
    { baseY: 0.84, amp: 0.07, freq: 0.0046, color: '#141126', haze: 'rgba(56, 36, 70, 0.08)', seed: 6.3 },
  ];

  for (const r of ridges) {
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 12) {
      const y =
        height * r.baseY -
        Math.sin(x * r.freq + r.seed) * height * r.amp * 0.58 -
        Math.sin(x * r.freq * 2.15 + r.seed * 1.7) * height * r.amp * 0.28 -
        Math.cos(x * r.freq * 4.4 + r.seed) * height * r.amp * 0.14;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = r.color;
    ctx.fill();

    // Mist band tucked behind the ridge foot
    const mist = ctx.createLinearGradient(0, height * (r.baseY - 0.02), 0, height * (r.baseY + 0.14));
    mist.addColorStop(0, r.haze);
    mist.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, height * (r.baseY - 0.02), width, height * 0.16);
  }

  // Foreground alpine pine silhouettes
  ctx.fillStyle = '#0D0B1B';
  for (let i = 0; i < 62; i += 1) {
    const px = (i / 61) * width + (rand() - 0.5) * 28;
    const edgeLift = Math.pow(Math.abs(px / width - 0.5) * 2, 1.8) * height * 0.14;
    const baseY = height * 0.96 - edgeLift;
    const treeH = height * (0.065 + rand() * 0.095);
    const treeW = treeH * 0.34;
    ctx.beginPath();
    ctx.moveTo(px, baseY - treeH);
    ctx.lineTo(px + treeW, baseY + 60);
    ctx.lineTo(px - treeW, baseY + 60);
    ctx.closePath();
    ctx.fill();
  }

  return canvas;
}

function drawCoastalPierScene(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const rand = createSeededRandom(208391);
  const horizonY = height * 0.52;

  // Pastel sunset sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, '#1D4364');
  sky.addColorStop(0.32, '#4A7999');
  sky.addColorStop(0.62, '#A799B5');
  sky.addColorStop(0.84, '#E8A286');
  sky.addColorStop(1, '#FAD0A2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizonY + 2);

  // Soft sun disk low on horizon
  const sunX = width * 0.5;
  const sunY = horizonY - height * 0.035;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, width * 0.36);
  sunGlow.addColorStop(0, 'rgba(255, 250, 232, 0.95)');
  sunGlow.addColorStop(0.18, 'rgba(255, 212, 160, 0.55)');
  sunGlow.addColorStop(0.5, 'rgba(236, 146, 114, 0.16)');
  sunGlow.addColorStop(1, 'rgba(236, 146, 114, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#FFF5DB';
  ctx.beginPath();
  ctx.arc(sunX, sunY, width * 0.044, 0, Math.PI * 2);
  ctx.fill();

  // Warm drifting horizon clouds
  for (let i = 0; i < 14; i += 1) {
    const cx = rand() * width;
    const cy = height * (0.1 + rand() * 0.32);
    const cw = width * (0.09 + rand() * 0.18);
    const ch = height * (0.014 + rand() * 0.02);
    ctx.fillStyle = `rgba(255, 218, 192, ${(0.08 + rand() * 0.14).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Calm turquoise-to-slate ocean
  const sea = ctx.createLinearGradient(0, horizonY, 0, height);
  sea.addColorStop(0, '#D49B8C');
  sea.addColorStop(0.14, '#5E859A');
  sea.addColorStop(0.42, '#2B5B78');
  sea.addColorStop(1, '#12293D');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Shimmering sun reflections across the waves
  for (let i = 0; i < 140; i += 1) {
    const t = i / 139;
    const ry = horizonY + t * t * (height - horizonY) * 0.92;
    const spread = width * (0.04 + t * 0.24);
    const rw = 16 + rand() * spread * 0.55;
    const rx = sunX + (rand() - 0.5) * spread - rw / 2;
    const alpha = (1 - t * 0.55) * (0.18 + rand() * 0.36);
    ctx.fillStyle = t < 0.35 ? `rgba(255, 232, 186, ${alpha.toFixed(2)})` : `rgba(244, 188, 152, ${(alpha * 0.65).toFixed(2)})`;
    ctx.fillRect(rx, ry, rw, 1.5 + t * 3.8);
  }

  // Subtle horizontal sea swells
  for (let i = 0; i < 55; i += 1) {
    const wy = horizonY + 12 + rand() * (height - horizonY - 16);
    const wx = rand() * width;
    const ww = 40 + rand() * 140;
    ctx.fillStyle = 'rgba(12, 28, 46, 0.22)';
    ctx.fillRect(wx, wy, ww, 2);
  }

  // Distant sailboat silhouette
  const boatX = width * 0.22;
  const boatY = horizonY + 10;
  ctx.fillStyle = '#1E3145';
  ctx.beginPath();
  ctx.moveTo(boatX - 24, boatY);
  ctx.lineTo(boatX + 26, boatY);
  ctx.lineTo(boatX + 18, boatY + 7);
  ctx.lineTo(boatX - 18, boatY + 7);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(boatX, boatY);
  ctx.lineTo(boatX, boatY - 46);
  ctx.lineTo(boatX + 22, boatY - 4);
  ctx.closePath();
  ctx.fill();

  // Perspective wooden pier receding toward the sun
  const farTopW = width * 0.026;
  const nearW = width * 0.44;
  const vpY = horizonY + height * 0.015;

  // Under-deck water shadow
  ctx.fillStyle = 'rgba(7, 16, 28, 0.48)';
  ctx.beginPath();
  ctx.moveTo(sunX - farTopW * 0.7, vpY);
  ctx.lineTo(sunX + farTopW * 0.7, vpY);
  ctx.lineTo(sunX + nearW * 0.56, height);
  ctx.lineTo(sunX - nearW * 0.56, height);
  ctx.closePath();
  ctx.fill();

  // Wooden deck surface
  const deckGrad = ctx.createLinearGradient(0, vpY, 0, height);
  deckGrad.addColorStop(0, '#5A413B');
  deckGrad.addColorStop(0.45, '#3E2B2A');
  deckGrad.addColorStop(1, '#23171A');
  ctx.fillStyle = deckGrad;
  ctx.beginPath();
  ctx.moveTo(sunX - farTopW / 2, vpY);
  ctx.lineTo(sunX + farTopW / 2, vpY);
  ctx.lineTo(sunX + nearW / 2, height);
  ctx.lineTo(sunX - nearW / 2, height);
  ctx.closePath();
  ctx.fill();

  // Plank cross lines in perspective
  ctx.strokeStyle = 'rgba(18, 12, 14, 0.55)';
  for (let i = 1; i <= 28; i += 1) {
    const p = Math.pow(i / 28, 2.2);
    const y = vpY + p * (height - vpY);
    const halfW = (farTopW / 2) + p * (nearW / 2 - farTopW / 2);
    ctx.lineWidth = 1 + p * 3.2;
    ctx.beginPath();
    ctx.moveTo(sunX - halfW, y);
    ctx.lineTo(sunX + halfW, y);
    ctx.stroke();
  }

  // Pilings, railings, and warm glowing lanterns
  const postSteps = 7;
  const postsLeft: { x: number; topY: number; baseY: number; s: number }[] = [];
  const postsRight: { x: number; topY: number; baseY: number; s: number }[] = [];
  for (let i = 0; i < postSteps; i += 1) {
    const p = Math.pow((i + 0.35) / postSteps, 1.9);
    const baseY = vpY + p * (height - vpY);
    const halfW = (farTopW / 2) + p * (nearW / 2 - farTopW / 2);
    const postH = 16 + p * 175;
    postsLeft.push({ x: sunX - halfW, topY: baseY - postH, baseY, s: p });
    postsRight.push({ x: sunX + halfW, topY: baseY - postH, baseY, s: p });
  }

  ctx.strokeStyle = '#24181A';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < postsLeft.length; i += 1) {
    const pt = postsLeft[i]!;
    if (i === 0) ctx.moveTo(pt.x, pt.topY + 12 * pt.s);
    else ctx.lineTo(pt.x, pt.topY + 12 * pt.s);
  }
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < postsRight.length; i += 1) {
    const pt = postsRight[i]!;
    if (i === 0) ctx.moveTo(pt.x, pt.topY + 12 * pt.s);
    else ctx.lineTo(pt.x, pt.topY + 12 * pt.s);
  }
  ctx.stroke();

  for (let i = 0; i < postSteps; i += 1) {
    for (const pt of [postsLeft[i]!, postsRight[i]!]) {
      const pw = Math.max(3, 4 + pt.s * 20);
      ctx.fillStyle = '#1E1417';
      ctx.fillRect(pt.x - pw / 2, pt.topY, pw, pt.baseY - pt.topY + 2);

      // Warm lantern glow on alternating posts
      if (i % 2 === 1) {
        const lg = ctx.createRadialGradient(pt.x, pt.topY, 1, pt.x, pt.topY, 18 + pt.s * 68);
        lg.addColorStop(0, 'rgba(255, 240, 190, 0.95)');
        lg.addColorStop(0.28, 'rgba(255, 178, 92, 0.55)');
        lg.addColorStop(1, 'rgba(255, 146, 68, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(pt.x, pt.topY, 18 + pt.s * 68, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFF5CE';
        ctx.beginPath();
        ctx.arc(pt.x, pt.topY, 2 + pt.s * 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Distant seabirds
  ctx.strokeStyle = 'rgba(28, 36, 52, 0.65)';
  ctx.lineWidth = 2;
  const birds = [
    [0.34, 0.25, 14],
    [0.38, 0.22, 10],
    [0.72, 0.28, 12],
    [0.76, 0.24, 9],
  ];
  for (const [bx, by, bs] of birds) {
    const x = width * bx!;
    const y = height * by!;
    const s = bs!;
    ctx.beginPath();
    ctx.moveTo(x - s, y + 3);
    ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.45, x, y);
    ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.45, x + s, y + 3);
    ctx.stroke();
  }

  return canvas;
}

function drawNeonRainStreetScene(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const rand = createSeededRandom(319427);
  const horizonY = height * 0.6;

  // Deep indigo rain sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, '#070A18');
  sky.addColorStop(0.55, '#151836');
  sky.addColorStop(1, '#2D1D4A');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizonY);

  // Ambient cyan & magenta city glow haze
  const hazeL = ctx.createRadialGradient(width * 0.18, horizonY * 0.72, 20, width * 0.18, horizonY * 0.72, width * 0.45);
  hazeL.addColorStop(0, 'rgba(34, 211, 238, 0.28)');
  hazeL.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = hazeL;
  ctx.fillRect(0, 0, width, height);

  const hazeR = ctx.createRadialGradient(width * 0.82, horizonY * 0.66, 20, width * 0.82, horizonY * 0.66, width * 0.45);
  hazeR.addColorStop(0, 'rgba(236, 72, 153, 0.34)');
  hazeR.addColorStop(1, 'rgba(236, 72, 153, 0)');
  ctx.fillStyle = hazeR;
  ctx.fillRect(0, 0, width, height);

  // Skyline tower silhouettes with lit window grids
  for (let i = 0; i < 20; i += 1) {
    const bw = 64 + rand() * 115;
    const bx = (i / 19) * width - bw * 0.3;
    const bh = height * (0.24 + rand() * 0.36);
    const by = horizonY - bh;
    ctx.fillStyle = i % 2 === 0 ? '#0D1124' : '#131730';
    ctx.fillRect(bx, by, bw, bh);

    // Subtle window lights
    const cols = Math.floor((bw - 16) / 14);
    const rows = Math.floor((bh - 20) / 18);
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (rand() > 0.32) continue;
        const wx = bx + 10 + c * 14;
        const wy = by + 12 + r * 18;
        const pick = rand();
        ctx.fillStyle =
          pick < 0.42
            ? 'rgba(255, 224, 148, 0.55)'
            : pick < 0.72
              ? 'rgba(56, 189, 248, 0.48)'
              : 'rgba(244, 114, 182, 0.48)';
        ctx.fillRect(wx, wy, 7, 9);
      }
    }
  }

  // Wet reflective asphalt street
  const road = ctx.createLinearGradient(0, horizonY, 0, height);
  road.addColorStop(0, '#1B1A33');
  road.addColorStop(0.35, '#101225');
  road.addColorStop(1, '#060711');
  ctx.fillStyle = road;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Side street neon glow signs (abstract geometric bars, no text)
  const signs: { x: number; y: number; w: number; h: number; color: string }[] = [
    { x: width * 0.08, y: height * 0.28, w: 30, h: 165, color: '#22D3EE' },
    { x: width * 0.14, y: height * 0.38, w: 120, h: 28, color: '#F472B6' },
    { x: width * 0.22, y: height * 0.44, w: 22, h: 112, color: '#FBBF24' },
    { x: width * 0.73, y: height * 0.4, w: 22, h: 120, color: '#38BDF8' },
    { x: width * 0.79, y: height * 0.3, w: 130, h: 30, color: '#EC4899' },
    { x: width * 0.88, y: height * 0.22, w: 32, h: 210, color: '#A855F7' },
  ];

  for (const s of signs) {
    // Upper sign glow
    ctx.save();
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 36;
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = '#FFFFFF';
    ctx.globalAlpha = 0.72;
    ctx.fillRect(s.x + 5, s.y + 5, Math.max(4, s.w - 10), Math.max(4, s.h - 10));
    ctx.restore();

    // Vertical wet puddle reflection streaks
    const reflCenter = s.x + s.w / 2;
    for (let j = 0; j < 26; j += 1) {
      const t = j / 25;
      const ry = horizonY + 12 + t * (height - horizonY - 20);
      const rw = s.w * (0.8 + t * 2.2) + rand() * 34;
      const alpha = (1 - t * 0.45) * (0.14 + rand() * 0.26);
      ctx.fillStyle = hexToRgba(s.color, alpha);
      ctx.fillRect(reflCenter - rw / 2 + (rand() - 0.5) * 18, ry, rw, 5 + t * 9);
    }
  }

  // Perspective dashed road centerline
  ctx.strokeStyle = 'rgba(255, 224, 150, 0.45)';
  for (let i = 0; i < 6; i += 1) {
    const p1 = Math.pow(i / 6, 1.8);
    const p2 = Math.pow((i + 0.55) / 6, 1.8);
    const y1 = horizonY + 8 + p1 * (height - horizonY - 8);
    const y2 = horizonY + 8 + p2 * (height - horizonY - 8);
    ctx.lineWidth = 2 + p1 * 12;
    ctx.beginPath();
    ctx.moveTo(width * 0.5, y1);
    ctx.lineTo(width * 0.5, y2);
    ctx.stroke();
  }

  // Distant warm headlights & taillights bokeh
  const bokeh: [number, number, number, string][] = [
    [0.44, 0.59, 14, '#FEF08A'],
    [0.47, 0.59, 10, '#FEF08A'],
    [0.54, 0.585, 13, '#FB7185'],
    [0.57, 0.585, 9, '#FB7185'],
    [0.36, 0.54, 24, '#22D3EE'],
    [0.64, 0.52, 28, '#EC4899'],
  ];
  for (const [bx, by, br, color] of bokeh) {
    const g = ctx.createRadialGradient(width * bx, height * by, 1, width * bx, height * by, br * 2.8);
    g.addColorStop(0, hexToRgba(color, 0.9));
    g.addColorStop(1, hexToRgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(width * bx, height * by, br * 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Diagonal rain streaks catching neon light
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 240; i += 1) {
    const rx = rand() * width;
    const ry = rand() * height;
    const len = 18 + rand() * 36;
    ctx.strokeStyle =
      i % 5 === 0
        ? 'rgba(56, 189, 248, 0.22)'
        : i % 7 === 0
          ? 'rgba(244, 114, 182, 0.2)'
          : 'rgba(226, 232, 240, 0.16)';
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - len * 0.22, ry + len);
    ctx.stroke();
  }

  return canvas;
}

function sampleDominantPalette(
  source: HTMLCanvasElement | HTMLImageElement,
  fallback: DominantPalette,
): DominantPalette {
  try {
    const sample = document.createElement('canvas');
    sample.width = 48;
    sample.height = 48;
    const sctx = sample.getContext('2d', { willReadFrequently: true });
    if (!sctx) return fallback;
    sctx.drawImage(source, 0, 0, 48, 48);
    const data = sctx.getImageData(0, 0, 48, 48).data;
    return extractDominantColorsFromPixels(data);
  } catch {
    return fallback;
  }
}

function buildThumbnailDataUrl(source: HTMLCanvasElement | HTMLImageElement): string {
  try {
    const thumb = document.createElement('canvas');
    const maxDim = 220;
    const w = source instanceof HTMLCanvasElement ? source.width : source.naturalWidth;
    const h = source instanceof HTMLCanvasElement ? source.height : source.naturalHeight;
    const scale = Math.min(maxDim / Math.max(1, w), maxDim / Math.max(1, h), 1);
    thumb.width = Math.max(1, Math.round(w * scale));
    thumb.height = Math.max(1, Math.round(h * scale));
    const tctx = thumb.getContext('2d');
    if (!tctx) return '';
    tctx.drawImage(source, 0, 0, thumb.width, thumb.height);
    return thumb.toDataURL('image/jpeg', 0.8);
  } catch {
    return '';
  }
}

function roundedRectPath(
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

function drawBlurredImageFallback(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement | HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  blurPx: number,
  brightnessPct: number,
): void {
  const factor = Math.max(0.06, Math.min(1, 1 / (1 + blurPx / 6)));
  const off = document.createElement('canvas');
  off.width = Math.max(8, Math.round(dw * factor));
  off.height = Math.max(8, Math.round(dh * factor));
  const octx = off.getContext('2d');
  if (!octx) {
    ctx.drawImage(source, dx, dy, dw, dh);
    return;
  }
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(source, 0, 0, off.width, off.height);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(off, dx, dy, dw, dh);
  if (brightnessPct < 0) {
    ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(0.75, Math.abs(brightnessPct) / 100)})`;
    ctx.fillRect(dx, dy, dw, dh);
  } else if (brightnessPct > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.45, brightnessPct / 100)})`;
    ctx.fillRect(dx, dy, dw, dh);
  }
  ctx.restore();
}

function renderFramedCanvas(
  targetCanvas: HTMLCanvasElement,
  photo: QueuePhoto,
  settings: FrameSettings,
  renderScale: number,
  drawSafeZones: boolean,
  safeLabels: SafeZoneLabels,
): void {
  const geom = computeFrameGeometry(photo.width, photo.height, settings);
  const outW = Math.max(1, Math.round(geom.canvasWidth * renderScale));
  const outH = Math.max(1, Math.round(geom.canvasHeight * renderScale));

  if (targetCanvas.width !== outW || targetCanvas.height !== outH) {
    targetCanvas.width = outW;
    targetCanvas.height = outH;
  }

  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.clearRect(0, 0, outW, outH);

  // 1. Backdrop layer
  if (settings.backdropMode === 'blur') {
    const bgX = geom.background.x * renderScale;
    const bgY = geom.background.y * renderScale;
    const bgW = geom.background.width * renderScale;
    const bgH = geom.background.height * renderScale;
    const filterCss = buildBlurFilterCss(settings, renderScale);

    // Base solid fill matching dominant color so transparent blur borders never show
    ctx.fillStyle = photo.palette.dominantHex;
    ctx.fillRect(0, 0, outW, outH);

    if ('filter' in ctx && typeof ctx.filter === 'string') {
      ctx.save();
      ctx.filter = filterCss;
      ctx.drawImage(photo.source, bgX, bgY, bgW, bgH);
      ctx.restore();
    } else {
      drawBlurredImageFallback(
        ctx,
        photo.source,
        bgX,
        bgY,
        bgW,
        bgH,
        settings.blurPx * renderScale,
        settings.brightnessPct,
      );
    }

    if (settings.tintEnabled && settings.tintOpacityPct > 0) {
      ctx.fillStyle = hexToRgba(settings.tintColor, settings.tintOpacityPct / 100);
      ctx.fillRect(0, 0, outW, outH);
    }
  } else if (settings.backdropMode === 'gradient') {
    const colorA = settings.autoColors ? photo.palette.dominantHex : settings.gradientColorA;
    const colorB = settings.autoColors ? photo.palette.secondaryHex : settings.gradientColorB;
    let grad: CanvasGradient;
    if (settings.gradientStyle === 'diagonal') {
      grad = ctx.createLinearGradient(0, 0, outW, outH);
    } else if (settings.gradientStyle === 'radial') {
      const r = Math.max(outW, outH) * 0.72;
      grad = ctx.createRadialGradient(outW * 0.5, outH * 0.48, 0, outW * 0.5, outH * 0.5, r);
    } else {
      grad = ctx.createLinearGradient(0, 0, 0, outH);
    }
    grad.addColorStop(0, colorA);
    grad.addColorStop(1, colorB);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, outW, outH);
  } else {
    ctx.fillStyle = resolveSolidBackdropHex(settings, photo.palette.dominantHex);
    ctx.fillRect(0, 0, outW, outH);
  }

  // 2. Foreground photo with rounded corners, soft shadow, and border frame
  const fgX = geom.foreground.x * renderScale;
  const fgY = geom.foreground.y * renderScale;
  const fgW = geom.foreground.width * renderScale;
  const fgH = geom.foreground.height * renderScale;
  const radius = geom.clampedCornerRadiusPx * renderScale;
  const border = geom.clampedBorderPx * renderScale;

  if (settings.shadowPct > 0) {
    const alpha = Math.min(0.68, (settings.shadowPct / 100) * 0.62);
    const blur = (12 + (settings.shadowPct / 100) * 56) * renderScale;
    const offsetY = (6 + (settings.shadowPct / 100) * 26) * renderScale;
    ctx.save();
    ctx.shadowColor = `rgba(0, 0, 0, ${alpha.toFixed(3)})`;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = offsetY;
    ctx.fillStyle = border > 0 ? settings.borderColor : 'rgba(0, 0, 0, 1)';
    roundedRectPath(ctx, fgX, fgY, fgW, fgH, radius);
    ctx.fill();
    ctx.restore();
  }

  // Optional crisp outer border mat around the rounded foreground
  if (border > 0) {
    ctx.save();
    ctx.fillStyle = settings.borderColor;
    roundedRectPath(ctx, fgX, fgY, fgW, fgH, radius);
    ctx.fill();
    ctx.restore();
  }

  // Clipped crisp foreground photo
  const innerX = fgX + border;
  const innerY = fgY + border;
  const innerW = Math.max(1, fgW - border * 2);
  const innerH = Math.max(1, fgH - border * 2);
  const innerRadius = Math.max(0, radius - border * 0.6);

  ctx.save();
  roundedRectPath(ctx, innerX, innerY, innerW, innerH, innerRadius);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(photo.source, innerX, innerY, innerW, innerH);
  ctx.restore();

  // 3. Preview-only platform safe-zone overlay
  if (drawSafeZones && settings.safeZoneMode !== 'none') {
    const zones = computeSafeZoneRects(outW, outH, settings.safeZoneMode);
    if (zones) {
      const fontSize = Math.max(10, Math.round(outW * 0.026));
      ctx.save();
      ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const drawZone = (z: { x: number; y: number; width: number; height: number }, label: string) => {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
        ctx.fillRect(z.x, z.y, z.width, z.height);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = Math.max(1, 2 * renderScale);
        ctx.setLineDash([6, 5]);
        ctx.strokeRect(z.x + 1, z.y + 1, Math.max(1, z.width - 2), Math.max(1, z.height - 2));
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.fillText(label, z.x + z.width / 2, z.y + z.height / 2);
      };

      drawZone(zones.top, safeLabels.top);
      drawZone(zones.bottom, safeLabels.bottom);
      drawZone(zones.rightIcons, safeLabels.icons);
      ctx.restore();
    }
  }

  ctx.restore();
}

function getDemoLabel(sceneId: DemoSceneId, ui: Record<string, string>): string {
  if (sceneId === 'coastal-pier') return ui.demoCoastalPier;
  if (sceneId === 'dusk-ridge') return ui.demoDuskRidge;
  return ui.demoNeonRain;
}

function buildDemoQueuePhotos(ui: Record<string, string>): QueuePhoto[] {
  return DEMO_SCENES.map((meta) => {
    let canvas: HTMLCanvasElement;
    if (meta.id === 'coastal-pier') {
      canvas = drawCoastalPierScene(meta.width, meta.height);
    } else if (meta.id === 'dusk-ridge') {
      canvas = drawDuskRidgeScene(meta.width, meta.height);
    } else {
      canvas = drawNeonRainStreetScene(meta.width, meta.height);
    }
    const palette = sampleDominantPalette(canvas, {
      dominantHex: meta.fallbackDominant,
      secondaryHex: meta.fallbackSecondary,
    });
    return {
      id: `demo-${meta.id}`,
      name: meta.filename,
      displayLabel: getDemoLabel(meta.id, ui),
      width: meta.width,
      height: meta.height,
      ratioLabel: meta.ratioLabel,
      source: canvas,
      thumbUrl: buildThumbnailDataUrl(canvas),
      objectUrl: null,
      palette,
      isDemo: true,
      demoId: meta.id,
    };
  });
}

function exportCanvasToBlob(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  qualityPct: number,
): Promise<Blob> {
  const mime = formatToMime(format);
  const quality = format === 'png' ? undefined : Math.max(0.5, Math.min(1, qualityPct / 100));
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('toBlob returned null'));
      },
      mime,
      quality,
    );
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}

function getFormatLabel(id: FormatPresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'reels-9-16':
      return ui.formatReels;
    case 'feed-4-5':
      return ui.formatFeed;
    case 'square-1-1':
      return ui.formatSquare;
    case 'youtube-16-9':
      return ui.formatYoutube;
    case 'pinterest-2-3':
      return ui.formatPinterest;
    case 'portrait-3-4':
      return ui.formatPortrait;
  }
}

export default function App({ lang, ui }: AppProps) {
  const dir = getLocale(lang).dir;
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nextIdRef = useRef(1);

  const [queue, setQueue] = useState<QueuePhoto[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [settings, setSettings] = useState<FrameSettings>(DEFAULT_SETTINGS);
  const [dragOver, setDragOver] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string>('');
  const [exportProgress, setExportProgress] = useState<ExportProgress>({
    active: false,
    done: 0,
    total: 0,
    finished: false,
  });

  // Separate text inputs for hex colors so users can type smoothly before validation
  const [tintHexDraft, setTintHexDraft] = useState(DEFAULT_TINT_COLOR);
  const [gradAHexDraft, setGradAHexDraft] = useState(DEFAULT_GRADIENT_A);
  const [gradBHexDraft, setGradBHexDraft] = useState(DEFAULT_GRADIENT_B);
  const [solidHexDraft, setSolidHexDraft] = useState(DEFAULT_SOLID_COLOR);
  const [borderHexDraft, setBorderHexDraft] = useState(DEFAULT_BORDER_COLOR);

  const revokeQueueUrls = useCallback((items: QueuePhoto[]) => {
    for (const item of items) {
      if (item.objectUrl) URL.revokeObjectURL(item.objectUrl);
    }
  }, []);

  const queueRef = useRef<QueuePhoto[]>([]);
  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  // Pre-load the 3 built-in procedural landscape demo scenes immediately on mount
  useEffect(() => {
    const demos = buildDemoQueuePhotos(ui);
    setQueue(demos);
    setSelectedId(demos[0]?.id ?? '');
    return () => {
      revokeQueueUrls(queueRef.current);
    };
  }, [revokeQueueUrls]);

  const activePhoto = useMemo(
    () => queue.find((item) => item.id === selectedId) ?? queue[0] ?? null,
    [queue, selectedId],
  );

  const activePreset = useMemo(() => getFormatPreset(settings.formatId), [settings.formatId]);

  const geometry = useMemo(() => {
    if (!activePhoto) return null;
    return computeFrameGeometry(activePhoto.width, activePhoto.height, settings);
  }, [activePhoto, settings]);

  const safeZoneOverlap = useMemo(() => {
    if (!geometry || settings.safeZoneMode === 'none') return null;
    return checkSafeZoneOverlap(
      geometry.foreground,
      geometry.canvasWidth,
      geometry.canvasHeight,
      settings.safeZoneMode,
    );
  }, [geometry, settings.safeZoneMode]);

  const activeOutputFilename = useMemo(() => {
    const baseName = activePhoto?.name ?? 'photo.jpg';
    return buildOutputFilename(baseName, settings.suffix, settings.exportFormat);
  }, [activePhoto, settings.suffix, settings.exportFormat]);

  const safeZoneLabels = useMemo<SafeZoneLabels>(
    () => ({
      top: ui.safeZoneCanvasTop,
      bottom: ui.safeZoneCanvasBottom,
      icons: ui.safeZoneCanvasIcons,
    }),
    [ui.safeZoneCanvasBottom, ui.safeZoneCanvasIcons, ui.safeZoneCanvasTop],
  );

  // Render live preview canvas whenever active photo or settings change
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !activePhoto) return;
    const maxPreviewSide = 720;
    const scale = Math.min(
      maxPreviewSide / Math.max(activePreset.width, activePreset.height),
      1,
    );
    renderFramedCanvas(
      canvas,
      activePhoto,
      settings,
      scale,
      settings.safeZoneMode !== 'none',
      safeZoneLabels,
    );
  }, [activePhoto, activePreset, safeZoneLabels, settings]);

  const updateSetting = useCallback(
    <K extends keyof FrameSettings>(key: K, value: FrameSettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const handleLoadDemos = useCallback(() => {
    setErrorBanner('');
    const demos = buildDemoQueuePhotos(ui);
    setQueue((prev) => {
      const existingIds = new Set(prev.map((p) => p.id));
      const additions = demos.filter((d) => !existingIds.has(d.id));
      if (additions.length === 0) return prev;
      const room = validateBatchAdmission(prev.length, additions.length);
      const next = [...prev, ...additions.slice(0, room.accepted)];
      if (room.skipped > 0) setErrorBanner(ui.errorBatchLimit);
      return next;
    });
    setSelectedId((prev) => prev || demos[0]?.id || '');
  }, [ui]);

  const handleClearQueue = useCallback(() => {
    revokeQueueUrls(queue);
    setQueue([]);
    setSelectedId('');
    setExportProgress({ active: false, done: 0, total: 0, finished: false });
  }, [queue, revokeQueueUrls]);

  const handleRemovePhoto = useCallback(
    (id: string) => {
      setQueue((prev) => {
        const target = prev.find((p) => p.id === id);
        if (target?.objectUrl) URL.revokeObjectURL(target.objectUrl);
        const next = prev.filter((p) => p.id !== id);
        if (selectedId === id) {
          setSelectedId(next[0]?.id ?? '');
        }
        return next;
      });
    },
    [selectedId],
  );

  const addPhotoFiles = useCallback(
    async (fileList: FileList | File[]) => {
      setErrorBanner('');
      const files = Array.from(fileList);
      const admission = validateBatchAdmission(queue.length, files.length);
      const warnings: string[] = [];
      if (admission.skipped > 0) warnings.push(ui.errorBatchLimit);

      const candidates = files.slice(0, admission.accepted);
      const loaded: QueuePhoto[] = [];

      for (const file of candidates) {
        const status = validatePhotoFileMeta(file);
        if (status === 'empty') {
          warnings.push(ui.errorEmptyFile);
          continue;
        }
        if (status === 'tooLarge') {
          warnings.push(ui.errorTooLarge);
          continue;
        }
        if (status === 'type') {
          warnings.push(ui.errorUnsupportedType);
          continue;
        }

        const objectUrl = URL.createObjectURL(file);
        try {
          const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('decode error'));
            el.src = objectUrl;
          });
          const w = img.naturalWidth;
          const h = img.naturalHeight;
          if (!w || !h) {
            URL.revokeObjectURL(objectUrl);
            warnings.push(ui.errorDecode);
            continue;
          }
          const palette = sampleDominantPalette(img, {
            dominantHex: DEFAULT_GRADIENT_A,
            secondaryHex: DEFAULT_GRADIENT_B,
          });
          loaded.push({
            id: `upload-${nextIdRef.current++}`,
            name: file.name,
            displayLabel: file.name,
            width: w,
            height: h,
            ratioLabel: formatAspectRatioLabel(w, h),
            source: img,
            thumbUrl: buildThumbnailDataUrl(img),
            objectUrl,
            palette,
            isDemo: false,
          });
        } catch {
          URL.revokeObjectURL(objectUrl);
          warnings.push(ui.errorDecode);
        }
      }

      if (loaded.length > 0) {
        setQueue((prev) => [...prev, ...loaded]);
        setSelectedId(loaded[0]!.id);
      }

      if (warnings.length > 0) {
        setErrorBanner([...new Set(warnings)].join(' '));
      }
    },
    [queue.length, ui],
  );

  const handleDownloadCurrent = useCallback(async () => {
    if (!activePhoto || exportProgress.active) return;
    setErrorBanner('');
    setExportProgress({ active: true, done: 0, total: 1, finished: false });
    try {
      const outCanvas = document.createElement('canvas');
      renderFramedCanvas(outCanvas, activePhoto, settings, 1, false, safeZoneLabels);
      const blob = await exportCanvasToBlob(outCanvas, settings.exportFormat, settings.qualityPct);
      triggerBlobDownload(blob, activeOutputFilename);
      setExportProgress({ active: false, done: 1, total: 1, finished: true });
    } catch {
      setErrorBanner(ui.errorExport);
      setExportProgress({ active: false, done: 0, total: 0, finished: false });
    }
  }, [activeOutputFilename, activePhoto, exportProgress.active, safeZoneLabels, settings, ui.errorExport]);

  const handleBatchExport = useCallback(async () => {
    if (queue.length === 0 || exportProgress.active) return;
    setErrorBanner('');
    const total = queue.length;
    setExportProgress({ active: true, done: 0, total, finished: false });

    const rawNames = queue.map((photo) =>
      buildOutputFilename(photo.name, settings.suffix, settings.exportFormat),
    );
    const uniqueNames = dedupeFilenames(rawNames);
    const outCanvas = document.createElement('canvas');

    try {
      for (let i = 0; i < total; i += 1) {
        const photo = queue[i]!;
        renderFramedCanvas(outCanvas, photo, settings, 1, false, safeZoneLabels);
        const blob = await exportCanvasToBlob(outCanvas, settings.exportFormat, settings.qualityPct);
        triggerBlobDownload(blob, uniqueNames[i]!);
        setExportProgress({ active: true, done: i + 1, total, finished: false });
        if (i < total - 1) {
          await new Promise((resolve) => setTimeout(resolve, 140));
        }
      }
      setExportProgress({ active: false, done: total, total, finished: true });
    } catch {
      setErrorBanner(ui.errorExport);
      setExportProgress({ active: false, done: 0, total: 0, finished: false });
    }
  }, [exportProgress.active, queue, safeZoneLabels, settings, ui.errorExport]);

  const handleResetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    setTintHexDraft(DEFAULT_TINT_COLOR);
    setGradAHexDraft(DEFAULT_GRADIENT_A);
    setGradBHexDraft(DEFAULT_GRADIENT_B);
    setSolidHexDraft(DEFAULT_SOLID_COLOR);
    setBorderHexDraft(DEFAULT_BORDER_COLOR);
    setErrorBanner('');
  }, []);

  const progressPct =
    exportProgress.total > 0
      ? Math.round((exportProgress.done / exportProgress.total) * 100)
      : 0;

  const tintHexInvalid = settings.tintEnabled && !isValidHexColor(tintHexDraft);
  const gradAHexInvalid =
    settings.backdropMode === 'gradient' && !settings.autoColors && !isValidHexColor(gradAHexDraft);
  const gradBHexInvalid =
    settings.backdropMode === 'gradient' && !settings.autoColors && !isValidHexColor(gradBHexDraft);
  const solidHexInvalid =
    settings.backdropMode === 'solid' &&
    settings.solidMatPreset === 'custom' &&
    !isValidHexColor(solidHexDraft);
  const borderHexInvalid = settings.borderPx > 0 && !isValidHexColor(borderHexDraft);

  const overlapLabels = useMemo(() => {
    if (!safeZoneOverlap || !safeZoneOverlap.anyOverlap) return [];
    const list: string[] = [];
    if (safeZoneOverlap.overlapsTop) list.push(ui.safeZoneZoneTop);
    if (safeZoneOverlap.overlapsBottom) list.push(ui.safeZoneZoneBottom);
    if (safeZoneOverlap.overlapsRight) list.push(ui.safeZoneZoneRight);
    return list;
  }, [safeZoneOverlap, ui.safeZoneZoneBottom, ui.safeZoneZoneRight, ui.safeZoneZoneTop]);

  return (
    <div className="stack" dir={dir} style={{ gap: '1.15rem' }}>
      {errorBanner && (
        <div
          role="alert"
          className="panel"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            borderColor: 'var(--danger, #dc2626)',
            background: 'rgba(220, 38, 38, 0.08)',
          }}
        >
          <IconAlertTriangle size={18} aria-hidden />
          <span>{errorBanner}</span>
        </div>
      )}

      <div className="split">
        {/* Controls Column */}
        <div className="stack" style={{ minWidth: 0 }}>
          {/* 1. Output Format Presets */}
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconLayoutGrid size={17} aria-hidden />
                {ui.formatHeading}
              </strong>
              <button type="button" className="btn" onClick={handleResetSettings}>
                <IconRefresh size={15} aria-hidden />
                {ui.resetButton}
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))',
                gap: '0.45rem',
              }}
            >
              {FORMAT_PRESETS.map((preset) => {
                const active = settings.formatId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => updateSetting('formatId', preset.id)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      gap: '0.12rem',
                      padding: '0.5rem 0.65rem',
                      textAlign: 'start',
                    }}
                  >
                    <span style={{ fontSize: '0.84rem', fontWeight: 700, lineHeight: 1.2 }}>
                      {getFormatLabel(preset.id, ui)}
                    </span>
                    <span className="meta" dir="ltr" style={{ fontSize: '0.73rem', opacity: active ? 0.9 : 0.78 }}>
                      {preset.width} × {preset.height}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Backdrop Style */}
          <div className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconPalette size={17} aria-hidden />
              {ui.backdropHeading}
            </strong>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {BACKDROP_MODES.map((mode: BackdropMode) => {
                const active = settings.backdropMode === mode;
                const label =
                  mode === 'blur'
                    ? ui.modeBlur
                    : mode === 'dominant'
                      ? ui.modeDominant
                      : mode === 'gradient'
                        ? ui.modeGradient
                        : ui.modeSolid;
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

            {settings.backdropMode === 'blur' && (
              <div className="stack" style={{ gap: '0.7rem' }}>
                <Range
                  label={ui.blurRadiusLabel}
                  value={settings.blurPx}
                  min={BLUR_MIN}
                  max={BLUR_MAX}
                  step={1}
                  unit={ui.pxUnit}
                  onChange={(v) => updateSetting('blurPx', v)}
                />
                <Range
                  label={ui.bgZoomLabel}
                  value={settings.bgZoom}
                  min={BG_ZOOM_MIN}
                  max={BG_ZOOM_MAX}
                  step={0.01}
                  unit={ui.zoomUnit}
                  onChange={(v) => updateSetting('bgZoom', v)}
                />
                <Range
                  label={ui.brightnessLabel}
                  value={settings.brightnessPct}
                  min={BRIGHTNESS_MIN}
                  max={BRIGHTNESS_MAX}
                  step={1}
                  unit={ui.percentUnit}
                  onChange={(v) => updateSetting('brightnessPct', v)}
                />
                <Range
                  label={ui.saturationLabel}
                  value={settings.saturationPct}
                  min={SATURATION_MIN}
                  max={SATURATION_MAX}
                  step={1}
                  unit={ui.percentUnit}
                  onChange={(v) => updateSetting('saturationPct', v)}
                />

                <label className="row" style={{ cursor: 'pointer', justifyContent: 'flex-start', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={settings.tintEnabled}
                    onChange={(e) => updateSetting('tintEnabled', e.target.checked)}
                  />
                  <span>{ui.tintToggleLabel}</span>
                </label>

                {settings.tintEnabled && (
                  <div className="stack" style={{ gap: '0.55rem' }}>
                    <div className="pair">
                      <label>
                        {ui.tintColorLabel}
                        <div className="row" style={{ gap: '0.45rem' }}>
                          <input
                            type="color"
                            aria-label={ui.tintColorLabel}
                            value={normalizeHexColor(settings.tintColor, DEFAULT_TINT_COLOR)}
                            onChange={(e) => {
                              const hex = e.target.value.toUpperCase();
                              setTintHexDraft(hex);
                              updateSetting('tintColor', hex);
                            }}
                            style={{ width: '42px', height: '36px', padding: 0, border: 'none' }}
                          />
                          <input
                            type="text"
                            dir="ltr"
                            value={tintHexDraft}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setTintHexDraft(raw);
                              if (isValidHexColor(raw)) {
                                updateSetting('tintColor', normalizeHexColor(raw, DEFAULT_TINT_COLOR));
                              }
                            }}
                          />
                        </div>
                        {tintHexInvalid && (
                          <span role="alert" className="meta" style={{ color: 'var(--danger, #dc2626)' }}>
                            {ui.hexInvalidError}
                          </span>
                        )}
                      </label>
                      <Range
                        label={ui.tintOpacityLabel}
                        value={settings.tintOpacityPct}
                        min={TINT_OPACITY_MIN}
                        max={TINT_OPACITY_MAX}
                        step={1}
                        unit={ui.percentUnit}
                        onChange={(v) => updateSetting('tintOpacityPct', v)}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {settings.backdropMode === 'dominant' && activePhoto && (
              <div className="row" style={{ gap: '0.65rem', justifyContent: 'flex-start' }}>
                <span
                  aria-hidden
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '0.4rem',
                    border: '1px solid var(--line, #cbd5e1)',
                    background: activePhoto.palette.dominantHex,
                    flexShrink: 0,
                  }}
                />
                <span>{ui.dominantSwatchLabel}</span>
                <code className="output" dir="ltr" style={{ padding: '0.15rem 0.45rem' }}>
                  {activePhoto.palette.dominantHex}
                </code>
              </div>
            )}

            {settings.backdropMode === 'gradient' && (
              <div className="stack" style={{ gap: '0.65rem' }}>
                <label className="row" style={{ cursor: 'pointer', justifyContent: 'flex-start', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={settings.autoColors}
                    onChange={(e) => updateSetting('autoColors', e.target.checked)}
                  />
                  <span>{ui.autoColorsToggleLabel}</span>
                </label>

                {settings.autoColors && activePhoto && (
                  <div className="row" style={{ justifyContent: 'flex-start', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <span
                      aria-hidden
                      style={{
                        width: '72px',
                        height: '26px',
                        borderRadius: '0.4rem',
                        border: '1px solid var(--line, #cbd5e1)',
                        background: `linear-gradient(90deg, ${activePhoto.palette.dominantHex}, ${activePhoto.palette.secondaryHex})`,
                      }}
                    />
                    <code className="output" dir="ltr" style={{ padding: '0.15rem 0.4rem' }}>
                      {activePhoto.palette.dominantHex} → {activePhoto.palette.secondaryHex}
                    </code>
                  </div>
                )}

                {!settings.autoColors && (
                  <div className="pair">
                    <label>
                      {ui.gradientColorALabel}
                      <div className="row" style={{ gap: '0.45rem' }}>
                        <input
                          type="color"
                          aria-label={ui.gradientColorALabel}
                          value={normalizeHexColor(settings.gradientColorA, DEFAULT_GRADIENT_A)}
                          onChange={(e) => {
                            const hex = e.target.value.toUpperCase();
                            setGradAHexDraft(hex);
                            updateSetting('gradientColorA', hex);
                          }}
                          style={{ width: '42px', height: '36px', padding: 0, border: 'none' }}
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={gradAHexDraft}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setGradAHexDraft(raw);
                            if (isValidHexColor(raw)) {
                              updateSetting('gradientColorA', normalizeHexColor(raw, DEFAULT_GRADIENT_A));
                            }
                          }}
                        />
                      </div>
                      {gradAHexInvalid && (
                        <span role="alert" className="meta" style={{ color: 'var(--danger, #dc2626)' }}>
                          {ui.hexInvalidError}
                        </span>
                      )}
                    </label>

                    <label>
                      {ui.gradientColorBLabel}
                      <div className="row" style={{ gap: '0.45rem' }}>
                        <input
                          type="color"
                          aria-label={ui.gradientColorBLabel}
                          value={normalizeHexColor(settings.gradientColorB, DEFAULT_GRADIENT_B)}
                          onChange={(e) => {
                            const hex = e.target.value.toUpperCase();
                            setGradBHexDraft(hex);
                            updateSetting('gradientColorB', hex);
                          }}
                          style={{ width: '42px', height: '36px', padding: 0, border: 'none' }}
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={gradBHexDraft}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setGradBHexDraft(raw);
                            if (isValidHexColor(raw)) {
                              updateSetting('gradientColorB', normalizeHexColor(raw, DEFAULT_GRADIENT_B));
                            }
                          }}
                        />
                      </div>
                      {gradBHexInvalid && (
                        <span role="alert" className="meta" style={{ color: 'var(--danger, #dc2626)' }}>
                          {ui.hexInvalidError}
                        </span>
                      )}
                    </label>
                  </div>
                )}

                <label>
                  {ui.gradientStyleLabel}
                  <div className="actions" style={{ marginTop: '0.35rem', flexWrap: 'wrap' }}>
                    {GRADIENT_STYLES.map((style: GradientStyle) => {
                      const active = settings.gradientStyle === style;
                      const label =
                        style === 'vertical'
                          ? ui.gradientVertical
                          : style === 'diagonal'
                            ? ui.gradientDiagonal
                            : ui.gradientRadial;
                      return (
                        <button
                          key={style}
                          type="button"
                          className={active ? 'btn primary' : 'btn'}
                          aria-pressed={active}
                          onClick={() => updateSetting('gradientStyle', style)}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </label>
              </div>
            )}

            {settings.backdropMode === 'solid' && (
              <div className="stack" style={{ gap: '0.6rem' }}>
                <label>
                  {ui.solidPresetLabel}
                  <div className="actions" style={{ marginTop: '0.35rem', flexWrap: 'wrap' }}>
                    {(['white', 'black', 'custom'] as SolidMatPreset[]).map((preset) => {
                      const active = settings.solidMatPreset === preset;
                      const label =
                        preset === 'white'
                          ? ui.solidWhite
                          : preset === 'black'
                            ? ui.solidBlack
                            : ui.solidCustom;
                      return (
                        <button
                          key={preset}
                          type="button"
                          className={active ? 'btn primary' : 'btn'}
                          aria-pressed={active}
                          onClick={() => updateSetting('solidMatPreset', preset)}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </label>

                {settings.solidMatPreset === 'custom' && (
                  <label>
                    {ui.solidColorLabel}
                    <div className="row" style={{ gap: '0.45rem' }}>
                      <input
                        type="color"
                        aria-label={ui.solidColorLabel}
                        value={normalizeHexColor(settings.solidColor, DEFAULT_SOLID_COLOR)}
                        onChange={(e) => {
                          const hex = e.target.value.toUpperCase();
                          setSolidHexDraft(hex);
                          updateSetting('solidColor', hex);
                        }}
                        style={{ width: '42px', height: '36px', padding: 0, border: 'none' }}
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={solidHexDraft}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setSolidHexDraft(raw);
                          if (isValidHexColor(raw)) {
                            updateSetting('solidColor', normalizeHexColor(raw, DEFAULT_SOLID_COLOR));
                          }
                        }}
                      />
                    </div>
                    {solidHexInvalid && (
                      <span role="alert" className="meta" style={{ color: 'var(--danger, #dc2626)' }}>
                        {ui.hexInvalidError}
                      </span>
                    )}
                  </label>
                )}
              </div>
            )}
          </div>

          {/* 3. Foreground Polish */}
          <div className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAdjustments size={17} aria-hidden />
              {ui.foregroundHeading}
            </strong>

            <Range
              label={ui.fgScaleLabel}
              value={settings.fgScalePct}
              min={FG_SCALE_MIN}
              max={FG_SCALE_MAX}
              step={1}
              unit={ui.percentUnit}
              onChange={(v) => updateSetting('fgScalePct', v)}
            />

            <div className="stack" style={{ gap: '0.35rem' }}>
              <Range
                label={ui.fgOffsetYLabel}
                value={settings.fgOffsetYPct}
                min={FG_OFFSET_Y_MIN}
                max={FG_OFFSET_Y_MAX}
                step={1}
                unit={ui.percentUnit}
                onChange={(v) => updateSetting('fgOffsetYPct', v)}
              />
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                <span className="meta">{ui.fgOffsetHint}</span>
                {settings.fgOffsetYPct !== 0 && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => updateSetting('fgOffsetYPct', 0)}
                    style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem' }}
                  >
                    {ui.centerOffsetButton}
                  </button>
                )}
              </div>
            </div>

            <div className="pair">
              <Range
                label={ui.cornerRadiusLabel}
                value={settings.cornerRadiusPx}
                min={CORNER_RADIUS_MIN}
                max={CORNER_RADIUS_MAX}
                step={1}
                unit={ui.pxUnit}
                onChange={(v) => updateSetting('cornerRadiusPx', v)}
              />
              <Range
                label={ui.shadowLabel}
                value={settings.shadowPct}
                min={SHADOW_MIN}
                max={SHADOW_MAX}
                step={1}
                unit={ui.percentUnit}
                onChange={(v) => updateSetting('shadowPct', v)}
              />
            </div>

            <Range
              label={ui.borderLabel}
              value={settings.borderPx}
              min={BORDER_MIN}
              max={BORDER_MAX}
              step={1}
              unit={ui.pxUnit}
              onChange={(v) => updateSetting('borderPx', v)}
            />

            {settings.borderPx > 0 && (
              <label>
                {ui.borderColorLabel}
                <div className="row" style={{ gap: '0.45rem' }}>
                  <input
                    type="color"
                    aria-label={ui.borderColorLabel}
                    value={normalizeHexColor(settings.borderColor, DEFAULT_BORDER_COLOR)}
                    onChange={(e) => {
                      const hex = e.target.value.toUpperCase();
                      setBorderHexDraft(hex);
                      updateSetting('borderColor', hex);
                    }}
                    style={{ width: '42px', height: '36px', padding: 0, border: 'none' }}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    value={borderHexDraft}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setBorderHexDraft(raw);
                      if (isValidHexColor(raw)) {
                        updateSetting('borderColor', normalizeHexColor(raw, DEFAULT_BORDER_COLOR));
                      }
                    }}
                  />
                </div>
                {borderHexInvalid && (
                  <span role="alert" className="meta" style={{ color: 'var(--danger, #dc2626)' }}>
                    {ui.hexInvalidError}
                  </span>
                )}
              </label>
            )}
          </div>

          {/* 4. Safe-Zone Guides */}
          <div className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconSparkles size={17} aria-hidden />
              {ui.safeZoneHeading}
            </strong>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {SAFE_ZONE_MODES.map((mode: SafeZoneMode) => {
                const active = settings.safeZoneMode === mode;
                const label =
                  mode === 'none'
                    ? ui.safeZoneNone
                    : mode === 'reels'
                      ? ui.safeZoneReels
                      : mode === 'tiktok'
                        ? ui.safeZoneTiktok
                        : ui.safeZoneShorts;
                return (
                  <button
                    key={mode}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => updateSetting('safeZoneMode', mode)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {safeZoneOverlap && (
              <div
                aria-live="polite"
                className="row"
                style={{
                  justifyContent: 'flex-start',
                  gap: '0.4rem',
                  color: safeZoneOverlap.anyOverlap ? 'var(--danger, #b91c1c)' : 'var(--ok, #15803d)',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                }}
              >
                {safeZoneOverlap.anyOverlap ? (
                  <>
                    <IconAlertTriangle size={16} aria-hidden />
                    <span>
                      {ui.safeZoneOverlapPrefix} {overlapLabels.join(', ')}
                    </span>
                  </>
                ) : (
                  <>
                    <IconCheck size={16} aria-hidden />
                    <span>{ui.safeZoneClear}</span>
                  </>
                )}
              </div>
            )}

            <p className="meta">{ui.safeZonePreviewNote}</p>
          </div>

          {/* 5. Export & Batch Download */}
          <div className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconDownload size={17} aria-hidden />
              {ui.exportHeading}
            </strong>

            <div className="pair">
              <label>
                {ui.exportFormatLabel}
                <select
                  value={settings.exportFormat}
                  onChange={(e) => updateSetting('exportFormat', e.target.value as ExportFormat)}
                >
                  {EXPORT_FORMATS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt === 'jpeg' ? ui.formatJpeg : fmt === 'webp' ? ui.formatWebp : ui.formatPng}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {ui.suffixLabel}
                <input
                  type="text"
                  dir="ltr"
                  maxLength={MAX_SUFFIX_LENGTH}
                  placeholder={ui.suffixPlaceholder}
                  value={settings.suffix}
                  onChange={(e) => updateSetting('suffix', e.target.value)}
                />
              </label>
            </div>

            {settings.exportFormat !== 'png' && (
              <Range
                label={ui.qualityLabel}
                value={settings.qualityPct}
                min={QUALITY_MIN}
                max={QUALITY_MAX}
                step={1}
                unit={ui.percentUnit}
                onChange={(v) => updateSetting('qualityPct', v)}
              />
            )}

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                disabled={!activePhoto || exportProgress.active}
                onClick={() => void handleDownloadCurrent()}
              >
                <IconDownload size={17} aria-hidden />
                {ui.downloadCurrentButton}
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={queue.length === 0 || exportProgress.active}
                onClick={() => void handleBatchExport()}
              >
                <IconDownload size={17} aria-hidden />
                {ui.batchExportButton} ({queue.length})
              </button>
            </div>

            {(exportProgress.active || exportProgress.finished) && (
              <div className="stack" style={{ gap: '0.35rem' }} aria-live="polite">
                <div className="row">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    {exportProgress.finished && <IconCheck size={16} aria-hidden />}
                    {exportProgress.finished ? ui.exportDoneStatus : ui.exportingStatus}
                  </span>
                  <strong dir="ltr">
                    {exportProgress.done} {ui.exportOfLabel} {exportProgress.total} ({progressPct}%)
                  </strong>
                </div>
                <progress
                  max={exportProgress.total || 1}
                  value={exportProgress.done}
                  style={{ width: '100%', height: '0.65rem' }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Live Preview + Queue + Stats Column */}
        <div className="stack" style={{ minWidth: 0 }}>
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconEye size={17} aria-hidden />
                {ui.previewHeading}
              </strong>
              {activePhoto && (
                <span className="meta" dir="ltr">
                  {activePhoto.ratioLabel} → {activePreset.ratioLabel} ({activePreset.width} × {activePreset.height})
                </span>
              )}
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
                  void addPhotoFiles(e.dataTransfer.files);
                }
              }}
              style={{
                borderRadius: '0.65rem',
                border: dragOver
                  ? '2px dashed var(--accent, #2563eb)'
                  : '1px solid var(--line, #cbd5e1)',
                background: 'repeating-conic-gradient(#1e293b 0% 25%, #0f172a 0% 50%) 50% / 20px 20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '300px',
                padding: '0.85rem',
                overflow: 'hidden',
              }}
            >
              {activePhoto ? (
                <canvas
                  ref={previewCanvasRef}
                  aria-label={ui.previewCanvasAria}
                  style={{
                    maxWidth: '100%',
                    maxHeight: '560px',
                    width: 'auto',
                    height: 'auto',
                    borderRadius: '0.35rem',
                    boxShadow: '0 14px 36px rgba(0, 0, 0, 0.38)',
                    display: 'block',
                  }}
                />
              ) : (
                <div className="stack" style={{ alignItems: 'center', textAlign: 'center', padding: '2rem', color: '#e2e8f0' }}>
                  <IconPhotoUp size={34} aria-hidden />
                  <span>{ui.dropPrompt}</span>
                  <div className="actions" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {ui.addPhotosButton}
                    </button>
                    <button type="button" className="btn" onClick={handleLoadDemos}>
                      {ui.loadDemosButton}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Batch Queue Strip */}
            <div className="stack" style={{ gap: '0.55rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <IconPhoto size={17} aria-hidden />
                  {ui.queueHeading}{' '}
                  <span className="meta" dir="ltr">
                    ({queue.length}/{MAX_BATCH_FILES} {ui.queueCountSuffix})
                  </span>
                </strong>

                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <IconPhotoUp size={16} aria-hidden />
                    {ui.addPhotosButton}
                  </button>
                  <button type="button" className="btn" onClick={handleLoadDemos}>
                    {ui.loadDemosButton}
                  </button>
                  {queue.length > 0 && (
                    <button type="button" className="btn" onClick={handleClearQueue}>
                      <IconTrash size={16} aria-hidden />
                      {ui.clearQueueButton}
                    </button>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={[...ACCEPTED_PHOTO_MIMES, ...ACCEPTED_PHOTO_EXTENSIONS].join(',')}
                  hidden
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      void addPhotoFiles(e.target.files);
                    }
                    e.target.value = '';
                  }}
                />
              </div>

              <p className="meta">{ui.queueLimitHint}</p>

              {queue.length > 0 && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(126px, 1fr))',
                    gap: '0.55rem',
                    maxHeight: '240px',
                    overflowY: 'auto',
                    padding: '0.15rem',
                  }}
                >
                  {queue.map((photo) => {
                    const selected = activePhoto?.id === photo.id;
                    const displayTitle = photo.demoId ? getDemoLabel(photo.demoId, ui) : photo.displayLabel;
                    return (
                      <div
                        key={photo.id}
                        style={{
                          position: 'relative',
                          borderRadius: '0.5rem',
                          border: selected
                            ? '2px solid var(--accent, #2563eb)'
                            : '1px solid var(--line, #cbd5e1)',
                          overflow: 'hidden',
                          background: 'var(--surface-2, #f8fafc)',
                        }}
                      >
                        <button
                          type="button"
                          aria-label={`${ui.selectPhotoAria}: ${displayTitle}`}
                          aria-pressed={selected}
                          onClick={() => setSelectedId(photo.id)}
                          style={{
                            width: '100%',
                            padding: 0,
                            border: 'none',
                            background: 'transparent',
                            cursor: 'pointer',
                            display: 'block',
                            textAlign: 'start',
                          }}
                        >
                          <img
                            src={photo.thumbUrl}
                            alt={displayTitle}
                            style={{
                              width: '100%',
                              height: '76px',
                              objectFit: 'cover',
                              display: 'block',
                            }}
                          />
                          <div style={{ padding: '0.32rem 0.42rem' }}>
                            <div
                              style={{
                                fontSize: '0.76rem',
                                fontWeight: selected ? 700 : 600,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {displayTitle}
                            </div>
                            <div className="meta" dir="ltr" style={{ fontSize: '0.7rem' }}>
                              {photo.width}×{photo.height} · {photo.ratioLabel}
                            </div>
                          </div>
                        </button>

                        {photo.isDemo && (
                          <span
                            style={{
                              position: 'absolute',
                              top: '0.28rem',
                              insetInlineStart: '0.28rem',
                              fontSize: '0.65rem',
                              fontWeight: 700,
                              padding: '0.1rem 0.36rem',
                              borderRadius: '0.25rem',
                              background: 'rgba(15, 23, 42, 0.78)',
                              color: '#f8fafc',
                              pointerEvents: 'none',
                            }}
                          >
                            {ui.demoBadge}
                          </span>
                        )}

                        <button
                          type="button"
                          aria-label={`${ui.removePhotoAria}: ${displayTitle}`}
                          onClick={() => handleRemovePhoto(photo.id)}
                          style={{
                            position: 'absolute',
                            top: '0.26rem',
                            insetInlineEnd: '0.26rem',
                            width: '22px',
                            height: '22px',
                            borderRadius: '50%',
                            border: 'none',
                            background: 'rgba(15, 23, 42, 0.78)',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        >
                          <IconX size={13} aria-hidden />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Stat Strip + Computed Geometry Table */}
          {activePhoto && geometry && (
            <div className="panel stack">
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                  gap: '0.65rem',
                }}
              >
                <div className="stat">
                  <span className="meta">{ui.statOutput}</span>
                  <strong dir="ltr">
                    {geometry.canvasWidth} × {geometry.canvasHeight}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statForeground}</span>
                  <strong dir="ltr">
                    {geometry.foreground.width} × {geometry.foreground.height}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statMargins}</span>
                  <strong dir="ltr">
                    {geometry.marginTopPx} / {geometry.marginBottomPx} px
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statFilename}</span>
                  <code className="output" dir="ltr" style={{ fontSize: '0.82rem', wordBreak: 'break-all' }}>
                    {activeOutputFilename}
                  </code>
                </div>
              </div>

              <strong>{ui.geometryHeading}</strong>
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
                      <td>{ui.rowSource}</td>
                      <td dir="ltr">
                        {activePhoto.name} ({geometry.sourceWidth} × {geometry.sourceHeight} px · {activePhoto.ratioLabel})
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.rowForegroundBox}</td>
                      <td dir="ltr">
                        ({geometry.foreground.x}, {geometry.foreground.y}) · {geometry.foreground.width} × {geometry.foreground.height} px
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.rowBackgroundBox}</td>
                      <td dir="ltr">
                        ({geometry.background.x}, {geometry.background.y}) · {geometry.background.width} × {geometry.background.height} px
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.rowBackdropCrop}</td>
                      <td dir="ltr">
                        {formatNumber(lang, settings.bgZoom, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}× ({geometry.bgCroppedAreaPct}%)
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.rowOffsetApplied}</td>
                      <td dir="ltr">
                        {geometry.appliedOffsetYPx > 0 ? `+${geometry.appliedOffsetYPx}` : geometry.appliedOffsetYPx} px
                        {geometry.offsetClamped ? ` (${ui.rowOffsetClamped})` : ''}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.rowFilter}</td>
                      <td>
                        <code className="output" dir="ltr" style={{ fontSize: '0.8rem' }}>
                          {settings.backdropMode === 'blur' ? buildBlurFilterCss(settings, 1) : settings.backdropMode}
                        </code>
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.rowFormatOut}</td>
                      <td dir="ltr">
                        {settings.exportFormat.toUpperCase()} · {settings.suffix || '—'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                <IconInfoCircle size={16} aria-hidden />
                <span className="meta">{ui.privacyNote}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
