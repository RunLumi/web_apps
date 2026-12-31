import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
} from 'react';
import {
  IconAlertTriangle,
  IconArrowsExchange,
  IconCheck,
  IconCircleCheck,
  IconClock,
  IconContrast,
  IconDeviceDesktop,
  IconDeviceMobile,
  IconDotsVertical,
  IconDownload,
  IconEye,
  IconEyeOff,
  IconFocusCentered,
  IconLayoutColumns,
  IconLayoutGrid,
  IconMaximize,
  IconMoon,
  IconPhoto,
  IconPhotoUp,
  IconPlayerPlay,
  IconRestore,
  IconShieldCheck,
  IconShieldExclamation,
  IconSun,
  IconUpload,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  ACCEPTED_IMAGE_EXTENSIONS,
  ACCEPTED_IMAGE_MIMES,
  ANALYSIS_SAMPLE_HEIGHT,
  ANALYSIS_SAMPLE_WIDTH,
  analyzeThumbnailPixels,
  auditThumbnailSpec,
  buildExportFilename,
  clamp,
  computeAuditSheetLayout,
  computeCoverFitRect,
  computeOverlayGeometry,
  computeTimestampPillGeometry,
  DEFAULT_OVERLAYS,
  estimateCompressionStatus,
  MAX_CHANNEL_LENGTH,
  MAX_DURATION_LENGTH,
  MAX_TITLE_LENGTH,
  MAX_VIEWS_LENGTH,
  parseDurationString,
  PREVIEW_CONTEXT_WIDTHS,
  validateThumbnailFile,
  YOUTUBE_IDEAL_HEIGHT,
  YOUTUBE_IDEAL_WIDTH,
  YOUTUBE_MAX_BYTES,
  type ActiveSlot,
  type AuditStatus,
  type ExportFormat,
  type ImageQualityMetrics,
  type OverlayToggles,
  type PreviewTheme,
  type ThumbnailAuditReport,
} from './thumbnail';

type ThumbnailAsset = {
  id: string;
  name: string;
  width: number;
  height: number;
  sizeBytes: number;
  source: HTMLCanvasElement | HTMLImageElement;
  previewUrl: string;
  objectUrl: string | null;
  isDemo: boolean;
  quality: ImageQualityMetrics;
};

type ExportStatus = {
  kind: 'idle' | 'ok' | 'error';
  message: string;
};

type ThemePalette = {
  surface: string;
  surfaceElevated: string;
  textPrimary: string;
  textSecondary: string;
  border: string;
  avatarBg: string;
  chipBg: string;
  thumbMatte: string;
};

const YOUTUBE_THEMES: Record<PreviewTheme, ThemePalette> = {
  dark: {
    surface: '#0F0F0F',
    surfaceElevated: '#181818',
    textPrimary: '#F1F1F1',
    textSecondary: '#AAAAAA',
    border: 'rgba(255, 255, 255, 0.14)',
    avatarBg: '#272727',
    chipBg: '#272727',
    thumbMatte: '#050505',
  },
  light: {
    surface: '#FFFFFF',
    surfaceElevated: '#F8F8F8',
    textPrimary: '#0F0F0F',
    textSecondary: '#606060',
    border: 'rgba(0, 0, 0, 0.12)',
    avatarBg: '#E5E5E5',
    chipBg: '#F2F2F2',
    thumbMatte: '#E5E5E5',
  },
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

function drawDemoThumbnailArtwork(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  variant: ActiveSlot,
): void {
  if (variant === 'a') {
    // Variant A: Moody cinematic teal-and-amber studio camera scene with clean bottom-right zone
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#07111F');
    bg.addColorStop(0.45, '#0F2940');
    bg.addColorStop(0.78, '#163B4D');
    bg.addColorStop(1, '#09131C');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Warm golden-hour rim light behind lens
    const warmGlow = ctx.createRadialGradient(w * 0.72, h * 0.44, 24, w * 0.72, h * 0.44, 470);
    warmGlow.addColorStop(0, 'rgba(255, 198, 92, 0.56)');
    warmGlow.addColorStop(0.32, 'rgba(255, 134, 62, 0.25)');
    warmGlow.addColorStop(0.68, 'rgba(42, 168, 189, 0.08)');
    warmGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = warmGlow;
    ctx.fillRect(0, 0, w, h);

    // Subtle cyan left accent bloom
    const coolGlow = ctx.createRadialGradient(w * 0.22, h * 0.28, 10, w * 0.22, h * 0.28, 390);
    coolGlow.addColorStop(0, 'rgba(56, 212, 232, 0.28)');
    coolGlow.addColorStop(1, 'rgba(56, 212, 232, 0)');
    ctx.fillStyle = coolGlow;
    ctx.fillRect(0, 0, w, h);

    // Soft atmospheric bokeh orbs (rainy night look)
    const bokeh = [
      { x: 0.14, y: 0.16, r: 34, c: 'rgba(255, 196, 104, 0.24)' },
      { x: 0.26, y: 0.62, r: 52, c: 'rgba(72, 214, 232, 0.14)' },
      { x: 0.46, y: 0.19, r: 42, c: 'rgba(255, 126, 84, 0.22)' },
      { x: 0.55, y: 0.54, r: 26, c: 'rgba(255, 224, 152, 0.20)' },
      { x: 0.89, y: 0.22, r: 46, c: 'rgba(84, 224, 240, 0.16)' },
      { x: 0.41, y: 0.78, r: 38, c: 'rgba(255, 180, 96, 0.12)' },
    ];
    for (const orb of bokeh) {
      ctx.fillStyle = orb.c;
      ctx.beginPath();
      ctx.arc(orb.x * w, orb.y * h, orb.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine angled rain streaks
    ctx.save();
    ctx.strokeStyle = 'rgba(210, 242, 255, 0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 36; i++) {
      const rx = ((i * 97 + 41) % (w + 120)) - 60;
      const ry = ((i * 61 + 29) % (h + 80)) - 40;
      const len = 36 + (i % 4) * 20;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - len * 0.26, ry + len);
      ctx.stroke();
    }
    ctx.restore();

    // Stylized cinema camera & glowing prime lens on the right-center focal third
    const lensCx = w * 0.69;
    const lensCy = h * 0.47;

    // Camera chassis shadow & body
    ctx.fillStyle = '#0D141C';
    drawRoundedRect(ctx, lensCx - 210, lensCy - 138, 392, 276, 36);
    ctx.fill();
    ctx.strokeStyle = 'rgba(130, 224, 240, 0.42)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Top viewfinder hump
    ctx.fillStyle = '#141E28';
    drawRoundedRect(ctx, lensCx - 86, lensCy - 196, 172, 68, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 210, 128, 0.45)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Subtle red record indicator dot
    ctx.fillStyle = '#FF4D4D';
    ctx.beginPath();
    ctx.arc(lensCx - 166, lensCy - 92, 11, 0, Math.PI * 2);
    ctx.fill();

    // Lens outer barrel
    const barrelGrad = ctx.createLinearGradient(lensCx - 148, lensCy - 148, lensCx + 148, lensCy + 148);
    barrelGrad.addColorStop(0, '#2A3542');
    barrelGrad.addColorStop(0.5, '#131A22');
    barrelGrad.addColorStop(1, '#34414F');
    ctx.fillStyle = barrelGrad;
    ctx.beginPath();
    ctx.arc(lensCx, lensCy, 152, 0, Math.PI * 2);
    ctx.fill();

    // Anodized amber focus ring
    ctx.strokeStyle = '#FFB547';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(lensCx, lensCy, 134, 0, Math.PI * 2);
    ctx.stroke();

    // Inner ribbed optics rings
    ctx.fillStyle = '#090D12';
    ctx.beginPath();
    ctx.arc(lensCx, lensCy, 122, 0, Math.PI * 2);
    ctx.fill();

    // Glass coating reflection
    const glassGrad = ctx.createRadialGradient(
      lensCx - 34,
      lensCy - 36,
      10,
      lensCx,
      lensCy,
      110,
    );
    glassGrad.addColorStop(0, '#72F0FF');
    glassGrad.addColorStop(0.28, '#1B6E8C');
    glassGrad.addColorStop(0.62, '#1A1C46');
    glassGrad.addColorStop(1, '#04070B');
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.arc(lensCx, lensCy, 102, 0, Math.PI * 2);
    ctx.fill();

    // Specular lens glint arcs
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(lensCx, lensCy, 76, Math.PI * 1.12, Math.PI * 1.48);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 210, 118, 0.68)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(lensCx, lensCy, 60, Math.PI * 0.14, Math.PI * 0.42);
    ctx.stroke();

    // Center iris aperture hexagon glow
    ctx.fillStyle = 'rgba(10, 14, 22, 0.85)';
    ctx.beginPath();
    ctx.arc(lensCx, lensCy, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFE4A3';
    ctx.beginPath();
    ctx.arc(lensCx - 9, lensCy - 9, 8, 0, Math.PI * 2);
    ctx.fill();

    // Left editorial badge block (numeric graphic — zero hardcoded prose)
    ctx.save();
    ctx.fillStyle = '#FFB547';
    drawRoundedRect(ctx, 84, 106, 178, 54, 12);
    ctx.fill();
    ctx.fillStyle = '#0B121C';
    ctx.font = '800 32px system-ui, -apple-system, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText('f/1.4', 173, 134);

    // Hero giant numeral "07"
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    ctx.font = '900 264px system-ui, -apple-system, sans-serif';
    ctx.fillText('07', 74, 316);
    ctx.shadowBlur = 0;

    // Sharp comparison bars below numeral
    const barColors = ['#34E0F2', '#FFB547', '#FF5E5B', '#FFFFFF'];
    barColors.forEach((color, idx) => {
      ctx.fillStyle = color;
      const bw = 340 - idx * 44;
      drawRoundedRect(ctx, 84, 468 + idx * 32, bw, 18, 9);
      ctx.fill();
    });
    ctx.restore();

    // Soft dark vignette shielding bottom-right timestamp corner cleanly
    const cornerShield = ctx.createRadialGradient(w * 0.94, h * 0.94, 40, w * 0.94, h * 0.94, 380);
    cornerShield.addColorStop(0, 'rgba(6, 10, 16, 0.88)');
    cornerShield.addColorStop(0.55, 'rgba(6, 10, 16, 0.45)');
    cornerShield.addColorStop(1, 'rgba(6, 10, 16, 0)');
    ctx.fillStyle = cornerShield;
    ctx.fillRect(0, 0, w, h);
  } else {
    // Variant B: High-contrast split studio comparison graphic with deliberate busy bottom-right corner
    // so users immediately see how collision risk responds when switching A vs B.
    const leftGrad = ctx.createLinearGradient(0, 0, w * 0.55, h);
    leftGrad.addColorStop(0, '#1C0E18');
    leftGrad.addColorStop(0.6, '#5E1828');
    leftGrad.addColorStop(1, '#9E1F32');
    ctx.fillStyle = leftGrad;
    ctx.fillRect(0, 0, w, h);

    // Bright right diagonal panel
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(w * 0.56, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h);
    ctx.lineTo(w * 0.42, h);
    ctx.closePath();
    const rightGrad = ctx.createLinearGradient(w * 0.48, 0, w, h);
    rightGrad.addColorStop(0, '#FFB800');
    rightGrad.addColorStop(0.55, '#FF6D00');
    rightGrad.addColorStop(1, '#D82E2F');
    ctx.fillStyle = rightGrad;
    ctx.fill();
    ctx.restore();

    // Diagonal lightning split line
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(w * 0.56, -12);
    ctx.lineTo(w * 0.42, h + 12);
    ctx.stroke();

    // Giant contrast rings on right panel
    const cx = w * 0.72;
    const cy = h * 0.44;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(cx, cy, 146, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#141414';
    ctx.beginPath();
    ctx.arc(cx, cy, 118, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 108px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('90%', cx, cy + 4);

    // Left hero comparison icon blocks
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 198px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('f/8', 76, 260);

    ctx.fillStyle = '#FFCF40';
    drawRoundedRect(ctx, 84, 386, 290, 62, 14);
    ctx.fill();
    ctx.fillStyle = '#1C0E18';
    ctx.font = '900 38px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('1/250s', 229, 418);

    // Deliberate high-contrast stripes extending into the bottom-right corner
    // (demonstrates timestamp collision risk detection out of the box)
    ctx.save();
    ctx.fillStyle = '#141414';
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      const bx = w - 340 + i * 44;
      ctx.moveTo(bx, h - 135);
      ctx.lineTo(bx + 22, h - 135);
      ctx.lineTo(bx - 16, h);
      ctx.lineTo(bx - 38, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function sampleQualityMetrics(
  source: HTMLCanvasElement | HTMLImageElement,
  srcW: number,
  srcH: number,
  durationText: string,
): ImageQualityMetrics {
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = ANALYSIS_SAMPLE_WIDTH;
  sampleCanvas.height = ANALYSIS_SAMPLE_HEIGHT;
  const ctx = sampleCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return analyzeThumbnailPixels(new Uint8ClampedArray(0), 0, 0, durationText);
  }
  const crop = computeCoverFitRect(srcW, srcH, ANALYSIS_SAMPLE_WIDTH, ANALYSIS_SAMPLE_HEIGHT);
  ctx.drawImage(
    source,
    crop.srcX,
    crop.srcY,
    crop.srcW,
    crop.srcH,
    0,
    0,
    ANALYSIS_SAMPLE_WIDTH,
    ANALYSIS_SAMPLE_HEIGHT,
  );
  const imgData = ctx.getImageData(0, 0, ANALYSIS_SAMPLE_WIDTH, ANALYSIS_SAMPLE_HEIGHT);
  return analyzeThumbnailPixels(
    imgData.data,
    ANALYSIS_SAMPLE_WIDTH,
    ANALYSIS_SAMPLE_HEIGHT,
    durationText,
  );
}

function createDemoAsset(variant: ActiveSlot, durationText: string): ThumbnailAsset {
  const canvas = document.createElement('canvas');
  canvas.width = YOUTUBE_IDEAL_WIDTH;
  canvas.height = YOUTUBE_IDEAL_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    drawDemoThumbnailArtwork(ctx, YOUTUBE_IDEAL_WIDTH, YOUTUBE_IDEAL_HEIGHT, variant);
  }
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = 640;
  thumbCanvas.height = 360;
  const tctx = thumbCanvas.getContext('2d');
  if (tctx) {
    tctx.drawImage(canvas, 0, 0, 640, 360);
  }
  const quality = sampleQualityMetrics(canvas, YOUTUBE_IDEAL_WIDTH, YOUTUBE_IDEAL_HEIGHT, durationText);
  return {
    id: `demo-${variant}`,
    name: variant === 'a' ? 'demo-thumbnail-a.jpg' : 'demo-thumbnail-b.jpg',
    width: YOUTUBE_IDEAL_WIDTH,
    height: YOUTUBE_IDEAL_HEIGHT,
    sizeBytes: variant === 'a' ? 684_000 : 1_480_000,
    source: canvas,
    previewUrl: thumbCanvas.toDataURL('image/jpeg', 0.88),
    objectUrl: null,
    isDemo: true,
    quality,
  };
}

function drawSafeZoneOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  overlays: OverlayToggles,
  durationText: string,
  watchedPercent: number,
): void {
  const geom = computeOverlayGeometry(durationText, watchedPercent);
  const pill = computeTimestampPillGeometry(durationText, w, h);
  const parsed = parseDurationString(durationText);
  const displayDuration = parsed.valid ? parsed.normalized : '12:34';
  const scale = w / 360;

  // 1. Rounded-corner crop mask (visualizes pixels clipped on Home Feed cards)
  if (overlays.roundedCorners) {
    const r = Math.round(geom.cornerRadiusFracH * h);
    ctx.save();
    ctx.fillStyle = 'rgba(220, 38, 38, 0.38)';
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.moveTo(r, 0);
    ctx.lineTo(w - r, 0);
    ctx.quadraticCurveTo(w, 0, w, r);
    ctx.lineTo(w, h - r);
    ctx.quadraticCurveTo(w, h, w - r, h);
    ctx.lineTo(r, h);
    ctx.quadraticCurveTo(0, h, 0, h - r);
    ctx.lineTo(0, r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.closePath();
    ctx.fill('evenodd');

    ctx.strokeStyle = 'rgba(248, 113, 113, 0.9)';
    ctx.lineWidth = Math.max(2, scale * 0.8);
    drawRoundedRect(ctx, 1, 1, w - 2, h - 2, r);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Rule-of-thirds grid
  if (overlays.ruleOfThirds) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.lineWidth = Math.max(1.2, scale * 0.45);
    ctx.setLineDash([8 * scale * 0.35, 6 * scale * 0.35]);
    for (let i = 1; i <= 2; i++) {
      const gx = (w * i) / 3;
      const gy = (h * i) / 3;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    for (let r = 1; r <= 2; r++) {
      for (let c = 1; c <= 2; c++) {
        ctx.beginPath();
        ctx.arc((w * c) / 3, (h * r) / 3, Math.max(4, scale * 1.4), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 3. Title-focus safe rectangle
  if (overlays.titleFocus) {
    const tf = geom.titleFocus;
    ctx.save();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.95)';
    ctx.lineWidth = Math.max(2, scale * 0.75);
    ctx.setLineDash([12, 8]);
    ctx.strokeRect(tf.x * w, tf.y * h, tf.w * w, tf.h * h);
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 4. Bottom progress scrubber bar
  if (overlays.progressBar) {
    const track = geom.progressTrack;
    const bar = geom.progressBar;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.fillRect(track.x * w, track.y * h, track.w * w, Math.ceil(track.h * h));
    ctx.fillStyle = '#FF0033';
    ctx.fillRect(bar.x * w, bar.y * h, bar.w * w, Math.ceil(bar.h * h));
    ctx.restore();
  }

  // 5. Top-right hover action buttons (Watch Later / Add to Queue)
  if (overlays.hoverActions) {
    const drawActionBox = (rect: { x: number; y: number; w: number; h: number }, isClock: boolean) => {
      const bx = rect.x * w;
      const by = rect.y * h;
      const bw = rect.w * w;
      const bh = rect.h * h;
      ctx.save();
      ctx.fillStyle = 'rgba(15, 15, 15, 0.86)';
      drawRoundedRect(ctx, bx, by, bw, bh, Math.max(4, bw * 0.14));
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = Math.max(1.5, scale * 0.4);
      ctx.stroke();

      const cx = bx + bw / 2;
      const cy = by + bh / 2;
      const iconR = bw * 0.28;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(2, bw * 0.085);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (isClock) {
        ctx.beginPath();
        ctx.arc(cx, cy, iconR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx, cy - iconR * 0.55);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + iconR * 0.45, cy + iconR * 0.25);
        ctx.stroke();
      } else {
        for (let i = -1; i <= 1; i++) {
          const ly = cy + i * (iconR * 0.62);
          ctx.beginPath();
          ctx.moveTo(cx - iconR * 0.9, ly);
          ctx.lineTo(cx + (i === 1 ? iconR * 0.2 : iconR * 0.9), ly);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(cx + iconR * 0.68, cy + iconR * 0.36);
        ctx.lineTo(cx + iconR * 0.68, cy + iconR * 0.92);
        ctx.moveTo(cx + iconR * 0.4, cy + iconR * 0.64);
        ctx.lineTo(cx + iconR * 0.96, cy + iconR * 0.64);
        ctx.stroke();
      }
      ctx.restore();
    };
    drawActionBox(geom.watchLater, true);
    drawActionBox(geom.addToQueue, false);
  }

  // 6. Bottom-right dynamic duration timestamp pill
  if (overlays.timestamp) {
    const px = pill.pxRect.x;
    const py = pill.pxRect.y;
    const pw = pill.pxRect.w;
    const ph = pill.pxRect.h;

    ctx.save();
    // Subtle red collision-zone halo around badge
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.9)';
    ctx.lineWidth = Math.max(2, scale * 0.6);
    drawRoundedRect(ctx, px - 4, py - 4, pw + 8, ph + 8, Math.max(6, ph * 0.26));
    ctx.stroke();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.86)';
    drawRoundedRect(ctx, px, py, pw, ph, Math.max(4, ph * 0.22));
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    const fontSize = Math.max(10, Math.round(12 * scale));
    ctx.font = `600 ${fontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(displayDuration, px + pw / 2, py + ph / 2 + 1);
    ctx.restore();
  }
}

function formatStatusLabel(status: AuditStatus, ui: AppProps['ui']): string {
  if (status === 'pass') return ui.statusPass;
  if (status === 'warn') return ui.statusWarn;
  return ui.statusFail;
}

function statusColor(status: AuditStatus): string {
  if (status === 'pass') return '#10B981';
  if (status === 'warn') return '#F59E0B';
  return '#EF4444';
}

function statusBg(status: AuditStatus): string {
  if (status === 'pass') return 'rgba(16, 185, 129, 0.14)';
  if (status === 'warn') return 'rgba(245, 158, 11, 0.16)';
  return 'rgba(239, 68, 68, 0.14)';
}

function formatClutterLevel(level: ImageQualityMetrics['clutterLevel'], ui: AppProps['ui']): string {
  if (level === 'clean') return ui.levelClean;
  if (level === 'balanced') return ui.levelBalanced;
  return ui.levelBusy;
}

function formatContrastLevel(level: ImageQualityMetrics['contrastLevel'], ui: AppProps['ui']): string {
  if (level === 'punchy') return ui.levelPunchy;
  if (level === 'good') return ui.levelGood;
  return ui.levelLow;
}

function formatRiskLevel(level: ImageQualityMetrics['timestampRiskLevel'], ui: AppProps['ui']): string {
  if (level === 'low') return ui.levelLow;
  if (level === 'moderate') return ui.levelModerate;
  return ui.levelHigh;
}

function FeedCardPreview({
  asset,
  title,
  channel,
  views,
  durationText,
  watchedPercent,
  overlays,
  theme,
  context,
  ui,
  cardWidthPx,
  horizontal = false,
}: {
  asset: ThumbnailAsset;
  title: string;
  channel: string;
  views: string;
  durationText: string;
  watchedPercent: number;
  overlays: OverlayToggles;
  theme: PreviewTheme;
  context: 'desktop' | 'mobile' | 'sidebar' | 'tv';
  ui: AppProps['ui'];
  cardWidthPx?: number;
  horizontal?: boolean;
}) {
  const palette = YOUTUBE_THEMES[theme];
  const parsedDuration = parseDurationString(durationText);
  const label = parsedDuration.valid ? parsedDuration.normalized : '12:34';
  const radiusPx = overlays.roundedCorners
    ? context === 'mobile'
      ? 0
      : context === 'sidebar'
        ? 8
        : context === 'tv'
          ? 16
          : 12
    : 0;
  const badgeFontPx = context === 'sidebar' ? 10 : context === 'tv' ? 15 : 12;
  const badgeInsetPx = context === 'sidebar' ? 4 : context === 'tv' ? 10 : 8;
  const badgePadX = context === 'sidebar' ? 4 : context === 'tv' ? 7 : 5;
  const badgePadY = context === 'sidebar' ? 1 : context === 'tv' ? 3 : 2;
  const hoverBtnPx = context === 'sidebar' ? 20 : context === 'tv' ? 34 : 28;
  const initial = (channel.trim().charAt(0) || 'Y').toUpperCase();

  const thumbStyle: CSSProperties = {
    position: 'relative',
    width: horizontal ? `${PREVIEW_CONTEXT_WIDTHS.sidebar}px` : '100%',
    minWidth: horizontal ? `${PREVIEW_CONTEXT_WIDTHS.sidebar}px` : undefined,
    aspectRatio: '16 / 9',
    overflow: 'hidden',
    borderRadius: `${radiusPx}px`,
    background: palette.thumbMatte,
    flexShrink: 0,
  };

  const titleStyle: CSSProperties = {
    color: palette.textPrimary,
    fontWeight: 600,
    fontSize:
      context === 'sidebar'
        ? '13px'
        : context === 'tv'
          ? '18px'
          : context === 'mobile'
            ? '14px'
            : '15px',
    lineHeight: 1.32,
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
    margin: 0,
    overflowWrap: 'anywhere',
  };

  const metaStyle: CSSProperties = {
    color: palette.textSecondary,
    fontSize: context === 'sidebar' ? '11.5px' : context === 'tv' ? '14px' : '12.5px',
    lineHeight: 1.35,
    margin: '2px 0 0',
    overflowWrap: 'anywhere',
  };

  const containerStyle: CSSProperties = {
    background: palette.surface,
    color: palette.textPrimary,
    borderRadius: context === 'mobile' ? '0px' : '14px',
    border: `1px solid ${palette.border}`,
    padding: context === 'mobile' ? '0 0 12px' : '12px',
    width: '100%',
    maxWidth: cardWidthPx ? `${cardWidthPx + (context === 'mobile' ? 0 : 24)}px` : '100%',
    boxSizing: 'border-box',
    display: horizontal ? 'flex' : 'block',
    gap: horizontal ? '10px' : undefined,
    alignItems: horizontal ? 'flex-start' : undefined,
    // The sidebar card scrolls inside its own wrapper instead of squeezing its text to nothing.
    minWidth: horizontal ? '280px' : 0,
  };

  return (
    <div style={containerStyle}>
      <div style={thumbStyle}>
        <img
          src={asset.previewUrl}
          alt={title}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
        />
        {overlays.hoverActions && (
          <div
            style={{
              position: 'absolute',
              top: `${badgeInsetPx}px`,
              right: `${badgeInsetPx}px`,
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
            }}
          >
            <span
              title={ui.watchLaterLabel}
              style={{
                width: `${hoverBtnPx}px`,
                height: `${hoverBtnPx}px`,
                borderRadius: '4px',
                background: 'rgba(15, 15, 15, 0.85)',
                color: '#FFFFFF',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <IconClock size={Math.round(hoverBtnPx * 0.6)} aria-hidden />
            </span>
            <span
              title={ui.addToQueueLabel}
              style={{
                width: `${hoverBtnPx}px`,
                height: `${hoverBtnPx}px`,
                borderRadius: '4px',
                background: 'rgba(15, 15, 15, 0.85)',
                color: '#FFFFFF',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <IconPlayerPlay size={Math.round(hoverBtnPx * 0.56)} aria-hidden />
            </span>
          </div>
        )}
        {overlays.timestamp && (
          <span
            dir="ltr"
            style={{
              position: 'absolute',
              bottom: `${badgeInsetPx}px`,
              right: `${badgeInsetPx}px`,
              background: 'rgba(0, 0, 0, 0.86)',
              color: '#FFFFFF',
              fontSize: `${badgeFontPx}px`,
              fontWeight: 600,
              lineHeight: 1.2,
              padding: `${badgePadY}px ${badgePadX}px`,
              borderRadius: '4px',
              fontVariantNumeric: 'tabular-nums',
              letterSpacing: '0.02em',
            }}
          >
            {label}
          </span>
        )}
        {overlays.progressBar && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: context === 'tv' ? '5px' : '3px',
              background: 'rgba(255, 255, 255, 0.28)',
            }}
          >
            <div
              style={{
                width: `${clamp(watchedPercent, 0, 100)}%`,
                height: '100%',
                background: '#FF0033',
              }}
            />
          </div>
        )}
      </div>

      {horizontal ? (
        <div style={{ minWidth: 0, flex: 1 }}>
          <p style={titleStyle}>{title}</p>
          <p style={metaStyle}>{channel}</p>
          <p style={metaStyle}>{views}</p>
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            gap: '10px',
            marginTop: '10px',
            paddingInline: context === 'mobile' ? '12px' : 0,
            alignItems: 'flex-start',
          }}
        >
          <div
            aria-hidden
            style={{
              width: context === 'tv' ? '40px' : '34px',
              height: context === 'tv' ? '40px' : '34px',
              borderRadius: '999px',
              background: palette.avatarBg,
              color: palette.textPrimary,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: '14px',
              flexShrink: 0,
            }}
          >
            {initial}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <p style={titleStyle}>{title}</p>
            <p style={metaStyle}>
              {context === 'mobile' ? `${channel} · ${views}` : channel}
            </p>
            {context !== 'mobile' && <p style={metaStyle}>{views}</p>}
          </div>
          <span
            aria-label={ui.feedMoreAria}
            style={{ color: palette.textSecondary, flexShrink: 0, paddingTop: '2px' }}
          >
            <IconDotsVertical size={18} aria-hidden />
          </span>
        </div>
      )}
    </div>
  );
}

export default function App({ lang, ui }: AppProps) {
  const [theme, setTheme] = useState<PreviewTheme>('dark');
  const [activeSlot, setActiveSlot] = useState<ActiveSlot>('a');
  const [compareMode, setCompareMode] = useState(false);

  const [videoTitleA, setVideoTitleA] = useState(ui.defaultTitleA);
  const [videoTitleB, setVideoTitleB] = useState(ui.defaultTitleB);
  const [channelName, setChannelName] = useState(ui.defaultChannel);
  const [viewsText, setViewsText] = useState(ui.defaultViews);
  const [durationText, setDurationText] = useState('12:34');
  const [watchedPercent, setWatchedPercent] = useState(38);
  const [overlays, setOverlays] = useState<OverlayToggles>(DEFAULT_OVERLAYS);

  const [slotA, setSlotA] = useState<ThumbnailAsset | null>(null);
  const [slotB, setSlotB] = useState<ThumbnailAsset | null>(null);
  const [dragTarget, setDragTarget] = useState<ActiveSlot | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>('');

  const [exportFormat, setExportFormat] = useState<ExportFormat>('image/jpeg');
  const [exportQuality, setExportQuality] = useState(86);
  const [estimatedBytes, setEstimatedBytes] = useState<number | null>(null);
  const [isEstimating, setIsEstimating] = useState(false);
  const [exportStatus, setExportStatus] = useState<ExportStatus>({ kind: 'idle', message: '' });

  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputARef = useRef<HTMLInputElement | null>(null);
  const fileInputBRef = useRef<HTMLInputElement | null>(null);
  const objectUrlsRef = useRef<Set<string>>(new Set());

  // Initialize built-in crisp procedural demos immediately (zero upload required)
  useEffect(() => {
    setSlotA(createDemoAsset('a', '12:34'));
    setSlotB(createDemoAsset('b', '12:34'));
    const urls = objectUrlsRef.current;
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
      urls.clear();
    };
  }, []);

  const parsedDuration = useMemo(() => parseDurationString(durationText), [durationText]);
  const effectiveDuration = parsedDuration.valid ? parsedDuration.normalized : '12:34';

  // Re-sample timestamp collision risk dynamically whenever duration string width changes
  const activeAsset = activeSlot === 'a' ? slotA : slotB;

  const activeQuality = useMemo<ImageQualityMetrics | null>(() => {
    if (!activeAsset) return null;
    if (typeof document === 'undefined') return activeAsset.quality;
    return sampleQualityMetrics(
      activeAsset.source,
      activeAsset.width,
      activeAsset.height,
      effectiveDuration,
    );
  }, [activeAsset, effectiveDuration]);

  const auditReport = useMemo<ThumbnailAuditReport | null>(() => {
    if (!activeAsset) return null;
    return auditThumbnailSpec({
      width: activeAsset.width,
      height: activeAsset.height,
      sizeBytes: activeAsset.sizeBytes,
      durationText,
      quality: activeQuality,
    });
  }, [activeAsset, durationText, activeQuality]);

  const pillGeometry = useMemo(
    () => computeTimestampPillGeometry(effectiveDuration, YOUTUBE_IDEAL_WIDTH, YOUTUBE_IDEAL_HEIGHT),
    [effectiveDuration],
  );

  // Render live safe-zone inspector canvas
  useEffect(() => {
    const canvas = stageCanvasRef.current;
    if (!canvas || !activeAsset) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = YOUTUBE_IDEAL_WIDTH;
    canvas.height = YOUTUBE_IDEAL_HEIGHT;
    ctx.clearRect(0, 0, YOUTUBE_IDEAL_WIDTH, YOUTUBE_IDEAL_HEIGHT);
    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(0, 0, YOUTUBE_IDEAL_WIDTH, YOUTUBE_IDEAL_HEIGHT);

    const crop = computeCoverFitRect(
      activeAsset.width,
      activeAsset.height,
      YOUTUBE_IDEAL_WIDTH,
      YOUTUBE_IDEAL_HEIGHT,
    );
    ctx.drawImage(
      activeAsset.source,
      crop.srcX,
      crop.srcY,
      crop.srcW,
      crop.srcH,
      0,
      0,
      YOUTUBE_IDEAL_WIDTH,
      YOUTUBE_IDEAL_HEIGHT,
    );

    drawSafeZoneOverlay(
      ctx,
      YOUTUBE_IDEAL_WIDTH,
      YOUTUBE_IDEAL_HEIGHT,
      overlays,
      effectiveDuration,
      watchedPercent,
    );
  }, [activeAsset, overlays, effectiveDuration, watchedPercent]);

  // Estimate live re-encoded output file size via canvas.toBlob (debounced)
  useEffect(() => {
    if (!activeAsset) {
      setEstimatedBytes(null);
      return;
    }
    let cancelled = false;
    setIsEstimating(true);
    const timer = window.setTimeout(() => {
      const offscreen = document.createElement('canvas');
      offscreen.width = YOUTUBE_IDEAL_WIDTH;
      offscreen.height = YOUTUBE_IDEAL_HEIGHT;
      const ctx = offscreen.getContext('2d');
      if (!ctx) {
        if (!cancelled) setIsEstimating(false);
        return;
      }
      const crop = computeCoverFitRect(
        activeAsset.width,
        activeAsset.height,
        YOUTUBE_IDEAL_WIDTH,
        YOUTUBE_IDEAL_HEIGHT,
      );
      ctx.drawImage(
        activeAsset.source,
        crop.srcX,
        crop.srcY,
        crop.srcW,
        crop.srcH,
        0,
        0,
        YOUTUBE_IDEAL_WIDTH,
        YOUTUBE_IDEAL_HEIGHT,
      );
      const q = exportFormat === 'image/png' ? undefined : clamp(exportQuality, 10, 100) / 100;
      offscreen.toBlob(
        (blob) => {
          if (cancelled) return;
          setEstimatedBytes(blob ? blob.size : null);
          setIsEstimating(false);
        },
        exportFormat,
        q,
      );
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeAsset, exportFormat, exportQuality]);

  const revokeAssetUrl = useCallback((asset: ThumbnailAsset | null) => {
    if (asset?.objectUrl) {
      URL.revokeObjectURL(asset.objectUrl);
      objectUrlsRef.current.delete(asset.objectUrl);
    }
  }, []);

  const loadImageFile = useCallback(
    (slot: ActiveSlot, file: File) => {
      setErrorMessage('');
      setExportStatus({ kind: 'idle', message: '' });

      const validation = validateThumbnailFile({
        name: file.name,
        type: file.type,
        size: file.size,
      });
      if (!validation.ok) {
        if (validation.reason === 'empty') setErrorMessage(ui.errorEmpty);
        else if (validation.reason === 'too_large') setErrorMessage(ui.errorTooLarge);
        else setErrorMessage(ui.errorUnsupported);
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        objectUrlsRef.current.add(objectUrl);
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const quality = sampleQualityMetrics(img, w, h, effectiveDuration);
        const nextAsset: ThumbnailAsset = {
          id: `${slot}-${Date.now()}`,
          name: file.name,
          width: w,
          height: h,
          sizeBytes: file.size,
          source: img,
          previewUrl: objectUrl,
          objectUrl,
          isDemo: false,
          quality,
        };
        if (slot === 'a') {
          setSlotA((prev) => {
            revokeAssetUrl(prev);
            return nextAsset;
          });
        } else {
          setSlotB((prev) => {
            revokeAssetUrl(prev);
            return nextAsset;
          });
        }
        setActiveSlot(slot);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        setErrorMessage(ui.errorDecode);
      };
      img.src = objectUrl;
    },
    [effectiveDuration, revokeAssetUrl, ui.errorDecode, ui.errorEmpty, ui.errorTooLarge, ui.errorUnsupported],
  );

  const handleDrop = useCallback(
    (slot: ActiveSlot, e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDragTarget(null);
      const file = e.dataTransfer.files?.[0];
      if (file) loadImageFile(slot, file);
    },
    [loadImageFile],
  );

  const revertSlotToDemo = useCallback(
    (slot: ActiveSlot) => {
      setErrorMessage('');
      const next = createDemoAsset(slot, effectiveDuration);
      if (slot === 'a') {
        setSlotA((prev) => {
          revokeAssetUrl(prev);
          return next;
        });
      } else {
        setSlotB((prev) => {
          revokeAssetUrl(prev);
          return next;
        });
      }
    },
    [effectiveDuration, revokeAssetUrl],
  );

  const handleLoadDemoPair = useCallback(() => {
    setErrorMessage('');
    setExportStatus({ kind: 'idle', message: '' });
    setSlotA((prev) => {
      revokeAssetUrl(prev);
      return createDemoAsset('a', effectiveDuration);
    });
    setSlotB((prev) => {
      revokeAssetUrl(prev);
      return createDemoAsset('b', effectiveDuration);
    });
  }, [effectiveDuration, revokeAssetUrl]);

  const handleSwapSlots = useCallback(() => {
    setSlotA(slotB);
    setSlotB(slotA);
    setVideoTitleA(videoTitleB);
    setVideoTitleB(videoTitleA);
  }, [slotA, slotB, videoTitleA, videoTitleB]);

  const handleReset = useCallback(() => {
    setTheme('dark');
    setCompareMode(false);
    setOverlays(DEFAULT_OVERLAYS);
    setWatchedPercent(38);
    setDurationText('12:34');
    setVideoTitleA(ui.defaultTitleA);
    setVideoTitleB(ui.defaultTitleB);
    setChannelName(ui.defaultChannel);
    setViewsText(ui.defaultViews);
    setExportFormat('image/jpeg');
    setExportQuality(86);
    setErrorMessage('');
    setExportStatus({ kind: 'idle', message: '' });
  }, [ui.defaultChannel, ui.defaultTitleA, ui.defaultTitleB, ui.defaultViews]);

  const toggleOverlay = useCallback((key: keyof OverlayToggles) => {
    setOverlays((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const downloadBlob = useCallback((blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  }, []);

  const handleDownloadThumbnail = useCallback(() => {
    if (!activeAsset) return;
    setExportStatus({ kind: 'idle', message: '' });
    const canvas = document.createElement('canvas');
    canvas.width = YOUTUBE_IDEAL_WIDTH;
    canvas.height = YOUTUBE_IDEAL_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setExportStatus({ kind: 'error', message: ui.errorExportFailed });
      return;
    }
    const crop = computeCoverFitRect(
      activeAsset.width,
      activeAsset.height,
      YOUTUBE_IDEAL_WIDTH,
      YOUTUBE_IDEAL_HEIGHT,
    );
    ctx.drawImage(
      activeAsset.source,
      crop.srcX,
      crop.srcY,
      crop.srcW,
      crop.srcH,
      0,
      0,
      YOUTUBE_IDEAL_WIDTH,
      YOUTUBE_IDEAL_HEIGHT,
    );
    const q = exportFormat === 'image/png' ? undefined : clamp(exportQuality, 10, 100) / 100;
    const filename = buildExportFilename(activeAsset.name, '1280x720', exportFormat);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setExportStatus({ kind: 'error', message: ui.errorExportFailed });
          return;
        }
        downloadBlob(blob, filename);
        setExportStatus({
          kind: 'ok',
          message: `${ui.exportSuccessMsg} ${filename} (${formatBytes(lang, blob.size)})`,
        });
      },
      exportFormat,
      q,
    );
  }, [
    activeAsset,
    downloadBlob,
    exportFormat,
    exportQuality,
    lang,
    ui.errorExportFailed,
    ui.exportSuccessMsg,
  ]);

  const handleDownloadAuditSheet = useCallback(() => {
    if (!activeAsset || !auditReport) return;
    setExportStatus({ kind: 'idle', message: '' });

    const layout = computeAuditSheetLayout(1600, 1020);
    const canvas = document.createElement('canvas');
    canvas.width = layout.width;
    canvas.height = layout.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setExportStatus({ kind: 'error', message: ui.errorExportFailed });
      return;
    }

    // Background
    ctx.fillStyle = '#0B0F17';
    ctx.fillRect(0, 0, layout.width, layout.height);

    // Header
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 32px system-ui, -apple-system, sans-serif';
    ctx.fillText(ui.auditSheetTitle, layout.padding, 52);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${ui.auditSheetSubtitle} · ${activeAsset.name}`, layout.padding, 82);

    // Readiness score pill top-right
    const scorePillW = 240;
    const scorePillX = layout.width - layout.padding - scorePillW;
    ctx.fillStyle = statusBg(auditReport.overallStatus);
    drawRoundedRect(ctx, scorePillX, 26, scorePillW, 56, 14);
    ctx.fill();
    ctx.strokeStyle = statusColor(auditReport.overallStatus);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = statusColor(auditReport.overallStatus);
    ctx.font = '700 24px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${auditReport.readinessScore}/100 · ${formatStatusLabel(auditReport.overallStatus, ui)}`,
      scorePillX + scorePillW / 2,
      62,
    );
    ctx.textAlign = 'left';

    // Annotated main preview
    const mp = layout.mainPreview;
    ctx.save();
    drawRoundedRect(ctx, mp.x, mp.y, mp.w, mp.h, 12);
    ctx.clip();
    const crop = computeCoverFitRect(activeAsset.width, activeAsset.height, mp.w, mp.h);
    ctx.drawImage(activeAsset.source, crop.srcX, crop.srcY, crop.srcW, crop.srcH, mp.x, mp.y, mp.w, mp.h);
    ctx.translate(mp.x, mp.y);
    drawSafeZoneOverlay(ctx, mp.w, mp.h, overlays, effectiveDuration, watchedPercent);
    ctx.restore();

    // Right sidebar panel
    const sp = layout.sidebarPanel;
    ctx.fillStyle = '#131A26';
    drawRoundedRect(ctx, sp.x, sp.y, sp.w, sp.h + 210, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    let cy = sp.y + 42;
    const tx = sp.x + 28;
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '700 21px system-ui, -apple-system, sans-serif';
    ctx.fillText(ui.auditSheetSpecHeading, tx, cy);
    cy += 34;

    const specRows: Array<{ label: string; value: string; status: AuditStatus }> = [
      {
        label: ui.checkResolution,
        value: `${auditReport.width} × ${auditReport.height} px`,
        status: auditReport.resolutionStatus,
      },
      {
        label: ui.checkAspect,
        value: `${auditReport.aspectLabel} (${formatNumber(lang, auditReport.aspectDeltaPct)}%)`,
        status: auditReport.aspectStatus,
      },
      {
        label: ui.checkFileSize,
        value: formatBytes(lang, auditReport.sizeBytes),
        status: auditReport.fileSizeStatus,
      },
      {
        label: ui.checkDuration,
        value: `${effectiveDuration} (${pillGeometry.widthPx}×${pillGeometry.heightPx} px)`,
        status: auditReport.durationStatus,
      },
    ];

    for (const row of specRows) {
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 15px system-ui, -apple-system, sans-serif';
      ctx.fillText(row.label, tx, cy);
      ctx.fillStyle = statusColor(row.status);
      ctx.font = '700 16px system-ui, -apple-system, sans-serif';
      ctx.fillText(formatStatusLabel(row.status, ui), sp.x + sp.w - 110, cy);
      cy += 24;
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '600 18px system-ui, -apple-system, sans-serif';
      ctx.fillText(row.value, tx, cy);
      cy += 42;
    }

    if (auditReport.quality) {
      cy += 12;
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '700 21px system-ui, -apple-system, sans-serif';
      ctx.fillText(ui.auditSheetVisualHeading, tx, cy);
      cy += 36;

      const visRows = [
        `${ui.metricContrast}: ${formatNumber(lang, auditReport.quality.contrastRatio, { maximumFractionDigits: 2 })}:1`,
        `${ui.metricClutter}: ${auditReport.quality.clutterScore}/100 (${formatClutterLevel(auditReport.quality.clutterLevel, ui)})`,
        `${ui.metricCollision}: ${auditReport.quality.timestampCollisionRisk}/100 (${formatRiskLevel(auditReport.quality.timestampRiskLevel, ui)})`,
        `${ui.metricMeanLuma}: ${formatNumber(lang, auditReport.quality.meanLuminance)} / 255`,
        `${ui.metricDynamicRange}: ${auditReport.quality.dynamicRange} / 255`,
      ];
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '500 16px system-ui, -apple-system, sans-serif';
      for (const line of visRows) {
        ctx.fillText(line, tx, cy);
        cy += 30;
      }
    }

    // 168x94 Up-Next preview strip below main preview
    const sbY = mp.y + mp.h + 44;
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '700 19px system-ui, -apple-system, sans-serif';
    ctx.fillText(ui.auditSheetSidebarLabel, mp.x, sbY);

    ctx.save();
    drawRoundedRect(ctx, mp.x, sbY + 18, 168, 94, 8);
    ctx.clip();
    ctx.drawImage(activeAsset.source, crop.srcX, crop.srcY, crop.srcW, crop.srcH, mp.x, sbY + 18, 168, 94);
    ctx.restore();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 17px system-ui, -apple-system, sans-serif';
    const previewTitle = activeSlot === 'a' ? videoTitleA : videoTitleB;
    ctx.fillText(previewTitle.slice(0, 56), mp.x + 188, sbY + 46);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 15px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${channelName} · ${viewsText}`, mp.x + 188, sbY + 78);

    // Footer note
    ctx.fillStyle = '#64748B';
    ctx.font = '500 15px system-ui, -apple-system, sans-serif';
    ctx.fillText(ui.auditSheetFooter, layout.padding, layout.height - 32);

    const filename = buildExportFilename(activeAsset.name, 'safe-zone-audit', 'image/png');
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setExportStatus({ kind: 'error', message: ui.errorExportFailed });
          return;
        }
        downloadBlob(blob, filename);
        setExportStatus({
          kind: 'ok',
          message: `${ui.exportSheetSuccessMsg} ${filename} (${formatBytes(lang, blob.size)})`,
        });
      },
      'image/png',
    );
  }, [
    activeAsset,
    activeSlot,
    auditReport,
    channelName,
    downloadBlob,
    effectiveDuration,
    lang,
    overlays,
    pillGeometry.heightPx,
    pillGeometry.widthPx,
    ui,
    videoTitleA,
    videoTitleB,
    viewsText,
    watchedPercent,
  ]);

  const exportCompression = useMemo(
    () => (estimatedBytes !== null ? estimateCompressionStatus(estimatedBytes) : null),
    [estimatedBytes],
  );

  const activeTitle = activeSlot === 'a' ? videoTitleA : videoTitleB;
  const acceptAttr = [...ACCEPTED_IMAGE_MIMES, ...ACCEPTED_IMAGE_EXTENSIONS].join(',');

  const renderSlotCard = (slot: ActiveSlot, asset: ThumbnailAsset | null) => {
    const isActive = activeSlot === slot;
    const isDragging = dragTarget === slot;
    const inputRef = slot === 'a' ? fileInputARef : fileInputBRef;

    return (
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragTarget(slot);
        }}
        onDragLeave={() => setDragTarget(null)}
        onDrop={(e) => handleDrop(slot, e)}
        style={{
          border: isDragging
            ? '2px dashed #2563EB'
            : isActive
              ? '2px solid #2563EB'
              : '1px solid var(--line, rgba(128,128,128,0.28))',
          borderRadius: '12px',
          padding: '10px',
          background: isActive ? 'rgba(37, 99, 235, 0.05)' : 'transparent',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          minWidth: 0,
        }}
      >
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            className={isActive ? 'btn primary' : 'btn'}
            style={{ padding: '4px 10px', fontSize: '0.82rem' }}
            onClick={() => setActiveSlot(slot)}
          >
            {slot === 'a' ? ui.slotALabel : ui.slotBLabel}
          </button>
          {asset?.isDemo && (
            <span className="meta" style={{ fontWeight: 600 }}>
              {ui.demoBadge}
            </span>
          )}
        </div>

        <div
          style={{
            position: 'relative',
            aspectRatio: '16 / 9',
            borderRadius: '8px',
            overflow: 'hidden',
            background: '#0F172A',
            cursor: 'pointer',
          }}
          onClick={() => setActiveSlot(slot)}
        >
          {asset && (
            <img
              src={asset.previewUrl}
              alt={slot === 'a' ? ui.slotALabel : ui.slotBLabel}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          )}
        </div>

        <p className="meta" style={{ margin: 0, overflowWrap: 'anywhere' }}>
          {asset
            ? `${asset.width}×${asset.height} · ${formatBytes(lang, asset.sizeBytes)}`
            : slot === 'a'
              ? ui.slotADesc
              : ui.slotBDesc}
          {' · '}
          {ui.dropPrompt}
        </p>

        <div className="actions" style={{ gap: '6px', flexWrap: 'wrap' }}>
          <input
            ref={inputRef}
            type="file"
            accept={acceptAttr}
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) loadImageFile(slot, file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            className="btn"
            style={{ padding: '5px 9px', fontSize: '0.82rem' }}
            onClick={() => inputRef.current?.click()}
          >
            <IconUpload size={15} aria-hidden />
            {ui.chooseFileButton}
          </button>
          {asset && !asset.isDemo && (
            <button
              type="button"
              className="btn"
              style={{ padding: '5px 9px', fontSize: '0.82rem' }}
              onClick={() => revertSlotToDemo(slot)}
            >
              <IconRestore size={15} aria-hidden />
              {ui.revertDemoButton}
            </button>
          )}
        </div>
      </div>
    );
  };

  const overlayOptions: Array<{ key: keyof OverlayToggles; label: string }> = [
    { key: 'timestamp', label: ui.overlayTimestamp },
    { key: 'progressBar', label: ui.overlayProgress },
    { key: 'hoverActions', label: ui.overlayHoverActions },
    { key: 'roundedCorners', label: ui.overlayRoundedCorners },
    { key: 'ruleOfThirds', label: ui.overlayRuleOfThirds },
    { key: 'titleFocus', label: ui.overlayTitleFocus },
  ];

  return (
    <div className="stack" style={{ gap: '1.25rem', minWidth: 0 }}>
      <div className="split" style={{ alignItems: 'start' }}>
        {/* LEFT COLUMN: Stage + Overlays + Metadata */}
        <div className="stack" style={{ minWidth: 0 }}>
          <section className="panel stack" style={{ minWidth: 0 }}>
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <IconPhoto size={20} aria-hidden />
                {ui.stageHeading}
              </h2>
              <div className="actions" style={{ gap: '6px', flexWrap: 'wrap' }} role="group" aria-label={ui.activeSlotLabel}>
                <button
                  type="button"
                  className={activeSlot === 'a' ? 'btn primary' : 'btn'}
                  style={{ padding: '5px 10px', fontSize: '0.84rem' }}
                  onClick={() => setActiveSlot('a')}
                >
                  {ui.slotALabel}
                </button>
                <button
                  type="button"
                  className={activeSlot === 'b' ? 'btn primary' : 'btn'}
                  style={{ padding: '5px 10px', fontSize: '0.84rem' }}
                  onClick={() => setActiveSlot('b')}
                >
                  {ui.slotBLabel}
                </button>
                <button
                  type="button"
                  className={compareMode ? 'btn primary' : 'btn'}
                  style={{ padding: '5px 10px', fontSize: '0.84rem' }}
                  onClick={() => setCompareMode((v) => !v)}
                >
                  <IconLayoutColumns size={16} aria-hidden />
                  {ui.compareToggle}: {compareMode ? ui.compareOn : ui.compareOff}
                </button>
              </div>
            </div>

            <div
              style={{
                width: '100%',
                aspectRatio: '16 / 9',
                borderRadius: '12px',
                overflow: 'hidden',
                background: '#050505',
                border: '1px solid var(--line, rgba(128,128,128,0.22))',
              }}
            >
              <canvas
                ref={stageCanvasRef}
                aria-label={ui.canvasAria}
                style={{ width: '100%', height: '100%', display: 'block' }}
              />
            </div>

            <div
              className="row"
              style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}
            >
              <div className="row" style={{ gap: '14px', flexWrap: 'wrap' }}>
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span
                    aria-hidden
                    style={{
                      width: '11px',
                      height: '11px',
                      borderRadius: '3px',
                      background: '#10B981',
                      display: 'inline-block',
                    }}
                  />
                  {ui.safeZoneLegend}
                </span>
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span
                    aria-hidden
                    style={{
                      width: '11px',
                      height: '11px',
                      borderRadius: '3px',
                      background: '#EF4444',
                      display: 'inline-block',
                    }}
                  />
                  {ui.collisionZoneLegend}
                </span>
              </div>
              <div className="actions" style={{ gap: '6px', flexWrap: 'wrap' }} role="group" aria-label={ui.themeLabel}>
                <button
                  type="button"
                  className={theme === 'dark' ? 'btn primary' : 'btn'}
                  style={{ padding: '5px 10px', fontSize: '0.84rem' }}
                  onClick={() => setTheme('dark')}
                >
                  <IconMoon size={16} aria-hidden />
                  {ui.themeDark}
                </button>
                <button
                  type="button"
                  className={theme === 'light' ? 'btn primary' : 'btn'}
                  style={{ padding: '5px 10px', fontSize: '0.84rem' }}
                  onClick={() => setTheme('light')}
                >
                  <IconSun size={16} aria-hidden />
                  {ui.themeLight}
                </button>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                style={{
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: 'rgba(239, 68, 68, 0.12)',
                  color: '#DC2626',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '0.92rem',
                }}
              >
                <IconAlertTriangle size={18} aria-hidden />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="actions" style={{ flexWrap: 'wrap', gap: '8px' }}>
              <button type="button" className="btn" onClick={handleSwapSlots}>
                <IconArrowsExchange size={16} aria-hidden />
                {ui.swapSlots}
              </button>
              <button type="button" className="btn" onClick={handleLoadDemoPair}>
                <IconPhotoUp size={16} aria-hidden />
                {ui.loadDemoButton}
              </button>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRestore size={16} aria-hidden />
                {ui.resetButton}
              </button>
            </div>
          </section>

          {/* Upload Slots A / B */}
          <section className="panel stack" style={{ minWidth: 0 }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
              <h2 style={{ margin: 0 }}>{ui.slotsHeading}</h2>
              <span className="meta">{ui.acceptedHint}</span>
            </div>
            <div className="pair" style={{ gap: '12px' }}>
              {renderSlotCard('a', slotA)}
              {renderSlotCard('b', slotB)}
            </div>
          </section>

          {/* UI Overlay toggles */}
          <section className="panel stack" style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <IconFocusCentered size={20} aria-hidden />
              {ui.overlaysHeading}
            </h2>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '8px',
              }}
            >
              {overlayOptions.map((item) => {
                const active = overlays[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={active}
                    className={active ? 'btn primary' : 'btn'}
                    style={{
                      justifyContent: 'flex-start',
                      textAlign: 'start',
                      fontSize: '0.86rem',
                      padding: '8px 10px',
                    }}
                    onClick={() => toggleOverlay(item.key)}
                  >
                    {active ? <IconEye size={16} aria-hidden /> : <IconEyeOff size={16} aria-hidden />}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            {overlays.progressBar && (
              <Range
                label={ui.watchedProgressLabel}
                value={watchedPercent}
                min={0}
                max={100}
                step={1}
                unit="%"
                onChange={setWatchedPercent}
              />
            )}
          </section>
        </div>

        {/* RIGHT COLUMN: Metadata + Automated Audit + Export */}
        <div className="stack" style={{ minWidth: 0 }}>
          {/* Automated Spec & Quality Audit */}
          <section className="panel stack" style={{ minWidth: 0 }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                {auditReport?.overallStatus === 'pass' ? (
                  <IconShieldCheck size={20} style={{ color: '#10B981' }} aria-hidden />
                ) : (
                  <IconShieldExclamation
                    size={20}
                    style={{ color: statusColor(auditReport?.overallStatus ?? 'warn') }}
                    aria-hidden
                  />
                )}
                {ui.auditHeading}
              </h2>
              {auditReport && (
                <span
                  style={{
                    padding: '4px 10px',
                    borderRadius: '999px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    color: statusColor(auditReport.overallStatus),
                    background: statusBg(auditReport.overallStatus),
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {formatStatusLabel(auditReport.overallStatus, ui)}
                </span>
              )}
            </div>

            {auditReport && (
              <>
                <div className="pair">
                  <div className="stat">
                    <span className="meta">{ui.readinessLabel}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {auditReport.readinessScore}/100
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.metricTimestampSize}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {pillGeometry.widthPx}×{pillGeometry.heightPx} px
                    </strong>
                  </div>
                </div>

                <div className="stack" style={{ gap: '8px' }}>
                  {[
                    {
                      id: 'resolution',
                      label: ui.checkResolution,
                      status: auditReport.resolutionStatus,
                      actual: `${auditReport.width} × ${auditReport.height} px`,
                      hint:
                        auditReport.resolutionStatus === 'pass'
                          ? ui.resolutionIdealHint
                          : auditReport.resolutionStatus === 'warn'
                            ? ui.resolutionMinHint
                            : ui.resolutionTooSmallHint,
                    },
                    {
                      id: 'aspect',
                      label: ui.checkAspect,
                      status: auditReport.aspectStatus,
                      actual: `${auditReport.aspectLabel} (${formatNumber(lang, auditReport.aspectDeltaPct)}%)`,
                      hint:
                        auditReport.aspectStatus === 'pass'
                          ? ui.aspectIdealHint
                          : auditReport.aspectStatus === 'warn'
                            ? ui.aspectWarnHint
                            : ui.aspectFailHint,
                    },
                    {
                      id: 'fileSize',
                      label: ui.checkFileSize,
                      status: auditReport.fileSizeStatus,
                      actual:
                        auditReport.fileSizeOverLimitBytes > 0
                          ? `${formatBytes(lang, auditReport.sizeBytes)} (+${formatBytes(lang, auditReport.fileSizeOverLimitBytes)} ${ui.overLimitSuffix})`
                          : `${formatBytes(lang, auditReport.sizeBytes)} (${formatPercent(lang, auditReport.sizeBytes / YOUTUBE_MAX_BYTES)} ${ui.underLimitSuffix})`,
                      hint:
                        auditReport.fileSizeStatus === 'pass'
                          ? ui.fileSizePassHint
                          : auditReport.fileSizeStatus === 'warn'
                            ? ui.fileSizeWarnHint
                            : ui.fileSizeFailHint,
                    },
                    {
                      id: 'duration',
                      label: ui.checkDuration,
                      status: auditReport.durationStatus,
                      actual: `${effectiveDuration} · ${pillGeometry.marginPx} ${ui.pxMarginSuffix}`,
                      hint: auditReport.durationInfo.valid
                        ? ui.durationValidHint
                        : ui.durationInvalidHint,
                    },
                  ].map((check) => (
                    <div
                      key={check.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: '10px',
                        padding: '9px 11px',
                        borderRadius: '10px',
                        border: '1px solid var(--line, rgba(128,128,128,0.22))',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{check.label}</div>
                        <div className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {check.actual}
                        </div>
                        <div className="meta" style={{ marginTop: '2px' }}>
                          {check.hint}
                        </div>
                      </div>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '3px 8px',
                          borderRadius: '999px',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          color: statusColor(check.status),
                          background: statusBg(check.status),
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}
                      >
                        {check.status === 'pass' ? (
                          <IconCheck size={13} aria-hidden />
                        ) : (
                          <IconAlertTriangle size={13} aria-hidden />
                        )}
                        {formatStatusLabel(check.status, ui)}
                      </span>
                    </div>
                  ))}
                </div>

                {auditReport.quality && (
                  <div className="stack" style={{ gap: '8px', marginTop: '4px' }}>
                    <h3 style={{ margin: 0, fontSize: '0.95rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <IconContrast size={17} aria-hidden />
                      {ui.qualityHeading}
                    </h3>
                    <div className="pair">
                      <div className="stat">
                        <span className="meta">{ui.metricContrast}</span>
                        <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatNumber(lang, auditReport.quality.contrastRatio, { maximumFractionDigits: 2 })}:1
                        </strong>
                        <span className="meta">{formatContrastLevel(auditReport.quality.contrastLevel, ui)}</span>
                      </div>
                      <div className="stat">
                        <span className="meta">{ui.metricClutter}</span>
                        <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {auditReport.quality.clutterScore}/100
                        </strong>
                        <span className="meta">{formatClutterLevel(auditReport.quality.clutterLevel, ui)}</span>
                      </div>
                    </div>
                    <div className="pair">
                      <div className="stat">
                        <span className="meta">{ui.metricCollision}</span>
                        <strong
                          style={{
                            fontVariantNumeric: 'tabular-nums',
                            color:
                              auditReport.quality.timestampRiskLevel === 'high'
                                ? '#EF4444'
                                : auditReport.quality.timestampRiskLevel === 'moderate'
                                  ? '#F59E0B'
                                  : '#10B981',
                          }}
                        >
                          {auditReport.quality.timestampCollisionRisk}/100
                        </strong>
                        <span className="meta">
                          {formatRiskLevel(auditReport.quality.timestampRiskLevel, ui)}
                        </span>
                      </div>
                      <div className="stat">
                        <span className="meta">{ui.metricDynamicRange}</span>
                        <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {auditReport.quality.dynamicRange}/255
                        </strong>
                        <span className="meta">
                          {ui.metricEdgeDensity}: {formatPercent(lang, auditReport.quality.edgeDensity)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Feed Card Metadata */}
          <section className="panel stack" style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0 }}>{ui.metadataHeading}</h2>
            <label className="stack" style={{ gap: '4px' }}>
              <span>{ui.videoTitleLabel}</span>
              <input
                type="text"
                maxLength={MAX_TITLE_LENGTH}
                value={activeTitle}
                placeholder={ui.videoTitlePlaceholder}
                onChange={(e) =>
                  activeSlot === 'a'
                    ? setVideoTitleA(e.target.value)
                    : setVideoTitleB(e.target.value)
                }
              />
            </label>
            <div className="pair">
              <label className="stack" style={{ gap: '4px' }}>
                <span>{ui.channelLabel}</span>
                <input
                  type="text"
                  maxLength={MAX_CHANNEL_LENGTH}
                  value={channelName}
                  placeholder={ui.channelPlaceholder}
                  onChange={(e) => setChannelName(e.target.value)}
                />
              </label>
              <label className="stack" style={{ gap: '4px' }}>
                <span>{ui.durationLabel}</span>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={MAX_DURATION_LENGTH}
                  value={durationText}
                  placeholder={ui.durationPlaceholder}
                  onChange={(e) => setDurationText(e.target.value)}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                />
              </label>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {parsedDuration.valid ? ui.durationHint : ui.errorInvalidDuration}
            </p>
            <label className="stack" style={{ gap: '4px' }}>
              <span>{ui.viewsLabel}</span>
              <input
                type="text"
                maxLength={MAX_VIEWS_LENGTH}
                value={viewsText}
                placeholder={ui.viewsPlaceholder}
                onChange={(e) => setViewsText(e.target.value)}
              />
            </label>
          </section>

          {/* Compress & Local Export */}
          <section className="panel stack" style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <IconDownload size={20} aria-hidden />
              {ui.exportHeading}
            </h2>

            <div className="stack" style={{ gap: '6px' }}>
              <span className="meta">{ui.exportFormatLabel}</span>
              <div className="actions" style={{ gap: '6px', flexWrap: 'wrap' }}>
                {(
                  [
                    { id: 'image/jpeg', label: ui.formatJpeg },
                    { id: 'image/webp', label: ui.formatWebp },
                    { id: 'image/png', label: ui.formatPng },
                  ] as const
                ).map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    className={exportFormat === fmt.id ? 'btn primary' : 'btn'}
                    style={{ padding: '6px 12px' }}
                    onClick={() => setExportFormat(fmt.id)}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>

            {exportFormat !== 'image/png' && (
              <Range
                label={ui.qualitySliderLabel}
                value={exportQuality}
                min={20}
                max={100}
                step={2}
                unit="%"
                onChange={setExportQuality}
              />
            )}

            <div className="stat">
              <span className="meta">{ui.estimatedSizeLabel}</span>
              <strong
                dir="ltr"
                style={{
                  fontVariantNumeric: 'tabular-nums',
                  color: exportCompression?.overLimit
                    ? '#EF4444'
                    : exportCompression?.nearLimit
                      ? '#F59E0B'
                      : '#10B981',
                }}
              >
                {isEstimating || estimatedBytes === null
                  ? ui.recalculatingLabel
                  : `${formatBytes(lang, estimatedBytes)} (${formatPercent(lang, estimatedBytes / YOUTUBE_MAX_BYTES)})`}
              </strong>
              <span className="meta">
                {exportCompression?.overLimit
                  ? ui.exportLimitOver
                  : exportCompression?.nearLimit
                    ? ui.exportLimitNear
                    : ui.exportLimitOk}
              </span>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '8px' }}>
              <button
                type="button"
                className="btn primary"
                disabled={!activeAsset}
                onClick={handleDownloadThumbnail}
              >
                <IconDownload size={17} aria-hidden />
                {ui.downloadThumbnailButton}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!activeAsset || !auditReport}
                onClick={handleDownloadAuditSheet}
              >
                <IconLayoutGrid size={17} aria-hidden />
                {ui.downloadAuditSheetButton}
              </button>
            </div>

            {exportStatus.kind !== 'idle' && (
              <div
                role={exportStatus.kind === 'error' ? 'alert' : 'status'}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '0.88rem',
                  color: exportStatus.kind === 'ok' ? '#10B981' : '#EF4444',
                  overflowWrap: 'anywhere',
                }}
              >
                {exportStatus.kind === 'ok' ? (
                  <IconCircleCheck size={17} aria-hidden />
                ) : (
                  <IconAlertTriangle size={17} aria-hidden />
                )}
                <span>{exportStatus.message}</span>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* A/B Side-by-Side Feed Comparison */}
      {compareMode && slotA && slotB && (
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <IconLayoutColumns size={20} aria-hidden />
              {ui.abPreviewHeading}
            </h2>
            <span className="meta">{ui.abPreviewHint}</span>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))',
              gap: '16px',
              background: YOUTUBE_THEMES[theme].surfaceElevated,
              padding: '16px',
              borderRadius: '14px',
              border: `1px solid ${YOUTUBE_THEMES[theme].border}`,
            }}
          >
            <div className="stack" style={{ gap: '8px', minWidth: 0 }}>
              <span className="meta" style={{ fontWeight: 700, color: YOUTUBE_THEMES[theme].textPrimary }}>
                {ui.slotALabel}
              </span>
              <FeedCardPreview
                asset={slotA}
                title={videoTitleA}
                channel={channelName}
                views={viewsText}
                durationText={effectiveDuration}
                watchedPercent={watchedPercent}
                overlays={overlays}
                theme={theme}
                context="desktop"
                ui={ui}
              />
            </div>
            <div className="stack" style={{ gap: '8px', minWidth: 0 }}>
              <span className="meta" style={{ fontWeight: 700, color: YOUTUBE_THEMES[theme].textPrimary }}>
                {ui.slotBLabel}
              </span>
              <FeedCardPreview
                asset={slotB}
                title={videoTitleB}
                channel={channelName}
                views={viewsText}
                durationText={effectiveDuration}
                watchedPercent={watchedPercent}
                overlays={overlays}
                theme={theme}
                context="desktop"
                ui={ui}
              />
            </div>
          </div>
        </section>
      )}

      {/* Multi-Context Real YouTube Feed Previews */}
      {activeAsset && (
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <IconDeviceDesktop size={20} aria-hidden />
              {ui.previewsHeading}
            </h2>
            <span className="meta">
              {theme === 'dark' ? ui.themeDark : ui.themeLight} · {activeSlot === 'a' ? ui.slotALabel : ui.slotBLabel}
            </span>
          </div>

          <div
            style={{
              background: YOUTUBE_THEMES[theme].surfaceElevated,
              padding: '16px',
              borderRadius: '14px',
              border: `1px solid ${YOUTUBE_THEMES[theme].border}`,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))',
              gap: '20px',
              alignItems: 'start',
            }}
          >
            {/* 1. Desktop Home Feed (360px) */}
            <div className="stack" style={{ gap: '8px', minWidth: 0 }}>
              <div className="row" style={{ justifyContent: 'space-between', gap: '6px' }}>
                <strong style={{ fontSize: '0.9rem', color: YOUTUBE_THEMES[theme].textPrimary, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <IconDeviceDesktop size={16} aria-hidden />
                  {ui.contextDesktop}
                </strong>
                <span className="meta" style={{ color: YOUTUBE_THEMES[theme].textSecondary }}>
                  {ui.contextDesktopHint}
                </span>
              </div>
              <FeedCardPreview
                asset={activeAsset}
                title={activeTitle}
                channel={channelName}
                views={viewsText}
                durationText={effectiveDuration}
                watchedPercent={watchedPercent}
                overlays={overlays}
                theme={theme}
                context="desktop"
                cardWidthPx={PREVIEW_CONTEXT_WIDTHS.desktop}
                ui={ui}
              />
            </div>

            {/* 2. Mobile Feed (320px full-width) */}
            <div className="stack" style={{ gap: '8px', minWidth: 0 }}>
              <div className="row" style={{ justifyContent: 'space-between', gap: '6px' }}>
                <strong style={{ fontSize: '0.9rem', color: YOUTUBE_THEMES[theme].textPrimary, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <IconDeviceMobile size={16} aria-hidden />
                  {ui.contextMobile}
                </strong>
                <span className="meta" style={{ color: YOUTUBE_THEMES[theme].textSecondary }}>
                  {ui.contextMobileHint}
                </span>
              </div>
              <FeedCardPreview
                asset={activeAsset}
                title={activeTitle}
                channel={channelName}
                views={viewsText}
                durationText={effectiveDuration}
                watchedPercent={watchedPercent}
                overlays={overlays}
                theme={theme}
                context="mobile"
                cardWidthPx={PREVIEW_CONTEXT_WIDTHS.mobile}
                ui={ui}
              />
            </div>

            {/* 3. Up-Next Sidebar Small Card (168x94 stress test) */}
            <div className="stack" style={{ gap: '8px', minWidth: 0 }}>
              <div className="row" style={{ justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '0.9rem', color: YOUTUBE_THEMES[theme].textPrimary }}>
                  {ui.contextSidebar}
                </strong>
                <span className="meta" style={{ color: YOUTUBE_THEMES[theme].textSecondary }}>
                  {ui.contextSidebarHint} · {ui.sidebarStressBadge}
                </span>
              </div>
              <div className="table-scroll" style={{ paddingBottom: '2px' }}>
                <FeedCardPreview
                  asset={activeAsset}
                  title={activeTitle}
                  channel={channelName}
                  views={viewsText}
                  durationText={effectiveDuration}
                  watchedPercent={watchedPercent}
                  overlays={overlays}
                  theme={theme}
                  context="sidebar"
                  horizontal
                  ui={ui}
                />
              </div>
            </div>

            {/* 4. TV / Living Room Large Card (480px) */}
            <div className="stack" style={{ gap: '8px', minWidth: 0 }}>
              <div className="row" style={{ justifyContent: 'space-between', gap: '6px' }}>
                <strong style={{ fontSize: '0.9rem', color: YOUTUBE_THEMES[theme].textPrimary, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <IconMaximize size={16} aria-hidden />
                  {ui.contextTv}
                </strong>
                <span className="meta" style={{ color: YOUTUBE_THEMES[theme].textSecondary }}>
                  {ui.contextTvHint}
                </span>
              </div>
              <FeedCardPreview
                asset={activeAsset}
                title={activeTitle}
                channel={channelName}
                views={viewsText}
                durationText={effectiveDuration}
                watchedPercent={watchedPercent}
                overlays={overlays}
                theme={theme}
                context="tv"
                cardWidthPx={PREVIEW_CONTEXT_WIDTHS.tv}
                ui={ui}
              />
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
