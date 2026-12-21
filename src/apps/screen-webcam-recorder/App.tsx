import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCircleCheck,
  IconDeviceDesktop,
  IconDeviceMobile,
  IconDownload,
  IconFlipHorizontal,
  IconInfoCircle,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconShieldLock,
  IconSparkles,
  IconTrash,
  IconVolume,
  IconVolumeOff,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BITRATE_OPTIONS_MBPS,
  CAPTURE_MODES,
  DEFAULT_PIP_CONFIG,
  FPS_OPTIONS,
  INITIAL_RECORDER_STATE,
  MAX_PIP_BORDER_PX,
  MAX_PIP_MARGIN_PX,
  MAX_PIP_SIZE_PERCENT,
  MIN_PIP_BORDER_PX,
  MIN_PIP_MARGIN_PX,
  MIN_PIP_SIZE_PERCENT,
  PIP_BORDER_SWATCHES,
  PIP_CORNERS,
  PIP_SHAPES,
  RESOLUTION_PRESETS,
  buildTakeFilename,
  computeAudioBitrateKbps,
  computeCoverCrop,
  computePipRect,
  estimateFileSizeBytes,
  estimateRecordingRates,
  estimateTotalBitrateBps,
  evaluateCaptureErrorCode,
  formatDuration,
  getResolutionPreset,
  listCodecSupport,
  negotiateMimeType,
  recorderReducer,
  type CaptureErrorCode,
  type CaptureMode,
  type ContainerExtension,
  type ContainerPreference,
  type FpsOption,
  type PipConfig,
  type PipCorner,
  type PipRect,
  type PipShape,
  type ResolutionPresetId,
  type VideoBitrateMbps,
} from './recorder';

type RecordedTake = {
  id: string;
  name: string;
  url: string;
  sizeBytes: number;
  durationSec: number;
  mimeType: string;
  extension: ContainerExtension;
  width: number;
  height: number;
  fps: number;
  sourceKind: 'live' | 'demo';
  createdIso: string;
};

type DemoCardCopy = {
  eyebrow: string;
  title: string;
  subtitle: string;
  metricLabel1: string;
  metricLabel2: string;
  metricLabel3: string;
  metricUnit1: string;
  metricUnit2: string;
  metricValue3: string;
  presenterTag: string;
  demoTag: string;
  timelineLabel: string;
  fpsValue: number;
  bitrateMbps: number;
};

const tabularStyle: CSSProperties = {
  fontVariantNumeric: 'tabular-nums',
  direction: 'ltr',
};

const chipRowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.45rem',
};

const panelHeadStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '0.5rem',
  flexWrap: 'wrap',
};

const fieldLabelStyle: CSSProperties = {
  display: 'block',
  fontSize: '0.84rem',
  fontWeight: 600,
  marginBottom: '0.35rem',
  opacity: 0.9,
};

const toggleLabelStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.45rem',
  fontSize: '0.88rem',
  fontWeight: 500,
  cursor: 'pointer',
};

const ESTIMATOR_DURATIONS_MIN: readonly number[] = [1, 5, 10, 30];

function traceRoundedRect(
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

function drawDemoScreenFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  phaseSec: number,
  copy: DemoCardCopy,
): void {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#09111f');
  bg.addColorStop(0.55, '#0f1e35');
  bg.addColorStop(1, '#10283f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient glow
  const glow = ctx.createRadialGradient(
    width * 0.72,
    height * 0.25,
    width * 0.04,
    width * 0.72,
    height * 0.25,
    width * 0.48,
  );
  glow.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
  glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Subtle dot grid
  const step = Math.max(28, Math.round(width * 0.035));
  ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
  for (let gx = step; gx < width; gx += step) {
    for (let gy = step; gy < height; gy += step) {
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  // Presentation window frame
  const padX = Math.round(width * 0.055);
  const padY = Math.round(height * 0.075);
  const winW = width - padX * 2;
  const winH = height - padY * 2;
  const topBarH = Math.round(winH * 0.085);

  ctx.save();
  traceRoundedRect(ctx, padX, padY, winW, winH, Math.round(width * 0.014));
  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, width * 0.0014);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.stroke();
  ctx.clip();

  // Top chrome bar
  ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
  ctx.fillRect(padX, padY, winW, topBarH);

  const dotR = Math.max(4, Math.round(topBarH * 0.16));
  const dotY = padY + topBarH / 2;
  const dotStart = padX + Math.round(topBarH * 0.52);
  const dotColors: readonly string[] = ['#f87171', '#fbbf24', '#34d399'];
  for (let i = 0; i < dotColors.length; i += 1) {
    ctx.beginPath();
    ctx.arc(dotStart + i * dotR * 3.1, dotY, dotR, 0, Math.PI * 2);
    ctx.fillStyle = dotColors[i];
    ctx.fill();
  }

  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `600 ${Math.max(11, Math.round(width * 0.012))}px ui-monospace, SFMono-Regular, monospace`;
  ctx.fillText(
    `${width}×${height} • ${copy.fpsValue} ${copy.metricUnit1} • ${copy.demoTag}`,
    padX + winW - Math.round(topBarH * 0.45),
    dotY,
  );

  // Content area coordinates
  const bodyX = padX + Math.round(winW * 0.055);
  const bodyY = padY + topBarH + Math.round(winH * 0.09);
  const bodyW = winW - Math.round(winW * 0.11);

  // Eyebrow pill
  const eyeFont = Math.max(10, Math.round(width * 0.0105));
  ctx.font = `700 ${eyeFont}px system-ui, -apple-system, sans-serif`;
  const eyeW = ctx.measureText(copy.eyebrow).width + Math.round(width * 0.024);
  const eyeH = Math.round(eyeFont * 2.15);
  traceRoundedRect(ctx, bodyX, bodyY, eyeW, eyeH, eyeH / 2);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText(copy.eyebrow, bodyX + Math.round(width * 0.012), bodyY + eyeH / 2);

  // Headline & subtitle
  const titleY = bodyY + eyeH + Math.round(height * 0.075);
  ctx.fillStyle = '#f8fafc';
  ctx.font = `800 ${Math.max(18, Math.round(width * 0.036))}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(copy.title, bodyX, titleY);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 ${Math.max(11, Math.round(width * 0.0155))}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(copy.subtitle, bodyX, titleY + Math.round(height * 0.058));

  // Animated bar chart panel on right side
  const chartX = bodyX + Math.round(bodyW * 0.58);
  const chartY = bodyY + Math.round(height * 0.015);
  const chartW = Math.round(bodyW * 0.42);
  const chartH = Math.round(winH * 0.44);

  traceRoundedRect(ctx, chartX, chartY, chartW, chartH, Math.round(width * 0.01));
  ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const barCount = 8;
  const barGap = Math.round(chartW * 0.045);
  const innerPad = Math.round(chartW * 0.08);
  const barW = (chartW - innerPad * 2 - barGap * (barCount - 1)) / barCount;
  const maxBarH = chartH - innerPad * 2;
  for (let i = 0; i < barCount; i += 1) {
    const wave = 0.42 + 0.48 * (0.5 + 0.5 * Math.sin(phaseSec * 1.45 + i * 0.7));
    const h = Math.max(10, Math.round(maxBarH * wave));
    const bx = chartX + innerPad + i * (barW + barGap);
    const by = chartY + chartH - innerPad - h;
    const barGrad = ctx.createLinearGradient(bx, by, bx, by + h);
    barGrad.addColorStop(0, i % 2 === 0 ? '#38bdf8' : '#34d399');
    barGrad.addColorStop(1, 'rgba(30, 64, 175, 0.35)');
    traceRoundedRect(ctx, bx, by, barW, h, Math.min(8, barW / 3));
    ctx.fillStyle = barGrad;
    ctx.fill();
  }

  // Metric cards row on lower-left
  const cardY = titleY + Math.round(height * 0.14);
  const cardH = Math.round(winH * 0.21);
  const cardAreaW = Math.round(bodyW * 0.53);
  const cardGap = Math.round(cardAreaW * 0.04);
  const cardW = (cardAreaW - cardGap * 2) / 3;

  const cards: readonly { label: string; value: string; accent: string }[] = [
    { label: copy.metricLabel1, value: `${copy.fpsValue} ${copy.metricUnit1}`, accent: '#38bdf8' },
    {
      label: copy.metricLabel2,
      value: `${copy.bitrateMbps} ${copy.metricUnit2}`,
      accent: '#34d399',
    },
    { label: copy.metricLabel3, value: copy.metricValue3, accent: '#a78bfa' },
  ];

  for (let i = 0; i < cards.length; i += 1) {
    const cx = bodyX + i * (cardW + cardGap);
    traceRoundedRect(ctx, cx, cardY, cardW, cardH, Math.round(width * 0.008));
    ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = cards[i].accent;
    ctx.fillRect(cx + 12, cardY + 12, Math.max(18, cardW * 0.28), 3);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 ${Math.max(9, Math.round(width * 0.009))}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(cards[i].label, cx + 12, cardY + Math.round(cardH * 0.28));

    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 ${Math.max(11, Math.round(width * 0.0155))}px ui-monospace, SFMono-Regular, monospace`;
    ctx.fillText(cards[i].value, cx + 12, cardY + Math.round(cardH * 0.54));
  }

  // Animated timeline sync strip near bottom
  const railY = padY + winH - Math.round(winH * 0.11);
  const railH = Math.max(6, Math.round(height * 0.012));
  const railW = bodyW;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `600 ${Math.max(10, Math.round(width * 0.01))}px ui-monospace, SFMono-Regular, monospace`;
  ctx.fillText(`${copy.timelineLabel} • ${phaseSec.toFixed(1)}s`, bodyX, railY - 8);

  traceRoundedRect(ctx, bodyX, railY, railW, railH, railH / 2);
  ctx.fillStyle = 'rgba(51, 65, 85, 0.85)';
  ctx.fill();

  const progress = (phaseSec * 0.14) % 1;
  const fillW = Math.max(railH, Math.round(railW * (0.12 + 0.88 * progress)));
  traceRoundedRect(ctx, bodyX, railY, fillW, railH, railH / 2);
  const railGrad = ctx.createLinearGradient(bodyX, railY, bodyX + fillW, railY);
  railGrad.addColorStop(0, '#38bdf8');
  railGrad.addColorStop(1, '#34d399');
  ctx.fillStyle = railGrad;
  ctx.fill();

  ctx.restore();
}

function drawDemoPresenterFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  phaseSec: number,
  mirrored: boolean,
  presenterTag: string,
  showTag: boolean,
): void {
  ctx.save();
  if (mirrored) {
    ctx.translate(x + w, y);
    ctx.scale(-1, 1);
    ctx.translate(-x, -y);
  }

  // Warm studio backdrop
  const bg = ctx.createLinearGradient(x, y, x + w, y + h);
  bg.addColorStop(0, '#1e293b');
  bg.addColorStop(0.55, '#0f172a');
  bg.addColorStop(1, '#1e3a5f');
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);

  // Bokeh studio key light
  const key = ctx.createRadialGradient(
    x + w * 0.3,
    y + h * 0.25,
    w * 0.04,
    x + w * 0.3,
    y + h * 0.25,
    Math.max(w, h) * 0.72,
  );
  key.addColorStop(0, 'rgba(56, 189, 248, 0.38)');
  key.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = key;
  ctx.fillRect(x, y, w, h);

  // Soft warm rim light
  const rim = ctx.createRadialGradient(
    x + w * 0.78,
    y + h * 0.32,
    w * 0.02,
    x + w * 0.78,
    y + h * 0.32,
    Math.max(w, h) * 0.55,
  );
  rim.addColorStop(0, 'rgba(251, 191, 36, 0.26)');
  rim.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = rim;
  ctx.fillRect(x, y, w, h);

  // Presenter gentle motion
  const bob = Math.sin(phaseSec * 1.9) * Math.min(w, h) * 0.014;
  const cx = x + w / 2;
  const baseBottom = y + h;
  const minDim = Math.min(w, h);

  // Shoulders / torso
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.ellipse(cx, baseBottom + minDim * 0.04 + bob * 0.5, minDim * 0.36, minDim * 0.29, 0, 0, Math.PI * 2);
  ctx.fill();

  // Accent collar jacket
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.moveTo(cx - minDim * 0.1, baseBottom - minDim * 0.14 + bob * 0.5);
  ctx.lineTo(cx, baseBottom - minDim * 0.01 + bob * 0.5);
  ctx.lineTo(cx + minDim * 0.1, baseBottom - minDim * 0.14 + bob * 0.5);
  ctx.lineTo(cx + minDim * 0.04, baseBottom + minDim * 0.05);
  ctx.lineTo(cx - minDim * 0.04, baseBottom + minDim * 0.05);
  ctx.closePath();
  ctx.fill();

  // Neck
  ctx.fillStyle = '#d6a488';
  ctx.fillRect(
    cx - minDim * 0.055,
    y + h * 0.56 + bob * 0.7,
    minDim * 0.11,
    minDim * 0.14,
  );

  // Head
  const headY = y + h * 0.42 + bob;
  const headR = minDim * 0.175;
  ctx.fillStyle = '#e5b89c';
  ctx.beginPath();
  ctx.arc(cx, headY, headR, 0, Math.PI * 2);
  ctx.fill();

  // Hair cap
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(cx, headY - headR * 0.16, headR * 1.03, Math.PI * 0.96, Math.PI * 2.04);
  ctx.fill();

  // Friendly minimal eyes + smile (shows mirror direction clearly with asymmetrical wave badge)
  ctx.fillStyle = '#0f172a';
  const eyeOffsetX = headR * 0.34;
  const eyeY = headY - headR * 0.04;
  ctx.beginPath();
  ctx.arc(cx - eyeOffsetX, eyeY, Math.max(1.8, headR * 0.085), 0, Math.PI * 2);
  ctx.arc(cx + eyeOffsetX, eyeY, Math.max(1.8, headR * 0.085), 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#7c4a35';
  ctx.lineWidth = Math.max(1.5, headR * 0.08);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, headY + headR * 0.18, headR * 0.3, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();

  // Asymmetrical accent mic dot on right cheek so mirror flip is visually unmistakable
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(cx + headR * 0.86, headY + headR * 0.48, Math.max(2.5, headR * 0.14), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  if (showTag && presenterTag) {
    const pad = Math.max(10, Math.round(minDim * 0.045));
    const fontSize = Math.max(11, Math.round(minDim * 0.045));
    ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
    const tagW = ctx.measureText(presenterTag).width + fontSize * 1.6;
    const tagH = Math.round(fontSize * 1.9);
    traceRoundedRect(ctx, x + pad, y + h - pad - tagH, tagW, tagH, tagH / 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(presenterTag, x + pad + fontSize * 0.8, y + h - pad - tagH / 2);
  }
}

function drawCoverVideo(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  mirrored: boolean,
): void {
  const crop = computeCoverCrop(video.videoWidth, video.videoHeight, dw, dh);
  ctx.save();
  if (mirrored) {
    ctx.translate(dx + dw, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(video, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, dw, dh);
  } else {
    ctx.drawImage(video, crop.sx, crop.sy, crop.sw, crop.sh, dx, dy, dw, dh);
  }
  ctx.restore();
}

function drawContainVideo(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  canvasW: number,
  canvasH: number,
): void {
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, canvasW, canvasH);
  if (video.videoWidth <= 0 || video.videoHeight <= 0) return;

  const srcRatio = video.videoWidth / video.videoHeight;
  const dstRatio = canvasW / canvasH;
  const drawW = srcRatio > dstRatio ? canvasW : Math.round(canvasH * srcRatio);
  const drawH = srcRatio > dstRatio ? Math.round(canvasW / srcRatio) : canvasH;
  const drawX = Math.round((canvasW - drawW) / 2);
  const drawY = Math.round((canvasH - drawH) / 2);
  ctx.drawImage(video, drawX, drawY, drawW, drawH);
}

function formatErrorByCode(ui: Record<string, string>, code: CaptureErrorCode): string {
  switch (code) {
    case 'not-allowed':
      return ui.errNotAllowed;
    case 'not-found':
      return ui.errNotFound;
    case 'not-readable':
      return ui.errNotReadable;
    case 'overconstrained':
      return ui.errOverconstrained;
    case 'aborted':
      return ui.errAborted;
    case 'unsupported':
      return ui.errUnsupported;
    case 'recorder-unsupported':
      return ui.errRecorderUnsupported;
    default:
      return ui.errUnknown;
  }
}

function getCornerLabel(ui: Record<string, string>, corner: PipCorner): string {
  switch (corner) {
    case 'top-left':
      return ui.cornerTopLeft;
    case 'top-right':
      return ui.cornerTopRight;
    case 'bottom-left':
      return ui.cornerBottomLeft;
    case 'bottom-right':
      return ui.cornerBottomRight;
  }
}

function getShapeLabel(ui: Record<string, string>, shape: PipShape): string {
  switch (shape) {
    case 'circle':
      return ui.shapeCircle;
    case 'rounded':
      return ui.shapeRounded;
    case 'rectangle':
      return ui.shapeRectangle;
  }
}

function getModeLabel(ui: Record<string, string>, mode: CaptureMode): string {
  switch (mode) {
    case 'screen-pip':
      return ui.modeScreenPip;
    case 'screen-only':
      return ui.modeScreenOnly;
    case 'webcam-only':
      return ui.modeWebcamOnly;
  }
}

function getContainerLabel(ui: Record<string, string>, pref: ContainerPreference): string {
  switch (pref) {
    case 'auto':
      return ui.containerAuto;
    case 'mp4':
      return ui.containerMp4;
    case 'webm':
      return ui.containerWebm;
  }
}

function getSafeMediaSupportChecker(): (mime: string) => boolean {
  if (
    typeof MediaRecorder === 'undefined' ||
    typeof MediaRecorder.isTypeSupported !== 'function'
  ) {
    return () => false;
  }
  return (mime: string) => MediaRecorder.isTypeSupported(mime);
}

function stopStreamTracks(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

export default function App({ lang, ui }: AppProps) {
  const dir = getLocale(lang).dir;

  const [mode, setMode] = useState<CaptureMode>('screen-pip');
  const [resolutionId, setResolutionId] = useState<ResolutionPresetId>('1080p');
  const [fps, setFps] = useState<FpsOption>(30);
  const [videoBitrateMbps, setVideoBitrateMbps] = useState<VideoBitrateMbps>(5);
  const [containerPref, setContainerPref] = useState<ContainerPreference>('auto');
  const [micEnabled, setMicEnabled] = useState(true);
  const [systemAudioEnabled, setSystemAudioEnabled] = useState(false);
  const [countdownEnabled, setCountdownEnabled] = useState(true);
  const [pipConfig, setPipConfig] = useState<PipConfig>(DEFAULT_PIP_CONFIG);

  const [liveActive, setLiveActive] = useState(false);
  const [recorderState, dispatch] = useReducer(recorderReducer, INITIAL_RECORDER_STATE);
  const [takes, setTakes] = useState<RecordedTake[]>([]);
  const [editingTakeId, setEditingTakeId] = useState<string>('');
  const [editingTakeName, setEditingTakeName] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [codecSupportReady, setCodecSupportReady] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const webcamVideoRef = useRef<HTMLVideoElement | null>(null);

  const screenStreamRef = useRef<MediaStream | null>(null);
  const webcamStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const mixedAudioCtxRef = useRef<AudioContext | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startWallRef = useRef<number>(0);
  const pendingSourceKindRef = useRef<'live' | 'demo'>('demo');
  const activeElapsedRef = useRef<number>(0);
  const takesRef = useRef<RecordedTake[]>([]);
  const takeCounterRef = useRef<number>(1);
  const stopRequestedRef = useRef<boolean>(false);
  const finishStopRef = useRef<() => void>(() => undefined);

  const activePreset = useMemo(() => getResolutionPreset(resolutionId), [resolutionId]);

  const pipRect: PipRect = useMemo(
    () => computePipRect(activePreset.width, activePreset.height, pipConfig, 16 / 9),
    [activePreset.height, activePreset.width, pipConfig],
  );

  const codecSupportList = useMemo(() => {
    if (!codecSupportReady) {
      return listCodecSupport(() => false);
    }
    return listCodecSupport(getSafeMediaSupportChecker());
  }, [codecSupportReady]);

  const negotiatedCodec = useMemo(() => {
    if (!codecSupportReady) {
      return negotiateMimeType(() => false, containerPref);
    }
    return negotiateMimeType(getSafeMediaSupportChecker(), containerPref);
  }, [codecSupportReady, containerPref]);

  const audioBitrateKbps = useMemo(
    () => computeAudioBitrateKbps(micEnabled, systemAudioEnabled),
    [micEnabled, systemAudioEnabled],
  );

  const totalBitrateBps = useMemo(
    () => estimateTotalBitrateBps(videoBitrateMbps, micEnabled, systemAudioEnabled),
    [micEnabled, systemAudioEnabled, videoBitrateMbps],
  );

  const recordingRates = useMemo(
    () => estimateRecordingRates(videoBitrateMbps, micEnabled, systemAudioEnabled),
    [micEnabled, systemAudioEnabled, videoBitrateMbps],
  );

  const liveEstimatedBytes = useMemo(
    () =>
      estimateFileSizeBytes(
        recorderState.elapsedMs / 1000,
        videoBitrateMbps,
        micEnabled,
        systemAudioEnabled,
      ),
    [micEnabled, recorderState.elapsedMs, systemAudioEnabled, videoBitrateMbps],
  );

  const totalTakesBytes = useMemo(() => {
    const sizes: number[] = takes.map((take) => take.sizeBytes);
    return sizes.reduce((sum, n) => sum + n, 0);
  }, [takes]);

  useEffect(() => {
    setCodecSupportReady(true);
  }, []);

  useEffect(() => {
    takesRef.current = takes;
  }, [takes]);

  useEffect(() => {
    activeElapsedRef.current = recorderState.elapsedMs;
  }, [recorderState.elapsedMs]);

  const closeAudioMixer = useCallback(() => {
    const ctx = mixedAudioCtxRef.current;
    if (ctx) {
      void ctx.close().catch(() => undefined);
      mixedAudioCtxRef.current = null;
    }
  }, []);

  const stopAllCaptureStreams = useCallback(() => {
    stopStreamTracks(screenStreamRef.current);
    screenStreamRef.current = null;
    stopStreamTracks(webcamStreamRef.current);
    webcamStreamRef.current = null;
    stopStreamTracks(micStreamRef.current);
    micStreamRef.current = null;
    closeAudioMixer();

    const sVid = screenVideoRef.current;
    if (sVid) sVid.srcObject = null;
    const wVid = webcamVideoRef.current;
    if (wVid) wVid.srcObject = null;

    setLiveActive(false);
  }, [closeAudioMixer]);

  const stopRecordingInternal = useCallback(() => {
    const activeRecorder = recorderRef.current;
    if (
      activeRecorder &&
      (activeRecorder.state === 'recording' || activeRecorder.state === 'paused')
    ) {
      stopRequestedRef.current = true;
      dispatch({ type: 'BEGIN_STOP' });
      try {
        activeRecorder.stop();
      } catch {
        recorderRef.current = null;
        dispatch({ type: 'STOP_COMPLETE' });
      }
    } else {
      dispatch({ type: 'STOP_COMPLETE' });
    }
  }, []);

  useEffect(() => {
    finishStopRef.current = stopRecordingInternal;
  }, [stopRecordingInternal]);

  // Clean up all media tracks, recorder, and object URLs on unmount
  useEffect(() => {
    return () => {
      const rec = recorderRef.current;
      if (rec && (rec.state === 'recording' || rec.state === 'paused')) {
        try {
          rec.stop();
        } catch {
          // ignore cleanup error
        }
      }
      stopAllCaptureStreams();
      for (const take of takesRef.current) {
        URL.revokeObjectURL(take.url);
      }
    };
  }, [stopAllCaptureStreams]);

  // Main compositing canvas loop (runs seamlessly for both Demo Studio and Live Capture)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = activePreset.width;
    canvas.height = activePreset.height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const startTime = performance.now();
    let rafId = 0;
    let cancelled = false;

    const demoCopy: DemoCardCopy = {
      eyebrow: ui.demoSlideEyebrow,
      title: ui.demoSlideTitle,
      subtitle: ui.demoSlideSubtitle,
      metricLabel1: ui.demoMetricLabel1,
      metricLabel2: ui.demoMetricLabel2,
      metricLabel3: ui.demoMetricLabel3,
      metricUnit1: ui.demoMetricValue1,
      metricUnit2: ui.demoMetricValue2,
      metricValue3: ui.demoMetricValue3,
      presenterTag: ui.demoPresenterTag,
      demoTag: ui.demoLiveTag,
      timelineLabel: ui.demoTimelineLabel,
      fpsValue: fps,
      bitrateMbps: videoBitrateMbps,
    };

    const drawFrame = (nowMs: number) => {
      if (cancelled) return;
      const phaseSec = Math.max(0, (nowMs - startTime) / 1000);
      const w = canvas.width;
      const h = canvas.height;
      const screenEl = screenVideoRef.current;
      const webcamEl = webcamVideoRef.current;

      const hasScreenVideo =
        liveActive &&
        screenEl !== null &&
        screenEl.readyState >= 2 &&
        screenEl.videoWidth > 0 &&
        screenStreamRef.current !== null;

      const hasWebcamVideo =
        liveActive &&
        webcamEl !== null &&
        webcamEl.readyState >= 2 &&
        webcamEl.videoWidth > 0 &&
        webcamStreamRef.current !== null;

      if (mode === 'webcam-only') {
        if (hasWebcamVideo && webcamEl) {
          drawCoverVideo(ctx, webcamEl, 0, 0, w, h, pipConfig.mirrored);
        } else {
          drawDemoPresenterFrame(
            ctx,
            0,
            0,
            w,
            h,
            phaseSec,
            pipConfig.mirrored,
            demoCopy.presenterTag,
            true,
          );
        }
      } else {
        // Screen base layer for both screen-only and screen-pip
        if (hasScreenVideo && screenEl) {
          drawContainVideo(ctx, screenEl, w, h);
        } else {
          drawDemoScreenFrame(ctx, w, h, phaseSec, demoCopy);
        }

        if (mode === 'screen-pip') {
          const aspect =
            hasWebcamVideo && webcamEl && webcamEl.videoHeight > 0
              ? webcamEl.videoWidth / webcamEl.videoHeight
              : 16 / 9;
          const rect = computePipRect(w, h, pipConfig, aspect);

          // Drop shadow under bubble
          ctx.save();
          ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
          ctx.shadowBlur = Math.max(12, Math.round(rect.width * 0.08));
          ctx.shadowOffsetY = Math.max(4, Math.round(rect.width * 0.025));
          traceRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, rect.borderRadius);
          ctx.fillStyle = '#0f172a';
          ctx.fill();
          ctx.restore();

          // Clipped webcam / presenter content
          ctx.save();
          traceRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, rect.borderRadius);
          ctx.clip();
          if (hasWebcamVideo && webcamEl) {
            drawCoverVideo(
              ctx,
              webcamEl,
              rect.x,
              rect.y,
              rect.width,
              rect.height,
              pipConfig.mirrored,
            );
          } else {
            drawDemoPresenterFrame(
              ctx,
              rect.x,
              rect.y,
              rect.width,
              rect.height,
              phaseSec,
              pipConfig.mirrored,
              demoCopy.presenterTag,
              false,
            );
          }
          ctx.restore();

          // Optional bubble border
          if (pipConfig.borderWidthPx > 0 && pipConfig.borderColor !== 'none') {
            ctx.save();
            traceRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, rect.borderRadius);
            ctx.lineWidth = pipConfig.borderWidthPx;
            ctx.strokeStyle = pipConfig.borderColor;
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [activePreset.height, activePreset.width, fps, liveActive, mode, pipConfig, ui, videoBitrateMbps]);

  // Acquire live display, webcam, and/or mic streams
  const acquireLiveSources = useCallback(async (): Promise<boolean> => {
    setErrorMsg('');
    setStatusMsg('');

    if (typeof navigator === 'undefined' || !navigator.mediaDevices) {
      setErrorMsg(ui.errUnsupported);
      return false;
    }

    const needsScreen = mode === 'screen-only' || mode === 'screen-pip';
    const needsWebcam = mode === 'webcam-only' || mode === 'screen-pip';

    if (needsScreen && typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
      setErrorMsg(ui.errUnsupported);
      return false;
    }
    if (needsWebcam && typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setErrorMsg(ui.errUnsupported);
      return false;
    }

    stopAllCaptureStreams();

    try {
      if (needsScreen) {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            width: { ideal: activePreset.width },
            height: { ideal: activePreset.height },
            frameRate: { ideal: fps },
          },
          audio: systemAudioEnabled,
        });
        screenStreamRef.current = displayStream;

        const screenEl = screenVideoRef.current;
        if (screenEl) {
          screenEl.srcObject = displayStream;
          await screenEl.play().catch(() => undefined);
        }

        const [displayTrack] = displayStream.getVideoTracks();
        if (displayTrack) {
          displayTrack.addEventListener('ended', () => {
            if (recorderRef.current && recorderRef.current.state !== 'inactive') {
              setStatusMsg(ui.statusScreenEnded);
              finishStopRef.current();
            } else {
              stopAllCaptureStreams();
            }
          });
        }
      }

      if (needsWebcam) {
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: mode === 'webcam-only' ? activePreset.width : 640 },
            height: { ideal: mode === 'webcam-only' ? activePreset.height : 360 },
            frameRate: { ideal: fps },
          },
          audio: false,
        });
        webcamStreamRef.current = camStream;

        const camEl = webcamVideoRef.current;
        if (camEl) {
          camEl.srcObject = camStream;
          await camEl.play().catch(() => undefined);
        }
      }

      if (micEnabled && typeof navigator.mediaDevices.getUserMedia === 'function') {
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
            },
            video: false,
          });
          micStreamRef.current = micStream;
        } catch {
          // Allow video capture to continue even if microphone is unavailable
          micStreamRef.current = null;
        }
      }

      setLiveActive(true);
      setStatusMsg(ui.statusPreviewStarted);
      return true;
    } catch (err) {
      stopAllCaptureStreams();
      const code = evaluateCaptureErrorCode(err);
      setErrorMsg(formatErrorByCode(ui, code));
      if (code === 'not-allowed') {
        setStatusMsg(ui.statusDemoFallback);
      }
      return false;
    }
  }, [
    activePreset.height,
    activePreset.width,
    fps,
    micEnabled,
    mode,
    stopAllCaptureStreams,
    systemAudioEnabled,
    ui,
  ]);

  const buildMixedAudioTracks = useCallback((sourceKind: 'live' | 'demo'): MediaStreamTrack[] => {
    if (sourceKind === 'demo') return [];
    const micTracks: MediaStreamTrack[] = micStreamRef.current
      ? micStreamRef.current.getAudioTracks().filter((t) => t.readyState === 'live')
      : [];
    const sysTracks: MediaStreamTrack[] =
      systemAudioEnabled && screenStreamRef.current
        ? screenStreamRef.current.getAudioTracks().filter((t) => t.readyState === 'live')
        : [];

    if (micTracks.length === 0 && sysTracks.length === 0) return [];
    if (micTracks.length > 0 && sysTracks.length === 0) return [micTracks[0]];
    if (sysTracks.length > 0 && micTracks.length === 0) return [sysTracks[0]];

    if (typeof AudioContext === 'undefined') {
      return [micTracks[0]];
    }

    try {
      closeAudioMixer();
      const ctx = new AudioContext();
      mixedAudioCtxRef.current = ctx;
      const dest = ctx.createMediaStreamDestination();
      const micSource = ctx.createMediaStreamSource(new MediaStream([micTracks[0]]));
      const sysSource = ctx.createMediaStreamSource(new MediaStream([sysTracks[0]]));
      micSource.connect(dest);
      sysSource.connect(dest);
      return dest.stream.getAudioTracks();
    } catch {
      return [micTracks[0]];
    }
  }, [closeAudioMixer, systemAudioEnabled]);

  const beginActualRecording = useCallback(
    (sourceKind: 'live' | 'demo') => {
      setErrorMsg('');
      const canvas = canvasRef.current;
      if (!canvas) return;

      if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
        setErrorMsg(ui.errRecorderUnsupported);
        dispatch({ type: 'CANCEL' });
        return;
      }

      const canvasStream = canvas.captureStream(fps);
      const audioTracks = buildMixedAudioTracks(sourceKind);
      const combinedTracks: MediaStreamTrack[] = [
        ...canvasStream.getVideoTracks(),
        ...audioTracks,
      ];
      const combinedStream = new MediaStream(combinedTracks);

      const codec = negotiateMimeType(getSafeMediaSupportChecker(), containerPref);
      const recorderOptions: MediaRecorderOptions = {
        videoBitsPerSecond: Math.round(videoBitrateMbps * 1_000_000),
      };
      if (audioTracks.length > 0) {
        recorderOptions.audioBitsPerSecond = Math.round(
          computeAudioBitrateKbps(micEnabled, systemAudioEnabled) * 1000,
        );
      }
      if (codec.mimeType) {
        recorderOptions.mimeType = codec.mimeType;
      }

      try {
        const recorder = new MediaRecorder(combinedStream, recorderOptions);
        chunksRef.current = [];
        stopRequestedRef.current = false;
        recorderRef.current = recorder;
        startWallRef.current = performance.now();

        recorder.ondataavailable = (event: BlobEvent) => {
          if (event.data && event.data.size > 0) {
            chunksRef.current.push(event.data);
          }
        };

        recorder.onerror = () => {
          setErrorMsg(ui.errUnknown);
          stopRecordingInternal();
        };

        recorder.onstop = () => {
          const rawChunks = chunksRef.current;
          chunksRef.current = [];
          recorderRef.current = null;
          closeAudioMixer();
          stopStreamTracks(canvasStream);

          const resolvedMime =
            recorder.mimeType || codec.mimeType || `video/${codec.extension}`;
          const resolvedExt: ContainerExtension = resolvedMime.toLowerCase().includes('mp4')
            ? 'mp4'
            : 'webm';
          const blob = new Blob(rawChunks, { type: resolvedMime });

          if (blob.size <= 0) {
            if (stopRequestedRef.current) {
              setErrorMsg(ui.errEmptyRecording);
            }
            dispatch({ type: 'STOP_COMPLETE' });
            return;
          }

          const url = URL.createObjectURL(blob);
          const nextNum = takeCounterRef.current;
          takeCounterRef.current += 1;
          const durationSec = Math.max(0.1, activeElapsedRef.current / 1000);
          const take: RecordedTake = {
            id: `take-${Date.now()}-${nextNum}`,
            name: `${ui.takesDefaultPrefix} ${nextNum}`,
            url,
            sizeBytes: blob.size,
            durationSec,
            mimeType: resolvedMime,
            extension: resolvedExt,
            width: activePreset.width,
            height: activePreset.height,
            fps,
            sourceKind,
            createdIso: new Date().toISOString(),
          };
          setTakes((prev) => [take, ...prev]);
          setStatusMsg(ui.statusRecordingSaved);
          dispatch({ type: 'STOP_COMPLETE' });
        };

        recorder.start(250);
        setStatusMsg(ui.statusRecordingStarted);
        dispatch({ type: 'START_RECORDING' });
      } catch (err) {
        stopStreamTracks(canvasStream);
        closeAudioMixer();
        const code = evaluateCaptureErrorCode(err);
        setErrorMsg(formatErrorByCode(ui, code));
        dispatch({ type: 'CANCEL' });
      }
    },
    [
      activePreset.height,
      activePreset.width,
      buildMixedAudioTracks,
      closeAudioMixer,
      containerPref,
      fps,
      micEnabled,
      stopRecordingInternal,
      systemAudioEnabled,
      ui,
      videoBitrateMbps,
    ],
  );

  // Countdown tick timer
  useEffect(() => {
    if (recorderState.phase !== 'countdown') return;
    const id = window.setTimeout(() => {
      if (recorderState.countdownRemaining <= 1) {
        beginActualRecording(pendingSourceKindRef.current);
      } else {
        dispatch({ type: 'COUNTDOWN_TICK' });
      }
    }, 1000);
    return () => window.clearTimeout(id);
  }, [beginActualRecording, recorderState.countdownRemaining, recorderState.phase]);

  // Active recording elapsed timer
  useEffect(() => {
    if (recorderState.phase !== 'recording') return;
    let lastTick = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      dispatch({ type: 'ELAPSED_TICK', deltaMs: now - lastTick });
      lastTick = now;
    }, 100);
    return () => window.clearInterval(id);
  }, [recorderState.phase]);

  const handlePreviewToggle = useCallback(async () => {
    if (liveActive) {
      if (recorderState.phase === 'recording' || recorderState.phase === 'paused') {
        stopRecordingInternal();
      }
      stopAllCaptureStreams();
      setStatusMsg('');
      return;
    }
    await acquireLiveSources();
  }, [acquireLiveSources, liveActive, recorderState.phase, stopAllCaptureStreams, stopRecordingInternal]);

  const handleStartLiveRecording = useCallback(async () => {
    setErrorMsg('');
    if (!liveActive) {
      const ok = await acquireLiveSources();
      if (!ok) return;
    }
    pendingSourceKindRef.current = 'live';
    if (countdownEnabled) {
      dispatch({ type: 'START_COUNTDOWN', seconds: 3 });
    } else {
      beginActualRecording('live');
    }
  }, [acquireLiveSources, beginActualRecording, countdownEnabled, liveActive]);

  const handleStartDemoRecording = useCallback(() => {
    setErrorMsg('');
    pendingSourceKindRef.current = 'demo';
    if (countdownEnabled) {
      dispatch({ type: 'START_COUNTDOWN', seconds: 3 });
    } else {
      beginActualRecording('demo');
    }
  }, [beginActualRecording, countdownEnabled]);

  const handlePauseToggle = useCallback(() => {
    const rec = recorderRef.current;
    if (!rec) return;
    if (recorderState.phase === 'recording') {
      try {
        rec.pause();
        dispatch({ type: 'PAUSE' });
      } catch {
        setErrorMsg(ui.errUnknown);
      }
    } else if (recorderState.phase === 'paused') {
      try {
        rec.resume();
        dispatch({ type: 'RESUME' });
      } catch {
        setErrorMsg(ui.errUnknown);
      }
    }
  }, [recorderState.phase, ui.errUnknown]);

  const handleCancelCountdown = useCallback(() => {
    dispatch({ type: 'CANCEL' });
    setStatusMsg('');
  }, []);

  const handleDeleteTake = useCallback((id: string) => {
    setTakes((prev) => {
      const target = prev.find((t) => t.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((t) => t.id !== id);
    });
    if (editingTakeId === id) {
      setEditingTakeId('');
      setEditingTakeName('');
    }
  }, [editingTakeId]);

  const handleClearAllTakes = useCallback(() => {
    for (const take of takesRef.current) {
      URL.revokeObjectURL(take.url);
    }
    setTakes([]);
    setEditingTakeId('');
    setEditingTakeName('');
  }, []);

  const handleStartRename = useCallback((take: RecordedTake) => {
    setEditingTakeId(take.id);
    setEditingTakeName(take.name);
  }, []);

  const handleSaveRename = useCallback(() => {
    if (!editingTakeId) return;
    const trimmed = editingTakeName.trim();
    if (trimmed) {
      setTakes((prev) =>
        prev.map((take) => (take.id === editingTakeId ? { ...take, name: trimmed } : take)),
      );
    }
    setEditingTakeId('');
    setEditingTakeName('');
  }, [editingTakeId, editingTakeName]);

  const handleDownloadTake = useCallback((take: RecordedTake) => {
    const filename = buildTakeFilename(take.name, take.extension, take.createdIso);
    const link = document.createElement('a');
    link.href = take.url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, []);

  const handleResetPip = useCallback(() => {
    setPipConfig(DEFAULT_PIP_CONFIG);
  }, []);

  const handleResetStudio = useCallback(() => {
    if (recorderState.phase === 'recording' || recorderState.phase === 'paused') {
      stopRecordingInternal();
    }
    stopAllCaptureStreams();
    setMode('screen-pip');
    setResolutionId('1080p');
    setFps(30);
    setVideoBitrateMbps(5);
    setContainerPref('auto');
    setMicEnabled(true);
    setSystemAudioEnabled(false);
    setCountdownEnabled(true);
    setPipConfig(DEFAULT_PIP_CONFIG);
    setErrorMsg('');
    setStatusMsg('');
    dispatch({ type: 'CANCEL' });
  }, [recorderState.phase, stopAllCaptureStreams, stopRecordingInternal]);

  const phaseBadgeText =
    recorderState.phase === 'recording'
      ? ui.recordingBadge
      : recorderState.phase === 'paused'
        ? ui.pausedBadge
        : recorderState.phase === 'countdown'
          ? `${ui.stateCountdown} ${recorderState.countdownRemaining}`
          : recorderState.phase === 'stopping'
            ? ui.stateStopping
            : ui.readyBadge;

  const phaseBadgeStyle: CSSProperties =
    recorderState.phase === 'recording'
      ? {
          background: 'rgba(225, 29, 72, 0.16)',
          color: '#e11d48',
          border: '1px solid rgba(225, 29, 72, 0.45)',
        }
      : recorderState.phase === 'paused'
        ? {
            background: 'rgba(217, 119, 6, 0.16)',
            color: '#b45309',
            border: '1px solid rgba(217, 119, 6, 0.45)',
          }
        : recorderState.phase === 'countdown'
          ? {
              background: 'rgba(14, 165, 233, 0.18)',
              color: '#0369a1',
              border: '1px solid rgba(14, 165, 233, 0.45)',
            }
          : {
              background: 'rgba(16, 185, 129, 0.14)',
              color: '#047857',
              border: '1px solid rgba(16, 185, 129, 0.35)',
            };

  const audioSummaryLabel =
    micEnabled && systemAudioEnabled
      ? ui.audioBoth
      : micEnabled
        ? ui.audioMicOnly
        : systemAudioEnabled
          ? ui.audioSysOnly
          : ui.audioNone;

  const isBusy =
    recorderState.phase === 'recording' ||
    recorderState.phase === 'paused' ||
    recorderState.phase === 'stopping';

  return (
    <div className="stack" dir={dir}>
      {/* Hidden backing video elements for live capture compositing */}
      <video
        ref={screenVideoRef}
        muted
        playsInline
        style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
        aria-hidden="true"
      />
      <video
        ref={webcamVideoRef}
        muted
        playsInline
        style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
        aria-hidden="true"
      />

      {/* Capture Mode Bar + Status */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div className="stack" style={{ gap: '0.35rem', flex: '1 1 280px' }}>
            <span style={fieldLabelStyle}>{ui.modeLabel}</span>
            <div style={chipRowStyle} role="group" aria-label={ui.modeLabel}>
              {CAPTURE_MODES.map((m) => {
                const selected = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    className={selected ? 'btn primary' : 'btn'}
                    disabled={isBusy}
                    aria-pressed={selected}
                    onClick={() => setMode(m)}
                  >
                    {m === 'webcam-only' ? (
                      <IconDeviceMobile size={17} aria-hidden="true" />
                    ) : (
                      <IconDeviceDesktop size={17} aria-hidden="true" />
                    )}
                    {getModeLabel(ui, m)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="actions" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <span
              style={{
                ...phaseBadgeStyle,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.28rem 0.72rem',
                borderRadius: '999px',
                fontSize: '0.8rem',
                fontWeight: 700,
                letterSpacing: '0.03em',
                whiteSpace: 'nowrap',
              }}
            >
              {recorderState.phase === 'recording' ? (
                <IconAlertTriangle size={14} aria-hidden="true" />
              ) : (
                <IconCircleCheck size={14} aria-hidden="true" />
              )}
              <span style={tabularStyle}>{phaseBadgeText}</span>
            </span>

            <span className="meta" style={{ fontWeight: 600 }}>
              {liveActive ? ui.sourceLiveBadge : ui.sourceDemoBadge}
            </span>
          </div>
        </div>

        {/* Studio Preview Canvas with optional countdown overlay */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            borderRadius: '0.75rem',
            overflow: 'hidden',
            background: '#09111f',
            border: '1px solid rgba(148, 163, 184, 0.25)',
          }}
        >
          <canvas
            ref={canvasRef}
            aria-label={ui.canvasAriaLabel}
            style={{
              display: 'block',
              width: '100%',
              height: 'auto',
              aspectRatio: '16 / 9',
            }}
          />

          {recorderState.phase === 'countdown' && (
            <div
              aria-live="assertive"
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                background: 'rgba(9, 17, 31, 0.68)',
                backdropFilter: 'blur(4px)',
                color: '#f8fafc',
              }}
            >
              <span style={{ fontSize: '0.95rem', fontWeight: 600, opacity: 0.9 }}>
                {ui.stateCountdown}
              </span>
              <span
                style={{
                  ...tabularStyle,
                  fontSize: 'clamp(3rem, 11vw, 5.5rem)',
                  fontWeight: 800,
                  lineHeight: 1,
                  color: '#38bdf8',
                }}
              >
                {recorderState.countdownRemaining}
              </span>
              <button type="button" className="btn" onClick={handleCancelCountdown}>
                {ui.btnCancelCountdown}
              </button>
            </div>
          )}
        </div>

        {/* Transport & Recording Controls */}
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.65rem', alignItems: 'center' }}>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {recorderState.phase === 'idle' && (
              <>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => void handleStartLiveRecording()}
                >
                  <IconPlayerPlay size={18} aria-hidden="true" />
                  {ui.btnRecord}
                </button>
                <button type="button" className="btn" onClick={handleStartDemoRecording}>
                  <IconSparkles size={18} aria-hidden="true" />
                  {ui.btnRecordDemo}
                </button>
                <button type="button" className="btn" onClick={() => void handlePreviewToggle()}>
                  {liveActive ? (
                    <IconPlayerStop size={18} aria-hidden="true" />
                  ) : (
                    <IconDeviceDesktop size={18} aria-hidden="true" />
                  )}
                  {liveActive ? ui.btnStopPreview : ui.btnPreviewLive}
                </button>
              </>
            )}

            {recorderState.phase === 'countdown' && (
              <button type="button" className="btn" onClick={handleCancelCountdown}>
                <IconPlayerStop size={18} aria-hidden="true" />
                {ui.btnCancelCountdown}
              </button>
            )}

            {(recorderState.phase === 'recording' || recorderState.phase === 'paused') && (
              <>
                <button type="button" className="btn" onClick={handlePauseToggle}>
                  {recorderState.phase === 'recording' ? (
                    <IconPlayerPause size={18} aria-hidden="true" />
                  ) : (
                    <IconPlayerPlay size={18} aria-hidden="true" />
                  )}
                  {recorderState.phase === 'recording' ? ui.btnPause : ui.btnResume}
                </button>
                <button type="button" className="btn primary" onClick={stopRecordingInternal}>
                  <IconPlayerStop size={18} aria-hidden="true" />
                  {ui.btnStop}
                </button>
              </>
            )}
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <label style={toggleLabelStyle}>
              <input
                type="checkbox"
                checked={countdownEnabled}
                disabled={isBusy}
                onChange={(e) => setCountdownEnabled(e.target.checked)}
              />
              {ui.countdownToggle}
            </label>
            <button type="button" className="btn" onClick={handleResetStudio}>
              <IconRefresh size={16} aria-hidden="true" />
              {ui.btnResetAll}
            </button>
          </div>
        </div>

        {/* Status / Alert Messages */}
        {errorMsg && (
          <div
            role="alert"
            className="panel"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.55rem',
              borderColor: 'rgba(225, 29, 72, 0.45)',
              background: 'rgba(225, 29, 72, 0.08)',
              padding: '0.75rem 0.9rem',
            }}
          >
            <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && !errorMsg && (
          <div
            role="status"
            aria-live="polite"
            className="panel"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.55rem',
              borderColor: 'rgba(14, 165, 233, 0.35)',
              background: 'rgba(14, 165, 233, 0.08)',
              padding: '0.7rem 0.9rem',
            }}
          >
            <IconInfoCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* Live Telemetry Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(132px, 1fr))',
            gap: '0.6rem',
          }}
        >
          <div className="stat">
            <span className="meta">{ui.statDuration}</span>
            <strong style={tabularStyle}>
              {formatDuration(recorderState.elapsedMs / 1000, recorderState.phase === 'recording')}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statEstSize}</span>
            <strong style={tabularStyle}>{formatBytes(lang, liveEstimatedBytes)}</strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statRatePerMin}</span>
            <strong style={tabularStyle}>
              {formatNumber(lang, recordingRates.mbPerMinute, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}{' '}
              {ui.unitPerMin}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statOutputFormat}</span>
            <strong style={tabularStyle}>
              {negotiatedCodec.shortLabel} ({negotiatedCodec.codecTag})
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statCanvasRes}</span>
            <strong style={tabularStyle}>
              {activePreset.width}×{activePreset.height} • {fps} {ui.unitFps}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statPrivacy}</span>
            <strong>{ui.statPrivacyValue}</strong>
          </div>
        </div>
      </div>

      {/* Main Split Controls: Quality/Codec + PiP Bubble Layout */}
      <div className="split">
        {/* Left: Quality, Audio & Codec */}
        <div className="panel stack">
          <div style={panelHeadStyle}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAdjustments size={18} aria-hidden="true" />
              {ui.panelQualityTitle}
            </h2>
            <span className="meta" style={tabularStyle}>
              {formatNumber(lang, totalBitrateBps / 1000, { maximumFractionDigits: 0 })} {ui.unitKbps}
            </span>
          </div>

          <div className="pair">
            <div>
              <label style={fieldLabelStyle} htmlFor="rec-resolution">
                {ui.resolutionLabel}
              </label>
              <select
                id="rec-resolution"
                value={resolutionId}
                disabled={isBusy}
                onChange={(e) => setResolutionId(e.target.value as ResolutionPresetId)}
                style={{ width: '100%' }}
              >
                {RESOLUTION_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label} ({preset.width}×{preset.height})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={fieldLabelStyle} htmlFor="rec-container">
                {ui.containerLabel}
              </label>
              <select
                id="rec-container"
                value={containerPref}
                disabled={isBusy}
                onChange={(e) => setContainerPref(e.target.value as ContainerPreference)}
                style={{ width: '100%' }}
              >
                <option value="auto">{getContainerLabel(ui, 'auto')}</option>
                <option value="mp4">{getContainerLabel(ui, 'mp4')}</option>
                <option value="webm">{getContainerLabel(ui, 'webm')}</option>
              </select>
            </div>
          </div>

          <div>
            <span style={fieldLabelStyle}>{ui.fpsLabel}</span>
            <div style={chipRowStyle} role="group" aria-label={ui.fpsLabel}>
              {FPS_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={fps === option ? 'btn primary' : 'btn'}
                  disabled={isBusy}
                  aria-pressed={fps === option}
                  onClick={() => setFps(option)}
                >
                  <span style={tabularStyle}>
                    {option} {ui.unitFps}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <span style={fieldLabelStyle}>{ui.bitrateLabel}</span>
            <div style={chipRowStyle} role="group" aria-label={ui.bitrateLabel}>
              {BITRATE_OPTIONS_MBPS.map((mbps) => (
                <button
                  key={mbps}
                  type="button"
                  className={videoBitrateMbps === mbps ? 'btn primary' : 'btn'}
                  disabled={isBusy}
                  aria-pressed={videoBitrateMbps === mbps}
                  onClick={() => setVideoBitrateMbps(mbps)}
                >
                  <span style={tabularStyle}>
                    {formatNumber(lang, mbps, {
                      minimumFractionDigits: mbps % 1 === 0 ? 0 : 1,
                      maximumFractionDigits: 1,
                    })}{' '}
                    {ui.unitMbps}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="stack" style={{ gap: '0.4rem' }}>
            <span style={fieldLabelStyle}>
              {ui.audioLabelPrefix}: {audioSummaryLabel} ({audioBitrateKbps} {ui.unitKbps})
            </span>
            <label style={toggleLabelStyle}>
              <input
                type="checkbox"
                checked={micEnabled}
                disabled={isBusy}
                onChange={(e) => setMicEnabled(e.target.checked)}
              />
              {micEnabled ? (
                <IconVolume size={16} aria-hidden="true" />
              ) : (
                <IconVolumeOff size={16} aria-hidden="true" />
              )}
              {ui.micToggle}
            </label>
            <label style={toggleLabelStyle}>
              <input
                type="checkbox"
                checked={systemAudioEnabled}
                disabled={isBusy}
                onChange={(e) => setSystemAudioEnabled(e.target.checked)}
              />
              {systemAudioEnabled ? (
                <IconVolume size={16} aria-hidden="true" />
              ) : (
                <IconVolumeOff size={16} aria-hidden="true" />
              )}
              {ui.systemAudioToggle}
            </label>
            <p className="meta" style={{ margin: '0.2rem 0 0' }}>
              {ui.tabTipNote}
            </p>
          </div>

          {/* Codec Support Pills */}
          <div className="stack" style={{ gap: '0.45rem' }}>
            <span style={fieldLabelStyle}>{ui.codecSupportHeading}</span>
            <div style={chipRowStyle}>
              {codecSupportList.map(({ candidate, supported }) => (
                <span
                  key={candidate.mimeType}
                  className="meta"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    padding: '0.22rem 0.55rem',
                    borderRadius: '999px',
                    border: supported
                      ? '1px solid rgba(16, 185, 129, 0.45)'
                      : '1px solid rgba(148, 163, 184, 0.3)',
                    background: supported
                      ? 'rgba(16, 185, 129, 0.12)'
                      : 'rgba(148, 163, 184, 0.08)',
                    opacity: supported ? 1 : 0.72,
                    fontSize: '0.76rem',
                    fontWeight: 600,
                  }}
                >
                  {supported ? (
                    <IconCheck size={13} aria-hidden="true" />
                  ) : (
                    <IconInfoCircle size={13} aria-hidden="true" />
                  )}
                  <span style={tabularStyle}>
                    {candidate.shortLabel} · {candidate.codecTag}
                  </span>
                </span>
              ))}
            </div>
            {negotiatedCodec.isFallback && (
              <p className="meta" style={{ margin: 0 }}>
                {ui.selectedFormatPrefix}: {negotiatedCodec.shortLabel} ({ui.statFallbackBadge})
              </p>
            )}
          </div>
        </div>

        {/* Right: PiP Bubble Customization */}
        <div className="panel stack">
          <div style={panelHeadStyle}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconSparkles size={18} aria-hidden="true" />
              {ui.panelPipTitle}
            </h2>
            <button type="button" className="btn" onClick={handleResetPip}>
              <IconRefresh size={15} aria-hidden="true" />
              {ui.btnResetPip}
            </button>
          </div>

          {mode === 'screen-only' && (
            <p className="meta" style={{ margin: 0 }}>
              {ui.pipHiddenNote}
            </p>
          )}

          {mode === 'screen-pip' && (
            <>
              <div>
                <span style={fieldLabelStyle}>{ui.cornerLabel}</span>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: '0.45rem',
                  }}
                  role="group"
                  aria-label={ui.cornerLabel}
                >
                  {PIP_CORNERS.map((corner) => (
                    <button
                      key={corner}
                      type="button"
                      className={pipConfig.corner === corner ? 'btn primary' : 'btn'}
                      aria-pressed={pipConfig.corner === corner}
                      onClick={() => setPipConfig((prev) => ({ ...prev, corner }))}
                    >
                      {getCornerLabel(ui, corner)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span style={fieldLabelStyle}>{ui.shapeLabel}</span>
                <div style={chipRowStyle} role="group" aria-label={ui.shapeLabel}>
                  {PIP_SHAPES.map((shape) => (
                    <button
                      key={shape}
                      type="button"
                      className={pipConfig.shape === shape ? 'btn primary' : 'btn'}
                      aria-pressed={pipConfig.shape === shape}
                      onClick={() => setPipConfig((prev) => ({ ...prev, shape }))}
                    >
                      {getShapeLabel(ui, shape)}
                    </button>
                  ))}
                </div>
              </div>

              <Range
                label={ui.sizeLabel}
                value={pipConfig.sizePercent}
                min={MIN_PIP_SIZE_PERCENT}
                max={MAX_PIP_SIZE_PERCENT}
                unit="%"
                onChange={(sizePercent) => setPipConfig((prev) => ({ ...prev, sizePercent }))}
              />

              <Range
                label={ui.marginLabel}
                value={pipConfig.marginPx}
                min={MIN_PIP_MARGIN_PX}
                max={MAX_PIP_MARGIN_PX}
                step={2}
                unit={` ${ui.unitPx}`}
                onChange={(marginPx) => setPipConfig((prev) => ({ ...prev, marginPx }))}
              />

              <Range
                label={ui.borderWidthLabel}
                value={pipConfig.borderWidthPx}
                min={MIN_PIP_BORDER_PX}
                max={MAX_PIP_BORDER_PX}
                unit={` ${ui.unitPx}`}
                onChange={(borderWidthPx) => setPipConfig((prev) => ({ ...prev, borderWidthPx }))}
              />

              <div>
                <span style={fieldLabelStyle}>{ui.borderColorLabel}</span>
                <div style={chipRowStyle} role="group" aria-label={ui.borderColorLabel}>
                  {PIP_BORDER_SWATCHES.map((swatch) => {
                    const active = pipConfig.borderColor === swatch;
                    return (
                      <button
                        key={swatch}
                        type="button"
                        className={active ? 'btn primary' : 'btn'}
                        aria-pressed={active}
                        aria-label={swatch === 'none' ? ui.borderNone : swatch}
                        onClick={() => setPipConfig((prev) => ({ ...prev, borderColor: swatch }))}
                        style={{ padding: '0.35rem 0.65rem', minHeight: '2.1rem' }}
                      >
                        {swatch === 'none' ? (
                          ui.borderNone
                        ) : (
                          <span
                            aria-hidden="true"
                            style={{
                              display: 'inline-block',
                              width: 14,
                              height: 14,
                              borderRadius: '999px',
                              background: swatch,
                              border: '1px solid rgba(15, 23, 42, 0.45)',
                            }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="output" style={{ padding: '0.6rem 0.8rem', fontSize: '0.84rem' }}>
                <span className="meta">{ui.pipCoordsLabel}: </span>
                <code style={tabularStyle}>
                  {pipRect.width}×{pipRect.height} {ui.unitPx} @ x={pipRect.x}, y={pipRect.y}
                </code>
              </div>
            </>
          )}

          {mode !== 'screen-only' && (
            <label style={toggleLabelStyle}>
              <input
                type="checkbox"
                checked={pipConfig.mirrored}
                onChange={(e) => setPipConfig((prev) => ({ ...prev, mirrored: e.target.checked }))}
              />
              <IconFlipHorizontal size={16} aria-hidden="true" />
              {ui.mirrorToggle}
            </label>
          )}
        </div>
      </div>

      {/* File Size Estimator Table */}
      <div className="panel stack">
        <div style={panelHeadStyle}>
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.storageEstimatorTitle}</h2>
          <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <IconShieldLock size={15} aria-hidden="true" />
            {ui.privacyNote}
          </span>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colDuration}</th>
                <th>{ui.colEstSize}</th>
                <th>{ui.colPer100MB}</th>
              </tr>
            </thead>
            <tbody>
              {ESTIMATOR_DURATIONS_MIN.map((minutes) => {
                const bytes = estimateFileSizeBytes(
                  minutes * 60,
                  videoBitrateMbps,
                  micEnabled,
                  systemAudioEnabled,
                );
                return (
                  <tr key={minutes}>
                    <td style={tabularStyle}>
                      {formatNumber(lang, minutes)} {ui.unitMin}
                    </td>
                    <td style={tabularStyle}>{formatBytes(lang, bytes)}</td>
                    <td style={tabularStyle}>
                      {formatNumber(lang, recordingRates.minutesPer100MB, {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })}{' '}
                      {ui.unitMin}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Session Takes Library */}
      <div className="panel stack">
        <div style={panelHeadStyle}>
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
            {ui.panelTakesTitle}{' '}
            <span className="meta" style={tabularStyle}>
              ({takes.length} {ui.takesCountUnit})
            </span>
          </h2>
          {takes.length > 0 && (
            <div className="actions" style={{ alignItems: 'center' }}>
              <span className="meta" style={tabularStyle}>
                {ui.takesTotalLabel}: <strong>{formatBytes(lang, totalTakesBytes)}</strong>
              </span>
              <button type="button" className="btn" onClick={handleClearAllTakes}>
                <IconTrash size={15} aria-hidden="true" />
                {ui.takeClearAllBtn}
              </button>
            </div>
          )}
        </div>

        {takes.length === 0 ? (
          <div style={{ padding: '1.25rem 0.5rem', textAlign: 'center' }}>
            <p style={{ margin: '0 0 0.35rem', fontWeight: 600 }}>{ui.takesEmptyTitle}</p>
            <p className="meta" style={{ margin: '0 auto', maxWidth: '52ch' }}>
              {ui.takesEmptyBody}
            </p>
          </div>
        ) : (
          <div className="stack" style={{ gap: '1rem' }}>
            {takes.map((take) => {
              const isEditing = editingTakeId === take.id;
              return (
                <div
                  key={take.id}
                  className="panel stack"
                  style={{ gap: '0.65rem', padding: '0.85rem' }}
                >
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                    {isEditing ? (
                      <div className="actions" style={{ flex: '1 1 220px', flexWrap: 'wrap' }}>
                        <input
                          type="text"
                          value={editingTakeName}
                          aria-label={ui.takeRenameLabel}
                          placeholder={ui.takeRenamePlaceholder}
                          onChange={(e) => setEditingTakeName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveRename();
                          }}
                          style={{ flex: '1 1 160px', minWidth: 0 }}
                        />
                        <button type="button" className="btn primary" onClick={handleSaveRename}>
                          <IconCheck size={15} aria-hidden="true" />
                          {ui.btnSaveName}
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <strong>{take.name}</strong>
                        <span className="meta" style={{ fontSize: '0.78rem' }}>
                          {take.sourceKind === 'live' ? ui.takeSourceLive : ui.takeSourceDemo}
                        </span>
                        <button
                          type="button"
                          className="btn"
                          style={{ padding: '0.2rem 0.5rem', fontSize: '0.78rem' }}
                          onClick={() => handleStartRename(take)}
                        >
                          {ui.takeRenameLabel}
                        </button>
                      </div>
                    )}

                    <div className="actions" style={{ flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn primary"
                        onClick={() => handleDownloadTake(take)}
                      >
                        <IconDownload size={16} aria-hidden="true" />
                        {ui.takeDownloadBtn} .{take.extension}
                      </button>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.takeDeleteBtn}: ${take.name}`}
                        onClick={() => handleDeleteTake(take.id)}
                      >
                        <IconTrash size={16} aria-hidden="true" />
                        {ui.takeDeleteBtn}
                      </button>
                    </div>
                  </div>

                  <video
                    controls
                    playsInline
                    preload="metadata"
                    src={take.url}
                    aria-label={`${ui.takeVideoAria}: ${take.name}`}
                    style={{
                      width: '100%',
                      maxHeight: 360,
                      borderRadius: '0.5rem',
                      background: '#090d16',
                    }}
                  />

                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
                    <span className="meta" style={tabularStyle}>
                      {formatDuration(take.durationSec, true)} • {formatBytes(lang, take.sizeBytes)}
                    </span>
                    <span className="meta" style={tabularStyle}>
                      {take.width}×{take.height} • {take.fps} {ui.unitFps} • {take.extension.toUpperCase()}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
