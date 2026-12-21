import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconDeviceMobile,
  IconDownload,
  IconEye,
  IconInfoCircle,
  IconLayoutGrid,
  IconMaximize,
  IconPalette,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
  IconRestore,
  IconScissors,
  IconShieldCheck,
  IconSparkles,
  IconTerminal2,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ASPECT_PRESETS,
  BOUNDS,
  buildFfmpegCommand,
  buildOutputFilename,
  clamp,
  computeAspectShift,
  computeBlurStackLayout,
  computeCropRect,
  computeDemoSceneState,
  computeDragPan,
  computeLetterboxLayout,
  computeOutputDimensions,
  computeSafeZoneOverlap,
  computeSafeZoneRects,
  FRAMING_MODES,
  isAcceptedVideoFile,
  isValidHexColor,
  normalizeHexColor,
  RESOLUTION_TIERS,
  SAFE_ZONE_PLATFORMS,
  validateSourceDimensions,
  type AspectPresetId,
  type FramingMode,
  type LetterboxStyle,
  type PixelRect,
  type ResolutionTierId,
  type SafeZonePlatform,
  type SafeZoneRects,
} from './cropMath';

type SourceKind = 'demo' | 'file';

type StatusBanner = {
  kind: 'info' | 'ok' | 'error';
  text: string;
};

type DragState = {
  active: boolean;
  pointerId: number;
  startX: number;
  startY: number;
  startPanX: number;
  startPanY: number;
};

type ExportResult = {
  url: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
};

type MediaStreamWithCapture = HTMLCanvasElement & {
  captureStream?: (frameRate?: number) => MediaStream;
};

type VideoWithCapture = HTMLVideoElement & {
  captureStream?: () => MediaStream;
  mozCaptureStream?: () => MediaStream;
};

const PRESET_LABEL_KEYS: Record<AspectPresetId, string> = {
  '9:16': 'preset916Label',
  '4:5': 'preset45Label',
  '1:1': 'preset11Label',
  '2:3': 'preset23Label',
  '16:9': 'preset169Label',
};

const RESOLUTION_LABEL_KEYS: Record<ResolutionTierId, string> = {
  high: 'resHighLabel',
  hd: 'resHdLabel',
  compact: 'resCompactLabel',
};

const MODE_LABEL_KEYS: Record<FramingMode, string> = {
  crop: 'modeCrop',
  'blur-stack': 'modeBlurStack',
  letterbox: 'modeLetterbox',
};

const SAFE_ZONE_LABEL_KEYS: Record<SafeZonePlatform, string> = {
  none: 'safeZoneNone',
  tiktok: 'safeZoneTiktok',
  reels: 'safeZoneReels',
  shorts: 'safeZoneShorts',
};

const DEFAULT_BG_COLOR = '#0f172a';
const DEFAULT_BG_COLOR_END = '#1e3a8a';

function pickSupportedRecorderMime(): { mimeType: string; ext: string } | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates: readonly { mime: string; ext: string }[] = [
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=vp9', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
  ];
  for (const item of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(item.mime)) {
        return { mimeType: item.mime, ext: item.ext };
      }
    } catch {
      continue;
    }
  }
  return { mimeType: '', ext: 'webm' };
}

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

/** Synthesizes an animated 16:9 studio presenter scene onto any 2D canvas. */
function renderDemoStudioScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  titleText: string,
  subtitleText: string,
  badgeText: string,
): void {
  const state = computeDemoSceneState(timeSec, BOUNDS.demoDurationSec);

  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#0b1120');
  bgGrad.addColorStop(0.5, '#13203b');
  bgGrad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid lines so crop/pan feels tactile
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = Math.max(1, width / 960);
  const cols = 12;
  const rows = 6;
  for (let i = 1; i < cols; i += 1) {
    const gx = (width / cols) * i;
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let j = 1; j < rows; j += 1) {
    const gy = (height / rows) * j;
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }
  ctx.restore();

  // Warm ambient studio spotlights
  const spotA = ctx.createRadialGradient(
    width * 0.25,
    height * 0.28,
    width * 0.02,
    width * 0.25,
    height * 0.28,
    width * 0.42,
  );
  spotA.addColorStop(0, 'rgba(56, 189, 248, 0.26)');
  spotA.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = spotA;
  ctx.fillRect(0, 0, width, height);

  const spotB = ctx.createRadialGradient(
    width * 0.78,
    height * 0.34,
    width * 0.02,
    width * 0.78,
    height * 0.34,
    width * 0.38,
  );
  spotB.addColorStop(0, 'rgba(244, 114, 182, 0.22)');
  spotB.addColorStop(1, 'rgba(244, 114, 182, 0)');
  ctx.fillStyle = spotB;
  ctx.fillRect(0, 0, width, height);

  // Audio waveform ribbons across mid-background
  ctx.save();
  ctx.lineWidth = Math.max(2, width / 420);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.beginPath();
  for (let x = 0; x <= width; x += Math.max(8, Math.round(width / 80))) {
    const nx = x / width;
    const y =
      height * 0.56 +
      Math.sin(nx * Math.PI * 5 + state.waveOffset) * height * 0.045 +
      Math.cos(nx * Math.PI * 9 - state.waveOffset * 0.7) * height * 0.02;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();

  // Studio floor horizon
  const deskY = height * 0.72;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(0, deskY, width, height - deskY);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.fillRect(0, deskY, width, Math.max(2, height * 0.004));

  // Moving speaker subject
  const sx = width * state.speakerX;
  const sy = height * 0.44 + (state.speakerBobY / 720) * height;
  const headR = height * 0.115;

  // Halo ring behind subject
  ctx.save();
  ctx.strokeStyle = `rgba(99, 102, 241, ${(0.35 + state.pulsePhase * 0.35).toFixed(2)})`;
  ctx.lineWidth = Math.max(3, height * 0.008);
  ctx.beginPath();
  ctx.arc(sx, sy + headR * 0.2, headR * (1.5 + state.pulsePhase * 0.12), 0, Math.PI * 2);
  ctx.stroke();

  // Shoulders / torso silhouette
  const bodyGrad = ctx.createLinearGradient(sx, sy + headR * 0.8, sx, deskY + height * 0.08);
  bodyGrad.addColorStop(0, '#38bdf8');
  bodyGrad.addColorStop(1, '#4f46e5');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(sx, deskY + height * 0.02, headR * 1.48, height * 0.25, 0, Math.PI, 0, false);
  ctx.lineTo(sx + headR * 1.48, deskY + height * 0.02);
  ctx.closePath();
  ctx.fill();

  // Head
  const headGrad = ctx.createRadialGradient(
    sx - headR * 0.28,
    sy - headR * 0.28,
    headR * 0.1,
    sx,
    sy,
    headR,
  );
  headGrad.addColorStop(0, '#fde68a');
  headGrad.addColorStop(0.55, '#fbbf24');
  headGrad.addColorStop(1, '#d97706');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(sx, sy, headR, 0, Math.PI * 2);
  ctx.fill();

  // Subtle rim highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = Math.max(2, height * 0.004);
  ctx.beginPath();
  ctx.arc(sx, sy, headR - 1, -Math.PI * 0.85, -Math.PI * 0.15);
  ctx.stroke();

  // Minimal mic boom marker
  ctx.fillStyle = '#0f172a';
  drawRoundedRect(ctx, sx + headR * 0.85, sy + headR * 1.05, headR * 0.34, headR * 0.56, headR * 0.17);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(sx + headR * 0.94, sy + headR * 1.18, headR * 0.16, headR * 0.08);
  ctx.restore();

  // Side framing corner brackets to showcase wide edges in blur-stack vs crop
  const pad = width * 0.035;
  const br = width * 0.04;
  ctx.save();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.lineWidth = Math.max(2, width / 420);
  // Top-left
  ctx.beginPath();
  ctx.moveTo(pad, pad + br);
  ctx.lineTo(pad, pad);
  ctx.lineTo(pad + br, pad);
  // Top-right
  ctx.moveTo(width - pad - br, pad);
  ctx.lineTo(width - pad, pad);
  ctx.lineTo(width - pad, pad + br);
  // Bottom-left
  ctx.moveTo(pad, height - pad - br);
  ctx.lineTo(pad, height - pad);
  ctx.lineTo(pad + br, height - pad);
  // Bottom-right
  ctx.moveTo(width - pad - br, height - pad);
  ctx.lineTo(width - pad, height - pad);
  ctx.lineTo(width - pad, height - pad - br);
  ctx.stroke();
  ctx.restore();

  // Top-left LIVE pill & timecode
  ctx.save();
  const pillH = Math.round(height * 0.068);
  const pillY = Math.round(height * 0.06);
  const pillX = Math.round(width * 0.055);
  ctx.font = `700 ${Math.round(height * 0.03)}px system-ui, -apple-system, sans-serif`;
  const badgeW = Math.max(width * 0.16, ctx.measureText(badgeText).width + pillH * 1.2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  drawRoundedRect(ctx, pillX, pillY, badgeW, pillH, pillH / 2);
  ctx.fill();
  ctx.fillStyle = '#f43f5e';
  ctx.beginPath();
  ctx.arc(pillX + pillH * 0.45, pillY + pillH / 2, pillH * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, pillX + pillH * 0.76, pillY + pillH / 2);

  // Top-right timecode chip
  const tcFont = Math.round(height * 0.03);
  ctx.font = `600 ${tcFont}px ui-monospace, SFMono-Regular, monospace`;
  const tcText = `16:9  ${state.timeLabel}`;
  const tcW = ctx.measureText(tcText).width + pillH * 0.8;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
  drawRoundedRect(ctx, width - pillX - tcW, pillY, tcW, pillH, pillH / 2);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.fillText(tcText, width - pillX - tcW + pillH * 0.4, pillY + pillH / 2);
  ctx.restore();

  // Lower-third title bar (great demo for checking TikTok/Reels bottom safe zone!)
  ctx.save();
  const ltX = Math.round(width * 0.055);
  const ltW = Math.round(width * 0.56);
  const ltH = Math.round(height * 0.145);
  const ltY = Math.round(height * 0.79);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  drawRoundedRect(ctx, ltX, ltY, ltW, ltH, Math.round(height * 0.018));
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(ltX, ltY, Math.max(5, Math.round(width * 0.008)), ltH);

  ctx.textBaseline = 'top';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `800 ${Math.round(height * 0.044)}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(titleText, ltX + Math.round(width * 0.025), ltY + Math.round(ltH * 0.18));

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `500 ${Math.round(height * 0.028)}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(subtitleText, ltX + Math.round(width * 0.025), ltY + Math.round(ltH * 0.6));
  ctx.restore();
}

function drawSafeZoneOverlay(
  ctx: CanvasRenderingContext2D,
  zones: SafeZoneRects,
  topLabel: string,
  bottomLabel: string,
  rightLabel: string,
): void {
  const { top, bottom, rightRail } = zones;
  const totalW = top.w;
  const totalH = bottom.y + bottom.h;
  const labelSize = Math.max(11, Math.round(totalW * 0.028));

  ctx.save();
  ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
  ctx.strokeStyle = 'rgba(251, 113, 133, 0.9)';
  ctx.lineWidth = Math.max(1.5, totalW / 360);
  ctx.setLineDash([Math.max(5, totalW / 80), Math.max(4, totalW / 100)]);

  // Top header zone
  ctx.fillRect(top.x, top.y, top.w, top.h);
  ctx.strokeRect(top.x + 1, top.y + 1, top.w - 2, top.h - 2);

  // Bottom caption zone
  ctx.fillRect(bottom.x, bottom.y, bottom.w, bottom.h);
  ctx.strokeRect(bottom.x + 1, bottom.y + 1, bottom.w - 2, bottom.h - 2);

  // Right icon rail
  ctx.fillRect(rightRail.x, rightRail.y, rightRail.w, rightRail.h);
  ctx.strokeRect(rightRail.x + 1, rightRail.y + 1, rightRail.w - 2, rightRail.h - 2);

  // Draw crisp icon placeholder circles inside right rail
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
  const iconR = Math.max(8, rightRail.w * 0.22);
  const iconCx = rightRail.x + rightRail.w / 2;
  for (let i = 0; i < 4; i += 1) {
    const cy = rightRail.y + ((i + 0.5) / 4) * rightRail.h;
    ctx.beginPath();
    ctx.arc(iconCx, cy, iconR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Labels
  ctx.font = `700 ${labelSize}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff1f2';
  ctx.fillText(topLabel, totalW / 2, top.y + top.h / 2);
  ctx.fillText(bottomLabel, totalW / 2, bottom.y + bottom.h / 2);

  // Tiny corner badge inside right rail
  ctx.font = `700 ${Math.max(10, Math.round(totalW * 0.022))}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(rightLabel, iconCx, Math.max(rightRail.y + 14, totalH * 0.02 + rightRail.y));
  ctx.restore();
}

function drawRuleOfThirds(
  ctx: CanvasRenderingContext2D,
  rect: PixelRect,
  strokeStyle: string,
): void {
  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = 1;
  for (let i = 1; i <= 2; i += 1) {
    const gx = rect.x + (rect.w / 3) * i;
    const gy = rect.y + (rect.h / 3) * i;
    ctx.beginPath();
    ctx.moveTo(gx, rect.y);
    ctx.lineTo(gx, rect.y + rect.h);
    ctx.moveTo(rect.x, gy);
    ctx.lineTo(rect.x + rect.w, gy);
    ctx.stroke();
  }
  ctx.restore();
}

function renderOutputFrame(params: {
  ctx: CanvasRenderingContext2D;
  sourceCanvas: HTMLCanvasElement | HTMLVideoElement;
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
  mode: FramingMode;
  cropRect: PixelRect;
  blurLayout: ReturnType<typeof computeBlurStackLayout>;
  letterboxLayout: ReturnType<typeof computeLetterboxLayout>;
  blurRadius: number;
  bgBrightness: number;
  letterboxStyle: LetterboxStyle;
  bgColor: string;
  bgColorEnd: string;
  safeZones: SafeZoneRects | null;
  showThirds: boolean;
  safeZoneLabels: { top: string; bottom: string; right: string };
}): void {
  const {
    ctx,
    sourceCanvas,
    targetWidth,
    targetHeight,
    mode,
    cropRect,
    blurLayout,
    letterboxLayout,
    blurRadius,
    bgBrightness,
    letterboxStyle,
    bgColor,
    bgColorEnd,
    safeZones,
    showThirds,
    safeZoneLabels,
  } = params;

  ctx.save();
  ctx.clearRect(0, 0, targetWidth, targetHeight);

  if (mode === 'crop') {
    ctx.drawImage(
      sourceCanvas,
      cropRect.x,
      cropRect.y,
      cropRect.w,
      cropRect.h,
      0,
      0,
      targetWidth,
      targetHeight,
    );
  } else if (mode === 'blur-stack') {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.save();
    const scaledBlur = Math.max(0, blurRadius) * (targetWidth / 1080);
    ctx.filter = `blur(${scaledBlur.toFixed(1)}px) brightness(${bgBrightness.toFixed(2)}) saturate(1.12)`;
    const bg = blurLayout.background;
    ctx.drawImage(sourceCanvas, bg.x, bg.y, bg.w, bg.h);
    ctx.restore();

    // Subtle elevation shadow beneath foreground strip
    const fg = blurLayout.foreground;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = Math.round(targetWidth * 0.03);
    ctx.fillStyle = '#000';
    ctx.fillRect(fg.x, fg.y, fg.w, fg.h);
    ctx.restore();

    ctx.drawImage(sourceCanvas, fg.x, fg.y, fg.w, fg.h);
  } else {
    if (letterboxStyle === 'gradient') {
      const grad = ctx.createLinearGradient(0, 0, targetWidth * 0.35, targetHeight);
      grad.addColorStop(0, bgColor);
      grad.addColorStop(1, bgColorEnd);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = bgColor;
    }
    ctx.fillRect(0, 0, targetWidth, targetHeight);

    const fg = letterboxLayout.foreground;
    ctx.drawImage(sourceCanvas, fg.x, fg.y, fg.w, fg.h);
  }

  if (showThirds) {
    drawRuleOfThirds(
      ctx,
      { x: 0, y: 0, w: targetWidth, h: targetHeight },
      'rgba(255, 255, 255, 0.28)',
    );
  }

  if (safeZones) {
    drawSafeZoneOverlay(ctx, safeZones, safeZoneLabels.top, safeZoneLabels.bottom, safeZoneLabels.right);
  }

  ctx.restore();
}

function formatBytesCompact(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(2)} MB`;
  return `${(bytes / 1_000).toFixed(1)} kB`;
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const fileInputId = useId();
  const bgHexInputId = useId();
  const bgHexEndInputId = useId();

  const [sourceKind, setSourceKind] = useState<SourceKind>('demo');
  const [sourceName, setSourceName] = useState<string>('studio-demo.mp4');
  const [sourceWidth, setSourceWidth] = useState<number>(BOUNDS.demoWidth);
  const [sourceHeight, setSourceHeight] = useState<number>(BOUNDS.demoHeight);
  const [videoDuration, setVideoDuration] = useState<number>(BOUNDS.demoDurationSec);
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [playing, setPlaying] = useState<boolean>(true);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);

  const [presetId, setPresetId] = useState<AspectPresetId>('9:16');
  const [resolutionTier, setResolutionTier] = useState<ResolutionTierId>('high');
  const [mode, setMode] = useState<FramingMode>('crop');

  const [panX, setPanX] = useState<number>(0.5);
  const [panY, setPanY] = useState<number>(0.5);
  const [zoom, setZoom] = useState<number>(1);

  const [blurRadius, setBlurRadius] = useState<number>(28);
  const [bgZoom, setBgZoom] = useState<number>(1.15);
  const [bgBrightness, setBgBrightness] = useState<number>(0.82);
  const [fgOffsetY, setFgOffsetY] = useState<number>(0);

  const [letterboxStyle, setLetterboxStyle] = useState<LetterboxStyle>('gradient');
  const [bgColorInput, setBgColorInput] = useState<string>(DEFAULT_BG_COLOR);
  const [bgColorEndInput, setBgColorEndInput] = useState<string>(DEFAULT_BG_COLOR_END);

  const [safeZone, setSafeZone] = useState<SafeZonePlatform>('tiktok');
  const [showThirds, setShowThirds] = useState<boolean>(true);

  const [demoExportSec, setDemoExportSec] = useState<number>(4);
  const [exporting, setExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [status, setStatus] = useState<StatusBanner>({
    kind: 'info',
    text: ui.statusDemoLoaded,
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const sourceBufferRef = useRef<HTMLCanvasElement | null>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const demoTimeRef = useRef<number>(1.1);
  const lastFrameTsRef = useRef<number>(0);
  const dragRef = useRef<DragState>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    startPanX: 0.5,
    startPanY: 0.5,
  });
  const exportCtrlRef = useRef<{
    recorder: MediaRecorder | null;
    cancelled: boolean;
    rafId: number;
    timerId: number;
  }>({
    recorder: null,
    cancelled: false,
    rafId: 0,
    timerId: 0,
  });

  const bgColorValid = useMemo(() => isValidHexColor(bgColorInput), [bgColorInput]);
  const bgColorEndValid = useMemo(() => isValidHexColor(bgColorEndInput), [bgColorEndInput]);
  const safeBgColor = useMemo(
    () => normalizeHexColor(bgColorInput, DEFAULT_BG_COLOR),
    [bgColorInput],
  );
  const safeBgColorEnd = useMemo(
    () => normalizeHexColor(bgColorEndInput, DEFAULT_BG_COLOR_END),
    [bgColorEndInput],
  );

  const outputDims = useMemo(
    () => computeOutputDimensions(presetId, resolutionTier),
    [presetId, resolutionTier],
  );

  const cropResult = useMemo(
    () =>
      computeCropRect({
        sourceWidth,
        sourceHeight,
        targetWidth: outputDims.width,
        targetHeight: outputDims.height,
        panX,
        panY,
        zoom,
      }),
    [sourceWidth, sourceHeight, outputDims.width, outputDims.height, panX, panY, zoom],
  );

  const blurLayout = useMemo(
    () =>
      computeBlurStackLayout({
        sourceWidth,
        sourceHeight,
        targetWidth: outputDims.width,
        targetHeight: outputDims.height,
        fgOffsetY,
        bgZoom,
      }),
    [sourceWidth, sourceHeight, outputDims.width, outputDims.height, fgOffsetY, bgZoom],
  );

  const letterboxLayout = useMemo(
    () =>
      computeLetterboxLayout({
        sourceWidth,
        sourceHeight,
        targetWidth: outputDims.width,
        targetHeight: outputDims.height,
        fgOffsetY,
      }),
    [sourceWidth, sourceHeight, outputDims.width, outputDims.height, fgOffsetY],
  );

  const activeForegroundRect = useMemo<PixelRect>(() => {
    if (mode === 'crop') {
      return { x: 0, y: 0, w: outputDims.width, h: outputDims.height };
    }
    if (mode === 'blur-stack') return blurLayout.foreground;
    return letterboxLayout.foreground;
  }, [mode, outputDims.width, outputDims.height, blurLayout.foreground, letterboxLayout.foreground]);

  const safeZones = useMemo(
    () => computeSafeZoneRects(safeZone, outputDims.width, outputDims.height),
    [safeZone, outputDims.width, outputDims.height],
  );

  const safeOverlap = useMemo(
    () => computeSafeZoneOverlap(activeForegroundRect, safeZones),
    [activeForegroundRect, safeZones],
  );

  const aspectShift = useMemo(
    () => computeAspectShift(sourceWidth, sourceHeight, outputDims.width, outputDims.height),
    [sourceWidth, sourceHeight, outputDims.width, outputDims.height],
  );

  const ffmpegCommand = useMemo(
    () =>
      buildFfmpegCommand({
        inputFilename: sourceName,
        mode,
        presetId,
        sourceWidth,
        sourceHeight,
        targetWidth: outputDims.width,
        targetHeight: outputDims.height,
        cropRect: cropResult.rect,
        foregroundRect: activeForegroundRect,
        blurRadius,
        bgBrightness,
        letterboxStyle,
        letterboxColor: safeBgColor,
        letterboxColorEnd: safeBgColorEnd,
      }),
    [
      sourceName,
      mode,
      presetId,
      sourceWidth,
      sourceHeight,
      outputDims.width,
      outputDims.height,
      cropResult.rect,
      activeForegroundRect,
      blurRadius,
      bgBrightness,
      letterboxStyle,
      safeBgColor,
      safeBgColorEnd,
    ],
  );

  const previewScale = useMemo(() => {
    const maxPreviewEdge = 540;
    const longest = Math.max(outputDims.width, outputDims.height);
    return longest > maxPreviewEdge ? maxPreviewEdge / longest : 1;
  }, [outputDims.width, outputDims.height]);

  const previewWidth = Math.max(120, Math.round(outputDims.width * previewScale));
  const previewHeight = Math.max(120, Math.round(outputDims.height * previewScale));

  const renderLatest = useCallback(() => {
    const srcCanvas = sourceCanvasRef.current;
    const outCanvas = previewCanvasRef.current;
    if (!srcCanvas || !outCanvas) return;

    const srcCtx = srcCanvas.getContext('2d');
    const outCtx = outCanvas.getContext('2d');
    if (!srcCtx || !outCtx) return;

    let activeSource: HTMLCanvasElement | HTMLVideoElement | null = null;
    if (sourceKind === 'demo') {
      let buf = sourceBufferRef.current;
      if (!buf) {
        buf = document.createElement('canvas');
        sourceBufferRef.current = buf;
      }
      if (buf.width !== BOUNDS.demoWidth || buf.height !== BOUNDS.demoHeight) {
        buf.width = BOUNDS.demoWidth;
        buf.height = BOUNDS.demoHeight;
      }
      const bCtx = buf.getContext('2d');
      if (bCtx) {
        renderDemoStudioScene(
          bCtx,
          buf.width,
          buf.height,
          demoTimeRef.current,
          ui.demoTitle,
          ui.demoSubtitle,
          ui.demoBadge,
        );
      }
      activeSource = buf;
    } else if (videoRef.current && videoRef.current.readyState >= 2) {
      activeSource = videoRef.current;
    }

    if (!activeSource) return;

    // 1. Render source stage with darkened outer mask & draggable crop box
    const sw = srcCanvas.width;
    const sh = srcCanvas.height;
    srcCtx.clearRect(0, 0, sw, sh);
    srcCtx.drawImage(activeSource, 0, 0, sw, sh);

    if (mode === 'crop') {
      const scaleX = sw / sourceWidth;
      const scaleY = sh / sourceHeight;
      const cx = cropResult.rect.x * scaleX;
      const cy = cropResult.rect.y * scaleY;
      const cw = cropResult.rect.w * scaleX;
      const ch = cropResult.rect.h * scaleY;

      srcCtx.save();
      srcCtx.fillStyle = 'rgba(2, 6, 23, 0.62)';
      srcCtx.beginPath();
      srcCtx.rect(0, 0, sw, sh);
      srcCtx.rect(cx, cy, cw, ch);
      srcCtx.fill('evenodd');

      if (showThirds) {
        drawRuleOfThirds(srcCtx, { x: cx, y: cy, w: cw, h: ch }, 'rgba(255, 255, 255, 0.42)');
      }

      srcCtx.strokeStyle = '#38bdf8';
      srcCtx.lineWidth = 2.5;
      srcCtx.strokeRect(cx + 1, cy + 1, Math.max(0, cw - 2), Math.max(0, ch - 2));

      // Corner handles
      const handle = Math.max(8, Math.min(18, cw * 0.1));
      srcCtx.strokeStyle = '#ffffff';
      srcCtx.lineWidth = 3.5;
      srcCtx.beginPath();
      srcCtx.moveTo(cx, cy + handle);
      srcCtx.lineTo(cx, cy);
      srcCtx.lineTo(cx + handle, cy);
      srcCtx.moveTo(cx + cw - handle, cy);
      srcCtx.lineTo(cx + cw, cy);
      srcCtx.lineTo(cx + cw, cy + handle);
      srcCtx.moveTo(cx, cy + ch - handle);
      srcCtx.lineTo(cx, cy + ch);
      srcCtx.lineTo(cx + handle, cy + ch);
      srcCtx.moveTo(cx + cw - handle, cy + ch);
      srcCtx.lineTo(cx + cw, cy + ch);
      srcCtx.lineTo(cx + cw, cy + ch - handle);
      srcCtx.stroke();
      srcCtx.restore();
    } else if (showThirds) {
      drawRuleOfThirds(srcCtx, { x: 0, y: 0, w: sw, h: sh }, 'rgba(255, 255, 255, 0.3)');
    }

    // 2. Render live output preview scaled proportionally
    const pw = outCanvas.width;
    const ph = outCanvas.height;
    const scaledBlur = computeBlurStackLayout({
      sourceWidth,
      sourceHeight,
      targetWidth: pw,
      targetHeight: ph,
      fgOffsetY,
      bgZoom,
    });
    const scaledLetterbox = computeLetterboxLayout({
      sourceWidth,
      sourceHeight,
      targetWidth: pw,
      targetHeight: ph,
      fgOffsetY,
    });
    const scaledSafeZones = computeSafeZoneRects(safeZone, pw, ph);

    renderOutputFrame({
      ctx: outCtx,
      sourceCanvas: activeSource,
      sourceWidth,
      sourceHeight,
      targetWidth: pw,
      targetHeight: ph,
      mode,
      cropRect: cropResult.rect,
      blurLayout: scaledBlur,
      letterboxLayout: scaledLetterbox,
      blurRadius,
      bgBrightness,
      letterboxStyle,
      bgColor: safeBgColor,
      bgColorEnd: safeBgColorEnd,
      safeZones: scaledSafeZones,
      showThirds,
      safeZoneLabels: {
        top: ui.safeZoneTopTag,
        bottom: ui.safeZoneBottomTag,
        right: ui.safeZoneRightTag,
      },
    });
  }, [
    sourceKind,
    sourceWidth,
    sourceHeight,
    mode,
    cropResult.rect,
    showThirds,
    fgOffsetY,
    bgZoom,
    blurRadius,
    bgBrightness,
    letterboxStyle,
    safeBgColor,
    safeBgColorEnd,
    safeZone,
    ui.demoTitle,
    ui.demoSubtitle,
    ui.demoBadge,
    ui.safeZoneTopTag,
    ui.safeZoneBottomTag,
    ui.safeZoneRightTag,
  ]);

  // Animation loop for live demo or loaded video playback
  useEffect(() => {
    let raf = 0;
    lastFrameTsRef.current = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastFrameTsRef.current) / 1000));
      lastFrameTsRef.current = now;
      if (sourceKind === 'demo' && playing) {
        demoTimeRef.current = (demoTimeRef.current + dt) % BOUNDS.demoDurationSec;
      }
      renderLatest();
      if (playing || sourceKind === 'file') {
        raf = requestAnimationFrame(tick);
      }
    };

    renderLatest();
    if (playing) {
      raf = requestAnimationFrame(tick);
    }
    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
  }, [playing, sourceKind, renderLatest]);

  // Sync HTMLVideoElement playback state
  useEffect(() => {
    const video = videoRef.current;
    if (!video || sourceKind !== 'file') return;
    if (playing) {
      video.play().catch(() => {
        setPlaying(false);
      });
    } else {
      video.pause();
    }
  }, [playing, sourceKind, videoUrl]);

  // Cleanup object URLs & active export on unmount
  useEffect(() => {
    return () => {
      const ctrl = exportCtrlRef.current;
      ctrl.cancelled = true;
      if (ctrl.rafId) cancelAnimationFrame(ctrl.rafId);
      if (ctrl.timerId) window.clearTimeout(ctrl.timerId);
      if (ctrl.recorder && ctrl.recorder.state !== 'inactive') {
        try {
          ctrl.recorder.stop();
        } catch {
          // ignore cleanup stop errors
        }
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  useEffect(() => {
    return () => {
      if (exportResult?.url) URL.revokeObjectURL(exportResult.url);
    };
  }, [exportResult]);

  const handleLoadFile = useCallback(
    (file: File | undefined) => {
      if (!file) return;
      if (!isAcceptedVideoFile(file.name, file.type)) {
        setStatus({ kind: 'error', text: ui.errorUnsupportedFile });
        return;
      }
      if (file.size > BOUNDS.maxFileBytes) {
        setStatus({ kind: 'error', text: ui.errorFileTooLarge });
        return;
      }
      const url = URL.createObjectURL(file);
      setVideoUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setSourceKind('file');
      setSourceName(file.name);
      setExportResult(null);
      setPlaying(true);
      setStatus({ kind: 'ok', text: `${ui.statusVideoLoaded} ${file.name}` });
    },
    [ui.errorUnsupportedFile, ui.errorFileTooLarge, ui.statusVideoLoaded],
  );

  const handleVideoMetadata = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!validateSourceDimensions(video.videoWidth, video.videoHeight)) {
      setStatus({ kind: 'error', text: ui.errorVideoLoad });
      return;
    }
    setSourceWidth(video.videoWidth);
    setSourceHeight(video.videoHeight);
    if (Number.isFinite(video.duration) && video.duration > 0) {
      setVideoDuration(video.duration);
    }
    renderLatest();
  }, [renderLatest, ui.errorVideoLoad]);

  const handleVideoError = useCallback(() => {
    setStatus({ kind: 'error', text: ui.errorVideoLoad });
    setSourceKind('demo');
    setSourceName('studio-demo.mp4');
    setSourceWidth(BOUNDS.demoWidth);
    setSourceHeight(BOUNDS.demoHeight);
    setVideoUrl('');
  }, [ui.errorVideoLoad]);

  const handleLoadDemo = useCallback(() => {
    setVideoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
    setSourceKind('demo');
    setSourceName('studio-demo.mp4');
    setSourceWidth(BOUNDS.demoWidth);
    setSourceHeight(BOUNDS.demoHeight);
    setVideoDuration(BOUNDS.demoDurationSec);
    setPlaying(true);
    setExportResult(null);
    setStatus({ kind: 'info', text: ui.statusDemoLoaded });
  }, [ui.statusDemoLoaded]);

  const handleReset = useCallback(() => {
    setPanX(0.5);
    setPanY(0.5);
    setZoom(1);
    setBlurRadius(28);
    setBgZoom(1.15);
    setBgBrightness(0.82);
    setFgOffsetY(0);
    setLetterboxStyle('gradient');
    setBgColorInput(DEFAULT_BG_COLOR);
    setBgColorEndInput(DEFAULT_BG_COLOR_END);
    setStatus({ kind: 'info', text: ui.statusReset });
  }, [ui.statusReset]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (mode !== 'crop') return;
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startPanX: panX,
        startPanY: panY,
      };
    },
    [mode, panX, panY],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const drag = dragRef.current;
      if (!drag.active || drag.pointerId !== e.pointerId) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const next = computeDragPan({
        startPanX: drag.startPanX,
        startPanY: drag.startPanY,
        deltaPxX: e.clientX - drag.startX,
        deltaPxY: e.clientY - drag.startY,
        displayWidth: rect.width,
        displayHeight: rect.height,
        cropRect: cropResult.rect,
        sourceWidth,
        sourceHeight,
      });
      setPanX(next.panX);
      setPanY(next.panY);
    },
    [cropResult.rect, sourceWidth, sourceHeight],
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.pointerId === e.pointerId) {
      dragRef.current.active = false;
      dragRef.current.pointerId = -1;
    }
  }, []);

  const handleCancelExport = useCallback(() => {
    const ctrl = exportCtrlRef.current;
    ctrl.cancelled = true;
    if (ctrl.rafId) cancelAnimationFrame(ctrl.rafId);
    if (ctrl.timerId) window.clearTimeout(ctrl.timerId);
    if (ctrl.recorder && ctrl.recorder.state !== 'inactive') {
      try {
        ctrl.recorder.stop();
      } catch {
        // ignore stop error
      }
    }
    setExporting(false);
    setExportProgress(0);
  }, []);

  const handleExportVideo = useCallback(async () => {
    const mimePick = pickSupportedRecorderMime();
    const offCanvas = document.createElement('canvas') as MediaStreamWithCapture;
    if (!mimePick || typeof offCanvas.captureStream !== 'function') {
      setStatus({ kind: 'error', text: ui.exportUnsupportedError });
      return;
    }

    offCanvas.width = outputDims.width;
    offCanvas.height = outputDims.height;
    const offCtx = offCanvas.getContext('2d');
    if (!offCtx) {
      setStatus({ kind: 'error', text: ui.exportFailedError });
      return;
    }

    const demoBuf = document.createElement('canvas');
    demoBuf.width = BOUNDS.demoWidth;
    demoBuf.height = BOUNDS.demoHeight;
    const demoCtx = demoBuf.getContext('2d');

    const ctrl = exportCtrlRef.current;
    ctrl.cancelled = false;
    setExporting(true);
    setExportProgress(0);
    setExportResult(null);

    try {
      const stream = offCanvas.captureStream(30);
      const videoEl = videoRef.current as VideoWithCapture | null;
      if (sourceKind === 'file' && videoEl) {
        try {
          const vStream = videoEl.captureStream?.() ?? videoEl.mozCaptureStream?.();
          const audioTracks = vStream?.getAudioTracks() ?? [];
          for (const track of audioTracks) {
            stream.addTrack(track);
          }
        } catch {
          // Proceed video-only if audio capture is unavailable
        }
      }

      const chunks: BlobPart[] = [];
      const recorderOptions: MediaRecorderOptions = {
        videoBitsPerSecond: outputDims.width >= 1080 ? 6_000_000 : outputDims.width >= 720 ? 3_500_000 : 2_000_000,
      };
      if (mimePick.mimeType) {
        recorderOptions.mimeType = mimePick.mimeType;
      }

      const recorder = new MediaRecorder(stream, recorderOptions);
      ctrl.recorder = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = () => {
        for (const t of stream.getVideoTracks()) t.stop();
        ctrl.recorder = null;
        if (ctrl.cancelled) {
          setExporting(false);
          setExportProgress(0);
          return;
        }
        const blobType = recorder.mimeType || mimePick.mimeType || 'video/webm';
        const blob = new Blob(chunks, { type: blobType });
        const ext = blobType.includes('mp4') ? 'mp4' : 'webm';
        const filename = buildOutputFilename(sourceName, presetId, mode, ext);
        const url = URL.createObjectURL(blob);
        setExportResult({
          url,
          filename,
          mimeType: blobType,
          sizeBytes: blob.size,
        });
        setExportProgress(100);
        setExporting(false);
        setStatus({ kind: 'ok', text: `${ui.exportReadyLabel}: ${filename}` });
      };

      recorder.onerror = () => {
        ctrl.cancelled = true;
        setExporting(false);
        setStatus({ kind: 'error', text: ui.exportFailedError });
      };

      const targetDurationSec =
        sourceKind === 'demo'
          ? clamp(demoExportSec, 2, 12)
          : clamp(videoDuration, 0.5, 180);

      if (sourceKind === 'file' && videoEl) {
        videoEl.currentTime = 0;
        await videoEl.play().catch(() => {
          // continue even if autoplay policy rejects
        });
      }

      const startTime = performance.now();
      recorder.start(200);

      const drawExportTick = () => {
        if (ctrl.cancelled) return;
        const elapsedSec = (performance.now() - startTime) / 1000;
        const pct = clamp(elapsedSec / targetDurationSec, 0, 1);
        setExportProgress(Math.round(pct * 100));

        let activeSrc: HTMLCanvasElement | HTMLVideoElement | null = null;
        if (sourceKind === 'demo' && demoCtx) {
          renderDemoStudioScene(
            demoCtx,
            demoBuf.width,
            demoBuf.height,
            elapsedSec % BOUNDS.demoDurationSec,
            ui.demoTitle,
            ui.demoSubtitle,
            ui.demoBadge,
          );
          activeSrc = demoBuf;
        } else if (videoEl && videoEl.readyState >= 2) {
          activeSrc = videoEl;
        }

        if (activeSrc) {
          renderOutputFrame({
            ctx: offCtx,
            sourceCanvas: activeSrc,
            sourceWidth,
            sourceHeight,
            targetWidth: outputDims.width,
            targetHeight: outputDims.height,
            mode,
            cropRect: cropResult.rect,
            blurLayout,
            letterboxLayout,
            blurRadius,
            bgBrightness,
            letterboxStyle,
            bgColor: safeBgColor,
            bgColorEnd: safeBgColorEnd,
            safeZones: null,
            showThirds: false,
            safeZoneLabels: {
              top: ui.safeZoneTopTag,
              bottom: ui.safeZoneBottomTag,
              right: ui.safeZoneRightTag,
            },
          });
        }

        const reachedEnd =
          sourceKind === 'file' && videoEl
            ? videoEl.ended || elapsedSec >= targetDurationSec
            : elapsedSec >= targetDurationSec;

        if (reachedEnd) {
          if (recorder.state !== 'inactive') recorder.stop();
          return;
        }
        ctrl.rafId = requestAnimationFrame(drawExportTick);
      };

      ctrl.rafId = requestAnimationFrame(drawExportTick);
    } catch {
      setExporting(false);
      setStatus({ kind: 'error', text: ui.exportFailedError });
    }
  }, [
    outputDims.width,
    outputDims.height,
    sourceKind,
    sourceName,
    presetId,
    mode,
    demoExportSec,
    videoDuration,
    sourceWidth,
    sourceHeight,
    cropResult.rect,
    blurLayout,
    letterboxLayout,
    blurRadius,
    bgBrightness,
    letterboxStyle,
    safeBgColor,
    safeBgColorEnd,
    ui.exportUnsupportedError,
    ui.exportFailedError,
    ui.exportReadyLabel,
    ui.demoTitle,
    ui.demoSubtitle,
    ui.demoBadge,
    ui.safeZoneTopTag,
    ui.safeZoneBottomTag,
    ui.safeZoneRightTag,
  ]);

  const sourceCanvasWidth = 640;
  const sourceCanvasHeight = Math.max(
    180,
    Math.round((sourceCanvasWidth * sourceHeight) / Math.max(1, sourceWidth)),
  );

  const overlapParts: string[] = [];
  if (safeOverlap.top) overlapParts.push(ui.safeZonePartTop);
  if (safeOverlap.bottom) overlapParts.push(ui.safeZonePartBottom);
  if (safeOverlap.rightRail) overlapParts.push(ui.safeZonePartRight);

  const shiftText =
    aspectShift.orientationChange === 'landscape-to-portrait'
      ? ui.shiftLandscapeToPortrait
      : aspectShift.orientationChange === 'portrait-to-landscape'
        ? ui.shiftPortraitToLandscape
        : ui.shiftSame;

  const activeBarsTopBottom =
    mode === 'blur-stack'
      ? `${blurLayout.topBarPx} / ${blurLayout.bottomBarPx}${ui.unitPx}`
      : mode === 'letterbox'
        ? `${letterboxLayout.topBarPx} / ${letterboxLayout.bottomBarPx}${ui.unitPx}`
        : `0 / 0${ui.unitPx}`;

  const activeBarsSide =
    mode === 'blur-stack'
      ? `${blurLayout.leftBarPx} / ${blurLayout.rightBarPx}${ui.unitPx}`
      : mode === 'letterbox'
        ? `${letterboxLayout.leftBarPx} / ${letterboxLayout.rightBarPx}${ui.unitPx}`
        : `0 / 0${ui.unitPx}`;

  const allEven =
    outputDims.width % 2 === 0 &&
    outputDims.height % 2 === 0 &&
    cropResult.rect.w % 2 === 0 &&
    cropResult.rect.h % 2 === 0 &&
    cropResult.rect.x % 2 === 0 &&
    cropResult.rect.y % 2 === 0;

  return (
    <div className="stack" dir={dir}>
      {/* Hidden source video element for local file decoding */}
      {videoUrl && (
        <video
          ref={videoRef}
          src={videoUrl}
          playsInline
          loop={!exporting}
          muted={false}
          crossOrigin="anonymous"
          onLoadedMetadata={handleVideoMetadata}
          onError={handleVideoError}
          style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
          aria-hidden="true"
        />
      )}

      {/* Dropzone & Source Switcher */}
      <section
        className="panel stack"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingFile(true);
        }}
        onDragLeave={() => setIsDraggingFile(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingFile(false);
          handleLoadFile(e.dataTransfer.files?.[0]);
        }}
        style={{
          borderStyle: isDraggingFile ? 'dashed' : undefined,
          borderColor: isDraggingFile ? 'var(--accent, #2563eb)' : undefined,
        }}
      >
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div className="stack" style={{ gap: '0.2rem', flex: '1 1 240px', minWidth: 0 }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconUpload size={18} aria-hidden />
              <span>{ui.dropTitle}</span>
            </strong>
            <span className="meta">{ui.dropHint}</span>
          </div>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <input
              ref={fileInputRef}
              id={fileInputId}
              type="file"
              accept=".mp4,.mov,.webm,.m4v,video/mp4,video/quicktime,video/webm,video/x-m4v"
              style={{ display: 'none' }}
              onChange={(e) => {
                handleLoadFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              className="btn primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={18} aria-hidden />
              {ui.chooseVideoButton}
            </button>
            <button type="button" className="btn" onClick={handleLoadDemo}>
              <IconSparkles size={18} aria-hidden />
              {ui.loadDemoButton}
            </button>
            {sourceKind === 'file' && (
              <button type="button" className="btn" onClick={handleLoadDemo}>
                <IconTrash size={18} aria-hidden />
                {ui.clearVideoButton}
              </button>
            )}
          </div>
        </div>

        <div
          className="row"
          role={status.kind === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          style={{
            gap: '0.45rem',
            alignItems: 'center',
            fontSize: '0.88rem',
            color:
              status.kind === 'error'
                ? 'var(--danger, #dc2626)'
                : status.kind === 'ok'
                  ? 'var(--ok, #059669)'
                  : 'inherit',
          }}
        >
          {status.kind === 'error' ? (
            <IconAlertTriangle size={16} aria-hidden />
          ) : status.kind === 'ok' ? (
            <IconCheck size={16} aria-hidden />
          ) : (
            <IconInfoCircle size={16} aria-hidden />
          )}
          <span style={{ overflowWrap: 'anywhere' }}>
            {status.text} ({sourceWidth}×{sourceHeight})
          </span>
        </div>
      </section>

      {/* Dual Stage: Source Frame + Live Vertical Output */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
          gap: '1rem',
          alignItems: 'start',
        }}
      >
        {/* Left: Source frame with draggable crop box */}
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconScissors size={18} aria-hidden />
              {ui.sourceStageHeading}
            </strong>
            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? <IconPlayerPause size={16} aria-hidden /> : <IconPlayerPlay size={16} aria-hidden />}
                {playing ? ui.pauseButton : ui.playButton}
              </button>
              <button
                type="button"
                className={showThirds ? 'btn primary' : 'btn'}
                aria-pressed={showThirds}
                onClick={() => setShowThirds((v) => !v)}
              >
                <IconLayoutGrid size={16} aria-hidden />
                {ui.thirdsToggleLabel}
              </button>
            </div>
          </div>

          <canvas
            ref={sourceCanvasRef}
            width={sourceCanvasWidth}
            height={sourceCanvasHeight}
            aria-label={ui.sourceCanvasAria}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              width: '100%',
              height: 'auto',
              display: 'block',
              borderRadius: '0.6rem',
              background: '#090d16',
              cursor: mode === 'crop' ? 'grab' : 'default',
              touchAction: mode === 'crop' ? 'none' : 'auto',
            }}
          />
          <p className="meta" style={{ margin: 0 }}>
            {ui.sourceStageHint}
          </p>
        </section>

        {/* Right: Live 9:16 Vertical Output Preview + Safe-Zone Guide */}
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconDeviceMobile size={18} aria-hidden />
              {ui.previewStageHeading}
            </strong>
            <span className="meta" dir="ltr">
              {outputDims.width}×{outputDims.height} ({presetId})
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              padding: '0.5rem',
              borderRadius: '0.6rem',
              background: 'rgba(15, 23, 42, 0.08)',
            }}
          >
            <canvas
              ref={previewCanvasRef}
              width={previewWidth}
              height={previewHeight}
              aria-label={ui.previewCanvasAria}
              style={{
                width: 'auto',
                height: 'auto',
                maxWidth: '100%',
                maxHeight: '440px',
                display: 'block',
                borderRadius: '0.65rem',
                boxShadow: '0 10px 28px rgba(15, 23, 42, 0.25)',
                background: '#090d16',
              }}
            />
          </div>

          {/* Safe-Zone Platform Toggles */}
          <div className="stack" style={{ gap: '0.4rem' }}>
            <span className="meta" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <IconShieldCheck size={15} aria-hidden />
              {ui.safeZoneLabel}
            </span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {SAFE_ZONE_PLATFORMS.map((plat) => (
                <button
                  key={plat}
                  type="button"
                  className={safeZone === plat ? 'btn primary' : 'btn'}
                  aria-pressed={safeZone === plat}
                  onClick={() => setSafeZone(plat)}
                >
                  <IconEye size={15} aria-hidden />
                  {ui[SAFE_ZONE_LABEL_KEYS[plat]]}
                </button>
              ))}
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.safeZonePreviewNote}
            </p>
            {safeZones && (
              <p
                className="meta"
                style={{
                  margin: 0,
                  color: safeOverlap.any ? 'var(--warn, #b45309)' : 'var(--ok, #059669)',
                  fontWeight: 600,
                }}
              >
                {safeOverlap.any
                  ? `${ui.safeZoneOverlapPrefix} ${overlapParts.join(', ')}`
                  : ui.safeZoneClear}
              </p>
            )}
          </div>
        </section>
      </div>

      {/* KPI Summary Cards */}
      <section className="panel">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 155px), 1fr))',
            gap: '0.75rem',
          }}
        >
          <div className="stat">
            <span>{ui.kpiSourceLabel}</span>
            <strong dir="ltr">
              {sourceWidth}×{sourceHeight}
            </strong>
            <span className="meta" dir="ltr">
              {aspectShift.sourceLabel}
            </span>
          </div>
          <div className="stat">
            <span>{ui.kpiOutputLabel}</span>
            <strong dir="ltr">
              {outputDims.width}×{outputDims.height}
            </strong>
            <span className="meta" dir="ltr">
              {aspectShift.targetLabel}
              {mode === 'crop' && cropResult.isUpscaled ? ` · ${ui.kpiUpscaleNote}` : ''}
            </span>
          </div>
          <div className="stat">
            <span>{ui.kpiCropLabel}</span>
            <strong dir="ltr">
              {mode === 'crop'
                ? `${cropResult.rect.w}×${cropResult.rect.h} @ ${cropResult.rect.x},${cropResult.rect.y}`
                : `${sourceWidth}×${sourceHeight} @ 0,0`}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.kpiKeptLabel}</span>
            <strong dir="ltr">
              {mode === 'crop' ? formatPercent(lang, cropResult.areaKeptFraction) : formatPercent(lang, 1)}
            </strong>
            {mode !== 'crop' && <span className="meta">{ui.kpiFullFrame}</span>}
          </div>
          <div className="stat">
            <span>{ui.kpiShiftLabel}</span>
            <strong>{shiftText}</strong>
            <span className="meta" dir="ltr">
              {formatNumber(lang, aspectShift.ratioFactor, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
              {ui.unitZoom}
            </span>
          </div>
        </div>
      </section>

      {/* Framing & Format Controls */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 290px), 1fr))',
          gap: '1rem',
          alignItems: 'start',
        }}
      >
        {/* Aspect Ratio & Resolution */}
        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', gap: '0.4rem' }}>
            <IconMaximize size={18} aria-hidden />
            <strong>{ui.aspectHeading}</strong>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 125px), 1fr))',
              gap: '0.5rem',
            }}
          >
            {ASPECT_PRESETS.map((preset) => {
              const active = presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => setPresetId(preset.id)}
                  style={{
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    padding: '0.55rem 0.7rem',
                    height: 'auto',
                  }}
                >
                  <span>{ui[PRESET_LABEL_KEYS[preset.id]]}</span>
                  <span style={{ fontSize: '0.72rem', opacity: 0.85 }}>
                    {ui[preset.platformHintKey]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="stack" style={{ gap: '0.4rem' }}>
            <span className="meta">{ui.resolutionLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {RESOLUTION_TIERS.map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  className={resolutionTier === tier.id ? 'btn primary' : 'btn'}
                  aria-pressed={resolutionTier === tier.id}
                  onClick={() => setResolutionTier(tier.id)}
                >
                  {ui[RESOLUTION_LABEL_KEYS[tier.id]]}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Framing Mode Controls */}
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAdjustments size={18} aria-hidden />
              {ui.framingHeading}
            </strong>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={15} aria-hidden />
              {ui.resetButton}
            </button>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {FRAMING_MODES.map((m) => (
              <button
                key={m}
                type="button"
                className={mode === m ? 'btn primary' : 'btn'}
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
              >
                {m === 'crop' ? (
                  <IconScissors size={15} aria-hidden />
                ) : m === 'blur-stack' ? (
                  <IconSparkles size={15} aria-hidden />
                ) : (
                  <IconPalette size={15} aria-hidden />
                )}
                {ui[MODE_LABEL_KEYS[m]]}
              </button>
            ))}
          </div>

          {mode === 'crop' && (
            <div className="stack">
              <Range
                label={ui.panXLabel}
                value={Math.round(panX * 100)}
                min={0}
                max={100}
                step={1}
                unit={ui.unitPercent}
                onChange={(v) => setPanX(v / 100)}
              />
              <Range
                label={ui.panYLabel}
                value={Math.round(panY * 100)}
                min={0}
                max={100}
                step={1}
                unit={ui.unitPercent}
                onChange={(v) => setPanY(v / 100)}
              />
              <Range
                label={ui.zoomLabel}
                value={Number(zoom.toFixed(2))}
                min={BOUNDS.zoomMin}
                max={BOUNDS.zoomMax}
                step={BOUNDS.zoomStep}
                unit={ui.unitZoom}
                onChange={(v) => setZoom(v)}
              />
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setPanX(0.5);
                    setPanY(0.5);
                    setZoom(1);
                  }}
                >
                  <IconRefresh size={15} aria-hidden />
                  {ui.centerPanButton}
                </button>
              </div>
            </div>
          )}

          {mode === 'blur-stack' && (
            <div className="stack">
              <Range
                label={ui.blurRadiusLabel}
                value={blurRadius}
                min={BOUNDS.blurMin}
                max={BOUNDS.blurMax}
                step={1}
                unit={ui.unitPx}
                onChange={setBlurRadius}
              />
              <Range
                label={ui.bgZoomLabel}
                value={Number(bgZoom.toFixed(2))}
                min={BOUNDS.bgZoomMin}
                max={BOUNDS.bgZoomMax}
                step={0.01}
                unit={ui.unitZoom}
                onChange={setBgZoom}
              />
              <Range
                label={ui.bgBrightnessLabel}
                value={Math.round(bgBrightness * 100)}
                min={Math.round(BOUNDS.bgBrightnessMin * 100)}
                max={Math.round(BOUNDS.bgBrightnessMax * 100)}
                step={1}
                unit={ui.unitPercent}
                onChange={(v) => setBgBrightness(v / 100)}
              />
              <Range
                label={ui.fgOffsetYLabel}
                value={Math.round(fgOffsetY * 100)}
                min={Math.round(BOUNDS.offsetYMin * 100)}
                max={Math.round(BOUNDS.offsetYMax * 100)}
                step={1}
                unit={ui.unitPercent}
                onChange={(v) => setFgOffsetY(v / 100)}
              />
              <div className="actions">
                <button type="button" className="btn" onClick={() => setFgOffsetY(0)}>
                  <IconRefresh size={15} aria-hidden />
                  {ui.centerOffsetButton}
                </button>
              </div>
            </div>
          )}

          {mode === 'letterbox' && (
            <div className="stack">
              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.letterboxStyleLabel}</span>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={letterboxStyle === 'solid' ? 'btn primary' : 'btn'}
                    aria-pressed={letterboxStyle === 'solid'}
                    onClick={() => setLetterboxStyle('solid')}
                  >
                    {ui.letterboxSolid}
                  </button>
                  <button
                    type="button"
                    className={letterboxStyle === 'gradient' ? 'btn primary' : 'btn'}
                    aria-pressed={letterboxStyle === 'gradient'}
                    onClick={() => setLetterboxStyle('gradient')}
                  >
                    {ui.letterboxGradient}
                  </button>
                </div>
              </div>

              <div className="pair">
                <label htmlFor={bgHexInputId} className="stack" style={{ gap: '0.25rem' }}>
                  <span className="meta">{ui.bgColorLabel}</span>
                  <div className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
                    <input
                      type="color"
                      aria-label={ui.bgColorLabel}
                      value={safeBgColor}
                      onChange={(e) => setBgColorInput(e.target.value)}
                      style={{ width: 42, height: 34, padding: 2 }}
                    />
                    <input
                      id={bgHexInputId}
                      type="text"
                      dir="ltr"
                      value={bgColorInput}
                      onChange={(e) => setBgColorInput(e.target.value)}
                      style={{ minWidth: 0, flex: 1 }}
                    />
                  </div>
                </label>

                {letterboxStyle === 'gradient' && (
                  <label htmlFor={bgHexEndInputId} className="stack" style={{ gap: '0.25rem' }}>
                    <span className="meta">{ui.bgColorEndLabel}</span>
                    <div className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
                      <input
                        type="color"
                        aria-label={ui.bgColorEndLabel}
                        value={safeBgColorEnd}
                        onChange={(e) => setBgColorEndInput(e.target.value)}
                        style={{ width: 42, height: 34, padding: 2 }}
                      />
                      <input
                        id={bgHexEndInputId}
                        type="text"
                        dir="ltr"
                        value={bgColorEndInput}
                        onChange={(e) => setBgColorEndInput(e.target.value)}
                        style={{ minWidth: 0, flex: 1 }}
                      />
                    </div>
                  </label>
                )}
              </div>

              {(!bgColorValid || (letterboxStyle === 'gradient' && !bgColorEndValid)) && (
                <p role="alert" className="meta" style={{ color: 'var(--danger, #dc2626)', margin: 0 }}>
                  {ui.hexInvalidError}
                </p>
              )}

              <Range
                label={ui.fgOffsetYLabel}
                value={Math.round(fgOffsetY * 100)}
                min={Math.round(BOUNDS.offsetYMin * 100)}
                max={Math.round(BOUNDS.offsetYMax * 100)}
                step={1}
                unit={ui.unitPercent}
                onChange={(v) => setFgOffsetY(v / 100)}
              />
            </div>
          )}
        </section>
      </div>

      {/* Offline Vertical Video Exporter */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconDownload size={18} aria-hidden />
            {ui.exportHeading}
          </strong>
          <span className="meta">{ui.exportFormatNote}</span>
        </div>

        {sourceKind === 'demo' && (
          <Range
            label={ui.exportDurationLabel}
            value={demoExportSec}
            min={2}
            max={12}
            step={1}
            unit={ui.unitSec}
            onChange={setDemoExportSec}
          />
        )}

        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {!exporting ? (
            <button type="button" className="btn primary" onClick={handleExportVideo}>
              <IconDownload size={18} aria-hidden />
              {ui.exportVideoButton}
            </button>
          ) : (
            <button type="button" className="btn" onClick={handleCancelExport}>
              <IconPlayerPause size={18} aria-hidden />
              {ui.cancelExportButton}
            </button>
          )}

          {exportResult && !exporting && (
            <a
              className="btn primary"
              href={exportResult.url}
              download={exportResult.filename}
              style={{ textDecoration: 'none' }}
            >
              <IconDownload size={18} aria-hidden />
              {ui.downloadVideoButton} ({formatBytesCompact(exportResult.sizeBytes)})
            </a>
          )}
        </div>

        {exporting && (
          <div className="stack" style={{ gap: '0.35rem' }}>
            <div className="row">
              <span className="meta">{ui.exportProgressLabel}</span>
              <strong dir="ltr">{exportProgress}%</strong>
            </div>
            <progress value={exportProgress} max={100} style={{ width: '100%' }} />
          </div>
        )}
      </section>

      {/* FFmpeg CLI Output */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconTerminal2 size={18} aria-hidden />
            {ui.ffmpegHeading}
          </strong>
          <Copy text={ffmpegCommand} common={common}>
            {ui.copyFfmpegButton}
          </Copy>
        </div>
        <pre
          className="output"
          dir="ltr"
          style={{
            margin: 0,
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
            fontSize: '0.84rem',
          }}
        >
          {ffmpegCommand}
        </pre>
        <p className="meta" style={{ margin: 0 }}>
          {ui.ffmpegHint}
        </p>
      </section>

      {/* Computed Geometry Breakdown Table */}
      <section className="panel stack">
        <strong>{ui.geometryHeading}</strong>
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
                <td>{ui.rowForegroundBox}</td>
                <td dir="ltr">
                  {activeForegroundRect.x}, {activeForegroundRect.y}, {activeForegroundRect.w} ×{' '}
                  {activeForegroundRect.h}
                  {ui.unitPx}
                </td>
              </tr>
              <tr>
                <td>{ui.rowBars}</td>
                <td dir="ltr">{activeBarsTopBottom}</td>
              </tr>
              <tr>
                <td>{ui.rowSideBars}</td>
                <td dir="ltr">{activeBarsSide}</td>
              </tr>
              {mode === 'blur-stack' && (
                <tr>
                  <td>{ui.rowBackgroundCover}</td>
                  <td dir="ltr">
                    {blurLayout.background.w} × {blurLayout.background.h}
                    {ui.unitPx}
                  </td>
                </tr>
              )}
              <tr>
                <td>{ui.rowScaleFactor}</td>
                <td dir="ltr">
                  {formatNumber(lang, cropResult.scaleToOutput, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                  {ui.unitZoom}
                </td>
              </tr>
              <tr>
                <td>{ui.rowEvenCheck}</td>
                <td>{allEven ? ui.rowEvenPass : '—'}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyNote}
        </p>
      </section>
    </div>
  );
}
