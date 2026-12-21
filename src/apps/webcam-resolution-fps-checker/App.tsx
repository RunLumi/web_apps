import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  IconActivity,
  IconAdjustments,
  IconAlertTriangle,
  IconCircleCheck,
  IconDeviceDesktop,
  IconDownload,
  IconEye,
  IconFlipHorizontal,
  IconInfoCircle,
  IconLayoutGrid,
  IconMoon,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconSparkles,
  IconSun,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_PRESET_ID,
  LIGHTING_SCENES,
  MAX_FPS_SAMPLES,
  RESOLUTION_PRESETS,
  analyzeFrameRgba,
  buildHistogramAreaPath,
  buildHistogramPolyline,
  buildWebcamReport,
  computeAspectRatioLabel,
  computeMegapixels,
  computeRollingFps,
  evaluateCameraErrorCode,
  evaluateResolutionProbe,
  getResolutionPreset,
  serializeWebcamReport,
  type ColorTempBias,
  type FpsMetrics,
  type FrameAnalysis,
  type LightingGrade,
  type LightingSceneId,
  type ProbeMatchStatus,
  type ResolutionPresetId,
} from './webcamStats';

type TrackSnapshot = {
  width: number;
  height: number;
  frameRate: number | null;
  facingMode: string | null;
  aspectRatio: number | null;
  label: string;
};

type VideoDeviceInfo = {
  deviceId: string;
  label: string;
};

type SceneProfile = {
  bg: string;
  exposureGain: number;
  exposureOffset: number;
  rGain: number;
  gGain: number;
  bGain: number;
  vignetteAlpha: number;
  glowColor: string;
  glowAlpha: number;
};

const SCENE_PROFILES: Record<LightingSceneId, SceneProfile> = {
  balanced: {
    bg: '#1c2330',
    exposureGain: 1.0,
    exposureOffset: 0,
    rGain: 1.0,
    gGain: 1.0,
    bGain: 1.0,
    vignetteAlpha: 0.22,
    glowColor: 'rgba(255, 255, 255, 0.08)',
    glowAlpha: 0.08,
  },
  dim: {
    bg: '#090b10',
    exposureGain: 0.36,
    exposureOffset: -8,
    rGain: 0.94,
    gGain: 0.96,
    bGain: 1.08,
    vignetteAlpha: 0.56,
    glowColor: 'rgba(148, 163, 184, 0.06)',
    glowAlpha: 0.05,
  },
  overexposed: {
    bg: '#7d838d',
    exposureGain: 1.65,
    exposureOffset: 54,
    rGain: 1.04,
    gGain: 1.03,
    bGain: 1.0,
    vignetteAlpha: 0.06,
    glowColor: 'rgba(255, 255, 255, 0.52)',
    glowAlpha: 0.45,
  },
  warm: {
    bg: '#2c1e16',
    exposureGain: 0.96,
    exposureOffset: 2,
    rGain: 1.24,
    gGain: 0.99,
    bGain: 0.72,
    vignetteAlpha: 0.24,
    glowColor: 'rgba(251, 191, 36, 0.22)',
    glowAlpha: 0.16,
  },
  cool: {
    bg: '#102133',
    exposureGain: 0.98,
    exposureOffset: 4,
    rGain: 0.76,
    gGain: 0.98,
    bGain: 1.26,
    vignetteAlpha: 0.24,
    glowColor: 'rgba(56, 189, 248, 0.2)',
    glowAlpha: 0.15,
  },
};

const SMPTE_BARS: readonly [number, number, number][] = [
  [191, 191, 191],
  [191, 191, 0],
  [0, 191, 191],
  [0, 191, 0],
  [191, 0, 191],
  [191, 0, 0],
  [0, 0, 191],
];

const PLUGE_BARS: readonly [number, number, number][] = [
  [0, 33, 76],
  [235, 235, 235],
  [50, 0, 106],
  [20, 20, 20],
  [12, 12, 12],
  [28, 28, 28],
];

const SKIN_TONE_PATCHES: readonly [number, number, number][] = [
  [115, 82, 68],
  [194, 150, 130],
  [224, 182, 155],
  [158, 114, 86],
];

const INITIAL_ANALYSIS: FrameAnalysis = analyzeFrameRgba(
  new Uint8ClampedArray([120, 120, 120, 255, 140, 130, 120, 255, 100, 110, 120, 255, 160, 160, 160, 255]),
);

const INITIAL_FPS: FpsMetrics = {
  fps: 0,
  minFps: 0,
  maxFps: 0,
  avgFrameMs: 0,
  jitterMs: 0,
  samples: 0,
};

function clampByte(n: number): number {
  if (n < 0) return 0;
  if (n > 255) return 255;
  return Math.round(n);
}

function tintRgb(rgb: readonly [number, number, number], profile: SceneProfile): string {
  const r = clampByte(rgb[0] * profile.exposureGain * profile.rGain + profile.exposureOffset);
  const g = clampByte(rgb[1] * profile.exposureGain * profile.gGain + profile.exposureOffset);
  const b = clampByte(rgb[2] * profile.exposureGain * profile.bGain + profile.exposureOffset);
  return `rgb(${r}, ${g}, ${b})`;
}

type CardLabels = {
  title: string;
  subTitle: string;
  skinTone: string;
  grayRamp: string;
  sync: string;
  resolutionText: string;
  eyeLine: string;
};

function drawCalibrationCard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: LightingSceneId,
  phaseSec: number,
  labels: CardLabels,
): void {
  const profile = SCENE_PROFILES[scene];

  // Studio background
  ctx.fillStyle = profile.bg;
  ctx.fillRect(0, 0, width, height);

  // Main SMPTE-inspired color bars (top 54%)
  const topBarH = Math.round(height * 0.54);
  const barW = width / SMPTE_BARS.length;
  for (let i = 0; i < SMPTE_BARS.length; i += 1) {
    const x = Math.floor(i * barW);
    const w = Math.ceil(barW) + 1;
    ctx.fillStyle = tintRgb(SMPTE_BARS[i], profile);
    ctx.fillRect(x, 0, w, topBarH);
  }

  // Subtle horizontal divider & secondary mid-strip (10%)
  const midY = topBarH;
  const midH = Math.round(height * 0.1);
  const midW = width / PLUGE_BARS.length;
  for (let i = 0; i < PLUGE_BARS.length; i += 1) {
    const x = Math.floor(i * midW);
    const w = Math.ceil(midW) + 1;
    ctx.fillStyle = tintRgb(PLUGE_BARS[i], profile);
    ctx.fillRect(x, midY, w, midH);
  }

  // Lower studio diagnostic deck (36%)
  const deckY = midY + midH;
  const deckH = height - deckY;
  ctx.fillStyle = tintRgb([36, 42, 52], profile);
  ctx.fillRect(0, deckY, width, deckH);

  // 11-step neutral grayscale ramp
  const padX = Math.round(width * 0.04);
  const rampY = deckY + Math.round(deckH * 0.16);
  const rampH = Math.round(deckH * 0.34);
  const rampW = width - padX * 2;
  const steps = 11;
  const stepW = rampW / steps;
  for (let i = 0; i < steps; i += 1) {
    const lum = Math.round((i / (steps - 1)) * 235);
    ctx.fillStyle = tintRgb([lum, lum, lum], profile);
    ctx.fillRect(padX + i * stepW, rampY, Math.ceil(stepW) + 1, rampH);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(padX, rampY, rampW, rampH);

  // Skin-tone reference swatches
  const skinY = rampY + rampH + Math.round(deckH * 0.14);
  const skinH = Math.round(deckH * 0.24);
  const swatchW = Math.round(width * 0.075);
  const swatchGap = Math.round(width * 0.01);
  for (let i = 0; i < SKIN_TONE_PATCHES.length; i += 1) {
    const sx = padX + i * (swatchW + swatchGap);
    ctx.fillStyle = tintRgb(SKIN_TONE_PATCHES[i], profile);
    ctx.fillRect(sx, skinY, swatchW, skinH);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.strokeRect(sx, skinY, swatchW, skinH);
  }

  // Animated frame-sync sweeper bar inside right deck
  const syncX = Math.round(width * 0.44);
  const syncW = width - padX - syncX;
  const syncY = skinY;
  const syncH = skinH;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
  ctx.fillRect(syncX, syncY, syncW, syncH);
  ctx.strokeStyle = 'rgba(255,255,255,0.32)';
  ctx.strokeRect(syncX, syncY, syncW, syncH);

  const sweepProgress = (phaseSec * 0.65) % 1;
  const pulseWidth = Math.max(18, Math.round(syncW * 0.14));
  const pulseX = syncX + sweepProgress * (syncW - pulseWidth);
  const grad = ctx.createLinearGradient(pulseX, 0, pulseX + pulseWidth, 0);
  grad.addColorStop(0, 'rgba(56, 189, 248, 0.05)');
  grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.92)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0.05)');
  ctx.fillStyle = grad;
  ctx.fillRect(pulseX, syncY + 2, pulseWidth, syncH - 4);

  // Subtle ambient radial lighting wash
  const radial = ctx.createRadialGradient(
    width * 0.5,
    height * 0.38,
    width * 0.08,
    width * 0.5,
    height * 0.5,
    width * 0.68,
  );
  radial.addColorStop(0, profile.glowColor);
  radial.addColorStop(1, `rgba(0, 0, 0, ${profile.vignetteAlpha})`);
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, width, height);

  // Center calibration reticle & label badge
  const cardW = Math.round(width * 0.44);
  const cardH = Math.round(height * 0.22);
  const cardX = Math.round((width - cardW) / 2);
  const cardY = Math.round(topBarH * 0.5 - cardH * 0.5);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 ${Math.max(14, Math.round(width * 0.028))}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(labels.title, width / 2, cardY + cardH * 0.34);

  ctx.fillStyle = '#93c5fd';
  ctx.font = `600 ${Math.max(10, Math.round(width * 0.015))}px ui-monospace, SFMono-Regular, monospace`;
  ctx.fillText(labels.resolutionText, width / 2, cardY + cardH * 0.62);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `500 ${Math.max(9, Math.round(width * 0.012))}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(labels.subTitle, width / 2, cardY + cardH * 0.83);

  // Deck captions
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
  ctx.font = `600 ${Math.max(9, Math.round(width * 0.011))}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(labels.grayRamp, padX, rampY - 4);
  ctx.fillText(labels.skinTone, padX, skinY - 4);
  ctx.fillText(`${labels.sync} • ${phaseSec.toFixed(1)}s`, syncX, syncY - 4);

  // Corner L-brackets
  const br = Math.round(Math.min(width, height) * 0.055);
  const m = Math.round(width * 0.022);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(m, m + br);
  ctx.lineTo(m, m);
  ctx.lineTo(m + br, m);
  // Top-right
  ctx.moveTo(width - m - br, m);
  ctx.lineTo(width - m, m);
  ctx.lineTo(width - m, m + br);
  // Bottom-left
  ctx.moveTo(m, height - m - br);
  ctx.lineTo(m, height - m);
  ctx.lineTo(m + br, height - m);
  // Bottom-right
  ctx.moveTo(width - m - br, height - m);
  ctx.lineTo(width - m, height - m);
  ctx.lineTo(width - m, height - m - br);
  ctx.stroke();
}

function drawFramingGuides(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  eyeLineLabel: string,
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 6]);

  // Rule of thirds verticals
  ctx.beginPath();
  ctx.moveTo(width / 3, 0);
  ctx.lineTo(width / 3, height);
  ctx.moveTo((width * 2) / 3, 0);
  ctx.lineTo((width * 2) / 3, height);
  // Rule of thirds horizontals
  ctx.moveTo(0, height / 3);
  ctx.lineTo(width, height / 3);
  ctx.moveTo(0, (height * 2) / 3);
  ctx.lineTo(width, (height * 2) / 3);
  ctx.stroke();

  // Center eye-line highlight
  const eyeY = Math.round(height / 3);
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width * 0.14, eyeY);
  ctx.lineTo(width * 0.86, eyeY);
  ctx.stroke();

  // Center crosshair dot
  ctx.fillStyle = 'rgba(56, 189, 248, 0.9)';
  ctx.beginPath();
  ctx.arc(width / 2, height / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  // Eye-line pill label
  ctx.font = `600 ${Math.max(10, Math.round(width * 0.015))}px system-ui, -apple-system, sans-serif`;
  const textW = ctx.measureText(eyeLineLabel).width;
  const pillW = textW + 14;
  const pillH = 20;
  const pillX = Math.round(width * 0.14);
  const pillY = Math.max(8, eyeY - pillH - 6);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fillRect(pillX, pillY, pillW, pillH);
  ctx.fillStyle = '#7dd3fc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(eyeLineLabel, pillX + 7, pillY + pillH / 2);

  ctx.restore();
}

function getLightingGradeLabel(ui: Record<string, string>, grade: LightingGrade): string {
  switch (grade) {
    case 'balanced':
      return ui.gradeBalanced;
    case 'slightly-dark':
      return ui.gradeSlightlyDark;
    case 'underexposed':
      return ui.gradeUnderexposed;
    case 'overexposed':
      return ui.gradeOverexposed;
  }
}

function getLightingGradeAdvice(ui: Record<string, string>, grade: LightingGrade): string {
  switch (grade) {
    case 'balanced':
      return ui.gradeAdviceBalanced;
    case 'slightly-dark':
      return ui.gradeAdviceSlightlyDark;
    case 'underexposed':
      return ui.gradeAdviceUnderexposed;
    case 'overexposed':
      return ui.gradeAdviceOverexposed;
  }
}

function getSceneLabel(ui: Record<string, string>, scene: LightingSceneId): string {
  switch (scene) {
    case 'balanced':
      return ui.sceneBalanced;
    case 'dim':
      return ui.sceneDim;
    case 'overexposed':
      return ui.sceneOverexposed;
    case 'warm':
      return ui.sceneWarm;
    case 'cool':
      return ui.sceneCool;
  }
}

function getTempLabel(ui: Record<string, string>, bias: ColorTempBias): string {
  switch (bias) {
    case 'warm':
      return ui.tempWarm;
    case 'cool':
      return ui.tempCool;
    default:
      return ui.tempNeutral;
  }
}

function getMatchLabel(ui: Record<string, string>, status: ProbeMatchStatus): string {
  switch (status) {
    case 'exact':
      return ui.matchExact;
    case 'scaled-down':
      return ui.matchScaledDown;
    case 'scaled-up':
      return ui.matchScaledUp;
  }
}

function getFacingLabel(ui: Record<string, string>, facing: string | null): string {
  if (!facing) return ui.trackNotReported;
  switch (facing) {
    case 'user':
      return ui.facingUser;
    case 'environment':
      return ui.facingEnvironment;
    case 'left':
      return ui.facingLeft;
    case 'right':
      return ui.facingRight;
    default:
      return facing;
  }
}

function gradeBadgePalette(grade: LightingGrade): CSSProperties {
  const colors =
    grade === 'balanced'
      ? { fg: '#047857', bg: 'rgba(4, 120, 87, 0.12)', border: 'rgba(4, 120, 87, 0.4)' }
      : grade === 'slightly-dark'
        ? { fg: '#b45309', bg: 'rgba(180, 83, 9, 0.12)', border: 'rgba(180, 83, 9, 0.4)' }
        : { fg: '#be123c', bg: 'rgba(190, 18, 60, 0.12)', border: 'rgba(190, 18, 60, 0.45)' };
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    padding: '0.25rem 0.7rem',
    borderRadius: '999px',
    fontSize: '0.84rem',
    fontWeight: 600,
    color: colors.fg,
    background: colors.bg,
    border: `1px solid ${colors.border}`,
    whiteSpace: 'nowrap',
  };
}

function matchBadgeStyle(status: ProbeMatchStatus): CSSProperties {
  const colors =
    status === 'exact'
      ? { fg: '#047857', bg: 'rgba(4, 120, 87, 0.12)', border: 'rgba(4, 120, 87, 0.35)' }
      : status === 'scaled-up'
        ? { fg: '#0369a1', bg: 'rgba(3, 105, 161, 0.12)', border: 'rgba(3, 105, 161, 0.35)' }
        : { fg: '#b45309', bg: 'rgba(180, 83, 9, 0.12)', border: 'rgba(180, 83, 9, 0.4)' };
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    padding: '0.18rem 0.6rem',
    borderRadius: '999px',
    fontSize: '0.78rem',
    fontWeight: 600,
    color: colors.fg,
    background: colors.bg,
    border: `1px solid ${colors.border}`,
    whiteSpace: 'nowrap',
  };
}

function formatErrorMessage(
  ui: Record<string, string>,
  code: ReturnType<typeof evaluateCameraErrorCode>,
): string {
  switch (code) {
    case 'not-allowed':
      return ui.errNotAllowed;
    case 'not-found':
      return ui.errNotFound;
    case 'not-readable':
      return ui.errNotReadable;
    case 'overconstrained':
      return ui.errOverconstrained;
    case 'unsupported':
      return ui.errUnsupported;
    default:
      return ui.errUnknown;
  }
}

const tabularStyle: CSSProperties = {
  fontVariantNumeric: 'tabular-nums',
  direction: 'ltr',
};

const HIST_W = 420;
const HIST_H = 148;

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;

  const [sourceMode, setSourceMode] = useState<'calibration' | 'camera'>('calibration');
  const [presetId, setPresetId] = useState<ResolutionPresetId>(DEFAULT_PRESET_ID);
  const [sceneId, setSceneId] = useState<LightingSceneId>('balanced');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [devices, setDevices] = useState<VideoDeviceInfo[]>([]);
  const [mirrored, setMirrored] = useState(false);
  const [guideEnabled, setGuideEnabled] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [showJson, setShowJson] = useState(true);

  const [trackInfo, setTrackInfo] = useState<TrackSnapshot | null>(null);
  const [fpsMetrics, setFpsMetrics] = useState<FpsMetrics>(INITIAL_FPS);
  const [analysis, setAnalysis] = useState<FrameAnalysis>(INITIAL_ANALYSIS);
  const [capturedIso, setCapturedIso] = useState<string>(() => new Date().toISOString());

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timestampsRef = useRef<number[]>([]);
  const lastAnalyzeRef = useRef<number>(0);
  const lastUiSyncRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);

  const activePreset = useMemo(() => getResolutionPreset(presetId), [presetId]);

  const stopCameraStream = useCallback(() => {
    const activeStream = streamRef.current;
    if (activeStream) {
      for (const track of activeStream.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    const videoEl = videoRef.current;
    if (videoEl) {
      videoEl.srcObject = null;
    }
    setTrackInfo(null);
    timestampsRef.current = [];
  }, []);

  const refreshDevices = useCallback(async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !('enumerateDevices' in navigator.mediaDevices) ||
      typeof navigator.mediaDevices.enumerateDevices !== 'function'
    ) {
      setDevices([]);
      return;
    }
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = all
        .filter((d) => d.kind === 'videoinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `${ui.cameraUnnamedPrefix} ${idx + 1}`,
        }));
      setDevices(videoInputs);
    } catch {
      setDevices([]);
    }
  }, [ui.cameraUnnamedPrefix]);

  const startCamera = useCallback(
    async (targetPresetId: ResolutionPresetId, deviceIdOverride?: string) => {
      setErrorMsg('');
      setStatusMsg('');

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !('getUserMedia' in navigator.mediaDevices) ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setErrorMsg(ui.errUnsupported);
        setSourceMode('calibration');
        return;
      }

      setIsStarting(true);
      setStatusMsg(ui.statusStarting);
      stopCameraStream();

      const preset = getResolutionPreset(targetPresetId);
      const chosenDeviceId = deviceIdOverride !== undefined ? deviceIdOverride : selectedDeviceId;

      const videoConstraints: MediaTrackConstraints = {
        width: { ideal: preset.width },
        height: { ideal: preset.height },
        frameRate: { ideal: preset.idealFps },
      };
      if (chosenDeviceId) {
        videoConstraints.deviceId = { exact: chosenDeviceId };
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });
        streamRef.current = stream;

        const videoEl = videoRef.current;
        if (videoEl) {
          videoEl.srcObject = stream;
          await videoEl.play().catch(() => undefined);
        }

        const [videoTrack] = stream.getVideoTracks();
        if (videoTrack) {
          const settings = videoTrack.getSettings();
          const w = typeof settings.width === 'number' && settings.width > 0 ? settings.width : videoEl?.videoWidth || preset.width;
          const h = typeof settings.height === 'number' && settings.height > 0 ? settings.height : videoEl?.videoHeight || preset.height;
          const fr = typeof settings.frameRate === 'number' && Number.isFinite(settings.frameRate) ? settings.frameRate : null;
          const fm = typeof settings.facingMode === 'string' && settings.facingMode ? settings.facingMode : null;
          const ar = typeof settings.aspectRatio === 'number' && Number.isFinite(settings.aspectRatio) ? settings.aspectRatio : null;

          setTrackInfo({
            width: w,
            height: h,
            frameRate: fr,
            facingMode: fm,
            aspectRatio: ar,
            label: videoTrack.label || ui.cameraDefaultOption,
          });
          if (typeof settings.deviceId === 'string' && settings.deviceId) {
            setSelectedDeviceId(settings.deviceId);
          }
        }

        timestampsRef.current = [];
        setSourceMode('camera');
        setStatusMsg('');
        void refreshDevices();
      } catch (err) {
        const code = evaluateCameraErrorCode(err);
        setErrorMsg(formatErrorMessage(ui, code));
        setStatusMsg('');
        setSourceMode('calibration');
      } finally {
        setIsStarting(false);
      }
    },
    [refreshDevices, selectedDeviceId, stopCameraStream, ui],
  );

  const handleStopCamera = useCallback(() => {
    stopCameraStream();
    setSourceMode('calibration');
    setStatusMsg('');
    setErrorMsg('');
  }, [stopCameraStream]);

  const handlePresetChange = useCallback(
    (nextId: ResolutionPresetId) => {
      setPresetId(nextId);
      if (sourceMode === 'camera') {
        void startCamera(nextId, selectedDeviceId);
      }
    },
    [selectedDeviceId, sourceMode, startCamera],
  );

  const handleDeviceChange = useCallback(
    (nextDeviceId: string) => {
      setSelectedDeviceId(nextDeviceId);
      if (sourceMode === 'camera') {
        void startCamera(presetId, nextDeviceId);
      }
    },
    [presetId, sourceMode, startCamera],
  );

  // Enumerate devices quietly on mount (does not trigger permission prompt) & clean up on unmount.
  useEffect(() => {
    void refreshDevices();
    return () => {
      stopCameraStream();
    };
  }, [refreshDevices, stopCameraStream]);

  // Main render + telemetry analysis loop (runs seamlessly for both Calibration Card and Live Camera)
  useEffect(() => {
    const previewCanvas = previewCanvasRef.current;
    if (!previewCanvas) return;

    if (!sampleCanvasRef.current) {
      const offscreen = document.createElement('canvas');
      offscreen.width = 160;
      offscreen.height = 90;
      sampleCanvasRef.current = offscreen;
    }

    const previewCtx = previewCanvas.getContext('2d');
    const sampleCanvas = sampleCanvasRef.current;
    const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
    if (!previewCtx || !sampleCtx) return;

    startTimeRef.current = performance.now();
    timestampsRef.current = [];
    lastAnalyzeRef.current = 0;
    lastUiSyncRef.current = 0;

    let rafId = 0;
    let cancelled = false;

    const cardLabels: CardLabels = {
      title: ui.cardTitle,
      subTitle: ui.cardSubTitle,
      skinTone: ui.cardSkinToneLabel,
      grayRamp: ui.cardGrayRampLabel,
      sync: ui.cardSyncLabel,
      resolutionText: `${activePreset.width} × ${activePreset.height} • ${computeAspectRatioLabel(activePreset.width, activePreset.height)}`,
      eyeLine: ui.guideEyeLineLabel,
    };

    const tick = (nowMs: number) => {
      if (cancelled) return;

      const phaseSec = Math.max(0, (nowMs - startTimeRef.current) / 1000);
      const videoEl = videoRef.current;
      const liveVideo =
        sourceMode === 'camera' &&
        videoEl !== null &&
        videoEl.readyState >= 2 &&
        videoEl.videoWidth > 0 &&
        videoEl.videoHeight > 0
          ? videoEl
          : null;

      // Match preview canvas internal resolution cleanly
      const targetW = 960;
      const targetH = liveVideo
        ? Math.max(360, Math.round((liveVideo.videoHeight / liveVideo.videoWidth) * 960))
        : 540;
      if (previewCanvas.width !== targetW || previewCanvas.height !== targetH) {
        previewCanvas.width = targetW;
        previewCanvas.height = targetH;
      }

      previewCtx.save();
      previewCtx.clearRect(0, 0, targetW, targetH);
      if (mirrored) {
        previewCtx.translate(targetW, 0);
        previewCtx.scale(-1, 1);
      }

      if (liveVideo) {
        previewCtx.drawImage(liveVideo, 0, 0, targetW, targetH);
      } else {
        drawCalibrationCard(previewCtx, targetW, targetH, sceneId, phaseSec, cardLabels);
      }
      previewCtx.restore();

      if (guideEnabled) {
        drawFramingGuides(previewCtx, targetW, targetH, ui.guideEyeLineLabel);
      }

      // Record frame timestamps for rolling FPS telemetry
      const stamps = timestampsRef.current;
      stamps.push(nowMs);
      if (stamps.length > MAX_FPS_SAMPLES + 1) {
        stamps.splice(0, stamps.length - (MAX_FPS_SAMPLES + 1));
      }

      // Analyze RGBA pixels at ~10 Hz on small offscreen canvas for low CPU cost
      if (nowMs - lastAnalyzeRef.current >= 100) {
        lastAnalyzeRef.current = nowMs;
        sampleCtx.drawImage(previewCanvas, 0, 0, sampleCanvas.width, sampleCanvas.height);
        const imageData = sampleCtx.getImageData(0, 0, sampleCanvas.width, sampleCanvas.height);
        const nextAnalysis = analyzeFrameRgba(imageData.data, 2);
        setAnalysis(nextAnalysis);
      }

      // Sync FPS & live track dimensions smoothly at ~4 Hz
      if (nowMs - lastUiSyncRef.current >= 250) {
        lastUiSyncRef.current = nowMs;
        setFpsMetrics(computeRollingFps(stamps, MAX_FPS_SAMPLES));
        setCapturedIso(new Date().toISOString());

        if (liveVideo) {
          const stream = streamRef.current;
          const vt = stream ? stream.getVideoTracks()[0] : undefined;
          const settings = vt ? vt.getSettings() : undefined;
          setTrackInfo((prev) => ({
            width:
              settings && typeof settings.width === 'number' && settings.width > 0
                ? settings.width
                : liveVideo.videoWidth,
            height:
              settings && typeof settings.height === 'number' && settings.height > 0
                ? settings.height
                : liveVideo.videoHeight,
            frameRate:
              settings && typeof settings.frameRate === 'number' && Number.isFinite(settings.frameRate)
                ? settings.frameRate
                : (prev?.frameRate ?? null),
            facingMode:
              settings && typeof settings.facingMode === 'string' && settings.facingMode
                ? settings.facingMode
                : (prev?.facingMode ?? null),
            aspectRatio:
              settings && typeof settings.aspectRatio === 'number' && Number.isFinite(settings.aspectRatio)
                ? settings.aspectRatio
                : (prev?.aspectRatio ?? null),
            label: vt?.label || prev?.label || ui.cameraDefaultOption,
          }));
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [
    activePreset.height,
    activePreset.width,
    guideEnabled,
    mirrored,
    sceneId,
    sourceMode,
    ui.cardGrayRampLabel,
    ui.cardSkinToneLabel,
    ui.cardSubTitle,
    ui.cardSyncLabel,
    ui.cardTitle,
    ui.cameraDefaultOption,
    ui.guideEyeLineLabel,
  ]);

  const actualWidth = sourceMode === 'camera' && trackInfo ? trackInfo.width : activePreset.width;
  const actualHeight = sourceMode === 'camera' && trackInfo ? trackInfo.height : activePreset.height;
  const aspectLabel = computeAspectRatioLabel(actualWidth, actualHeight);
  const megapixels = computeMegapixels(actualWidth, actualHeight);
  const probeMatchStatus = evaluateResolutionProbe(
    activePreset.width,
    activePreset.height,
    actualWidth,
    actualHeight,
  );
  const deviceDisplayLabel =
    sourceMode === 'camera' && trackInfo
      ? trackInfo.label
      : ui.trackCalibrationDevice;

  const handleCaptureSnapshot = useCallback(() => {
    const previewCanvas = previewCanvasRef.current;
    if (!previewCanvas) return;
    try {
      const dataUrl = previewCanvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `webcam-snapshot-${actualWidth}x${actualHeight}.png`;
      link.click();
      setStatusMsg(ui.statusSnapshotSaved);
      setErrorMsg('');
    } catch {
      setErrorMsg(ui.snapshotError);
    }
  }, [actualHeight, actualWidth, ui.snapshotError, ui.statusSnapshotSaved]);

  const reportJson = useMemo(() => {
    const report = buildWebcamReport({
      source: sourceMode === 'camera' ? 'camera' : 'calibration',
      deviceLabel: deviceDisplayLabel,
      targetPreset: activePreset,
      actualWidth,
      actualHeight,
      reportedFrameRate: sourceMode === 'camera' && trackInfo ? trackInfo.frameRate : null,
      facingMode: sourceMode === 'camera' && trackInfo ? trackInfo.facingMode : null,
      mirrored,
      guideEnabled,
      fps: fpsMetrics,
      analysis,
      timestampIso: capturedIso,
    });
    return serializeWebcamReport(report);
  }, [
    activePreset,
    actualHeight,
    actualWidth,
    analysis,
    capturedIso,
    deviceDisplayLabel,
    fpsMetrics,
    guideEnabled,
    mirrored,
    sourceMode,
    trackInfo,
  ]);

  // Histogram SVG geometry
  const lumaArea = useMemo(
    () => buildHistogramAreaPath(analysis.lumaHist, analysis.maxBinCount, HIST_W, HIST_H),
    [analysis.lumaHist, analysis.maxBinCount],
  );
  const lumaLine = useMemo(
    () => buildHistogramPolyline(analysis.lumaHist, analysis.maxBinCount, HIST_W, HIST_H),
    [analysis.lumaHist, analysis.maxBinCount],
  );
  const rLine = useMemo(
    () => buildHistogramPolyline(analysis.rHist, analysis.maxBinCount, HIST_W, HIST_H),
    [analysis.maxBinCount, analysis.rHist],
  );
  const gLine = useMemo(
    () => buildHistogramPolyline(analysis.gHist, analysis.maxBinCount, HIST_W, HIST_H),
    [analysis.gHist, analysis.maxBinCount],
  );
  const bLine = useMemo(
    () => buildHistogramPolyline(analysis.bHist, analysis.maxBinCount, HIST_W, HIST_H),
    [analysis.bHist, analysis.maxBinCount],
  );

  const hasShadowAlert = analysis.shadowCrushRatio >= 0.16;
  const hasHighlightAlert = analysis.highlightClipRatio >= 0.14;
  const GradeIcon =
    analysis.lightingGrade === 'balanced'
      ? IconCircleCheck
      : analysis.lightingGrade === 'overexposed'
        ? IconSun
        : analysis.lightingGrade === 'underexposed'
          ? IconMoon
          : IconAlertTriangle;

  return (
    <div className="stack" dir={dir}>
      {/* Hidden video element backing live webcam draw */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
      />

      {/* Primary control bar */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            {sourceMode === 'camera' ? (
              <button
                type="button"
                className="btn"
                onClick={handleStopCamera}
              >
                <IconPlayerStop size={18} aria-hidden="true" />
                {ui.stopCameraBtn}
              </button>
            ) : (
              <button
                type="button"
                className="btn primary"
                disabled={isStarting}
                onClick={() => void startCamera(presetId)}
              >
                <IconPlayerPlay size={18} aria-hidden="true" />
                {ui.startCameraBtn}
              </button>
            )}

            <button
              type="button"
              className="btn"
              onClick={() => void refreshDevices()}
            >
              <IconRefresh size={18} aria-hidden="true" />
              {ui.refreshDevicesBtn}
            </button>

            <button
              type="button"
              className="btn"
              onClick={handleCaptureSnapshot}
            >
              <IconDownload size={18} aria-hidden="true" />
              {ui.snapshotBtn}
            </button>
          </div>

          <span style={gradeBadgePalette(analysis.lightingGrade)}>
            <GradeIcon size={16} aria-hidden="true" />
            {getLightingGradeLabel(ui, analysis.lightingGrade)}
          </span>
        </div>

        <div className="pair" style={{ gap: '0.75rem' }}>
          <label>
            {ui.resolutionLabel}
            <select
              value={presetId}
              onChange={(e) => handlePresetChange(e.target.value as ResolutionPresetId)}
            >
              {RESOLUTION_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.shortLabel} ({preset.width}×{preset.height})
                </option>
              ))}
            </select>
          </label>

          <label>
            {ui.cameraLabel}
            <select
              value={selectedDeviceId}
              onChange={(e) => handleDeviceChange(e.target.value)}
            >
              <option value="">
                {devices.length === 0 ? ui.cameraNoDevices : ui.cameraDefaultOption}
              </option>
              {devices.map((device) => (
                <option key={device.deviceId} value={device.deviceId}>
                  {device.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="row" style={{ flexWrap: 'wrap', gap: '0.65rem', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          {sourceMode === 'calibration' ? (
            <label style={{ flex: '1 1 220px', maxWidth: '340px' }}>
              {ui.sceneLabel}
              <select
                value={sceneId}
                onChange={(e) => setSceneId(e.target.value as LightingSceneId)}
              >
                {LIGHTING_SCENES.map((scene) => (
                  <option key={scene} value={scene}>
                    {getSceneLabel(ui, scene)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <IconEye size={16} aria-hidden="true" />
              <span>{ui.sourceModeLive}</span>
            </div>
          )}

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className={mirrored ? 'btn primary' : 'btn'}
              aria-pressed={mirrored}
              onClick={() => setMirrored((prev) => !prev)}
            >
              <IconFlipHorizontal size={18} aria-hidden="true" />
              {ui.mirrorToggle}
            </button>

            <button
              type="button"
              className={guideEnabled ? 'btn primary' : 'btn'}
              aria-pressed={guideEnabled}
              onClick={() => setGuideEnabled((prev) => !prev)}
            >
              <IconLayoutGrid size={18} aria-hidden="true" />
              {ui.guideToggle}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.5rem',
              padding: '0.65rem 0.85rem',
              borderRadius: '0.65rem',
              border: '1px solid rgba(190, 18, 60, 0.4)',
              background: 'rgba(190, 18, 60, 0.08)',
              color: '#be123c',
              fontSize: '0.9rem',
            }}
          >
            <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && !errorMsg && (
          <div
            role="status"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              fontSize: '0.88rem',
              color: 'var(--muted, #64748b)',
            }}
          >
            <IconInfoCircle size={16} aria-hidden="true" />
            <span>{statusMsg}</span>
          </div>
        )}
      </div>

      {/* Main split workspace: Preview Canvas + Live Histogram */}
      <div className="split" style={{ gap: '1rem', alignItems: 'start' }}>
        <div className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
              <IconDeviceDesktop size={18} aria-hidden="true" />
              {sourceMode === 'camera' ? ui.sourceModeLive : ui.sourceModeCalibration}
            </span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.15rem 0.55rem',
                borderRadius: '999px',
                fontSize: '0.74rem',
                fontWeight: 700,
                letterSpacing: '0.04em',
                color: sourceMode === 'camera' ? '#be123c' : '#0369a1',
                background:
                  sourceMode === 'camera'
                    ? 'rgba(190, 18, 60, 0.12)'
                    : 'rgba(3, 105, 161, 0.12)',
                border:
                  sourceMode === 'camera'
                    ? '1px solid rgba(190, 18, 60, 0.35)'
                    : '1px solid rgba(3, 105, 161, 0.35)',
              }}
            >
              {sourceMode === 'camera' ? ui.liveBadge : ui.simBadge}
            </span>
          </div>

          <div
            style={{
              width: '100%',
              borderRadius: '0.75rem',
              overflow: 'hidden',
              background: '#0f172a',
              border: '1px solid rgba(148, 163, 184, 0.25)',
            }}
          >
            <canvas
              ref={previewCanvasRef}
              aria-label={ui.previewAria}
              style={{
                display: 'block',
                width: '100%',
                height: 'auto',
              }}
            />
          </div>

          <p className="meta" style={{ margin: 0 }}>
            {getLightingGradeAdvice(ui, analysis.lightingGrade)}
          </p>

          {(hasShadowAlert || hasHighlightAlert) && (
            <div
              role="status"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.3rem',
                padding: '0.65rem 0.85rem',
                borderRadius: '0.65rem',
                background: 'rgba(180, 83, 9, 0.1)',
                border: '1px solid rgba(180, 83, 9, 0.35)',
                fontSize: '0.86rem',
              }}
            >
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#b45309' }}>
                <IconAlertTriangle size={16} aria-hidden="true" />
                {ui.exposureAlertTitle}
              </strong>
              {hasShadowAlert && <span>{ui.exposureAlertShadow}</span>}
              {hasHighlightAlert && <span>{ui.exposureAlertHighlight}</span>}
            </div>
          )}
        </div>

        {/* Histogram & Exposure Telemetry Panel */}
        <div className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}>
              <IconActivity size={18} aria-hidden="true" />
              {ui.histogramTitle}
            </span>
            <span className="meta" style={tabularStyle}>
              {ui.meanRgbLabel}: {formatNumber(lang, analysis.meanR, { maximumFractionDigits: 0 })} /{' '}
              {formatNumber(lang, analysis.meanG, { maximumFractionDigits: 0 })} /{' '}
              {formatNumber(lang, analysis.meanB, { maximumFractionDigits: 0 })}
            </span>
          </div>

          <div
            style={{
              width: '100%',
              borderRadius: '0.65rem',
              padding: '0.5rem',
              background: '#0f172a',
              border: '1px solid rgba(148, 163, 184, 0.25)',
            }}
          >
            <svg
              role="img"
              aria-label={ui.histogramAria}
              viewBox={`0 0 ${HIST_W} ${HIST_H}`}
              preserveAspectRatio="none"
              style={{
                display: 'block',
                width: '100%',
                height: '150px',
                direction: 'ltr',
              }}
            >
              {/* Subtle reference grid lines */}
              <line x1={HIST_W * 0.25} y1={0} x2={HIST_W * 0.25} y2={HIST_H} stroke="rgba(148,163,184,0.18)" strokeDasharray="3 4" />
              <line x1={HIST_W * 0.5} y1={0} x2={HIST_W * 0.5} y2={HIST_H} stroke="rgba(148,163,184,0.28)" strokeDasharray="3 4" />
              <line x1={HIST_W * 0.75} y1={0} x2={HIST_W * 0.75} y2={HIST_H} stroke="rgba(148,163,184,0.18)" strokeDasharray="3 4" />
              <line x1={0} y1={HIST_H * 0.5} x2={HIST_W} y2={HIST_H * 0.5} stroke="rgba(148,163,184,0.16)" />

              {/* Luma filled distribution */}
              {lumaArea && <path d={lumaArea} fill="rgba(226, 232, 240, 0.2)" />}

              {/* R/G/B curves */}
              {rLine && <polyline points={rLine} fill="none" stroke="rgba(248, 113, 113, 0.85)" strokeWidth="1.6" />}
              {gLine && <polyline points={gLine} fill="none" stroke="rgba(74, 222, 128, 0.85)" strokeWidth="1.6" />}
              {bLine && <polyline points={bLine} fill="none" stroke="rgba(96, 165, 250, 0.88)" strokeWidth="1.6" />}
              {lumaLine && <polyline points={lumaLine} fill="none" stroke="rgba(248, 250, 252, 0.95)" strokeWidth="1.9" />}
            </svg>

            <div
              className="row"
              style={{
                justifyContent: 'space-between',
                marginTop: '0.35rem',
                fontSize: '0.72rem',
                color: '#cbd5e1',
                ...tabularStyle,
              }}
            >
              <span>{ui.histogramShadowAxis}</span>
              <span>{ui.histogramMidAxis}</span>
              <span>{ui.histogramHighlightAxis}</span>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.75rem',
              fontSize: '0.8rem',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 10, height: 10, borderRadius: 99, background: '#94a3b8' }} aria-hidden="true" />
              {ui.histogramLegendLuma}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 10, height: 10, borderRadius: 99, background: '#f87171' }} aria-hidden="true" />
              {ui.histogramLegendR}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 10, height: 10, borderRadius: 99, background: '#4ade80' }} aria-hidden="true" />
              {ui.histogramLegendG}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 10, height: 10, borderRadius: 99, background: '#60a5fa' }} aria-hidden="true" />
              {ui.histogramLegendB}
            </span>
          </div>

          {/* Exposure Key Metrics Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(126px, 1fr))',
              gap: '0.6rem',
            }}
          >
            <div className="stat">
              <span>{ui.statBrightnessLabel}</span>
              <strong style={tabularStyle}>
                {formatNumber(lang, analysis.meanLuma, { maximumFractionDigits: 1 })}
                {ui.unitLumaMax}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statContrastLabel}</span>
              <strong style={tabularStyle}>
                {formatNumber(lang, analysis.contrastStdDev, { maximumFractionDigits: 1 })}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statDynamicRangeLabel}</span>
              <strong style={tabularStyle}>
                {formatNumber(lang, analysis.dynamicRange, { maximumFractionDigits: 0 })}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statShadowCrushLabel}</span>
              <strong style={tabularStyle}>{formatPercent(lang, analysis.shadowCrushRatio)}</strong>
            </div>
            <div className="stat">
              <span>{ui.statHighlightClipLabel}</span>
              <strong style={tabularStyle}>{formatPercent(lang, analysis.highlightClipRatio)}</strong>
            </div>
            <div className="stat">
              <span>{ui.statColorTempLabel}</span>
              <strong style={tabularStyle}>
                {getTempLabel(ui, analysis.colorTempBias)} · {formatNumber(lang, analysis.estimatedKelvin, { maximumFractionDigits: 0 })} {ui.unitK}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* Live FPS & Resolution Stats Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div className="panel stat">
          <span>{ui.statFpsLabel}</span>
          <strong style={tabularStyle}>
            {formatNumber(lang, fpsMetrics.fps, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} {ui.unitFps}
          </strong>
          <small className="meta" style={tabularStyle}>
            {ui.statFpsMeta}: {formatNumber(lang, fpsMetrics.minFps, { maximumFractionDigits: 0 })}–
            {formatNumber(lang, fpsMetrics.maxFps, { maximumFractionDigits: 0 })}
          </small>
        </div>

        <div className="panel stat">
          <span>{ui.statFrameTimeLabel}</span>
          <strong style={tabularStyle}>
            {formatNumber(lang, fpsMetrics.avgFrameMs, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} {ui.unitMs}
          </strong>
          <small className="meta" style={tabularStyle}>
            {ui.statJitterLabel}: {formatNumber(lang, fpsMetrics.jitterMs, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} {ui.unitMs}
          </small>
        </div>

        <div className="panel stat">
          <span>{ui.trackActualLabel}</span>
          <strong style={tabularStyle}>
            {actualWidth}×{actualHeight}
          </strong>
          <small className="meta" style={tabularStyle}>
            {ui.statAspectLabel}: {aspectLabel}
          </small>
        </div>

        <div className="panel stat">
          <span>{ui.statMegapixelsLabel}</span>
          <strong style={tabularStyle}>
            {formatNumber(lang, megapixels, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {ui.unitMp}
          </strong>
          <small className="meta">{getMatchLabel(ui, probeMatchStatus)}</small>
        </div>
      </div>

      {/* Track Settings Inspection Table */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconAdjustments size={18} aria-hidden="true" />
            {ui.trackTitle}
          </strong>
          <span style={matchBadgeStyle(probeMatchStatus)}>
            <IconSparkles size={14} aria-hidden="true" />
            {getMatchLabel(ui, probeMatchStatus)}
          </span>
        </div>

        <div className="table-scroll">
          <table>
            <tbody>
              <tr>
                <th scope="row">{ui.trackSourceLabel}</th>
                <td>{sourceMode === 'camera' ? ui.sourceModeLive : ui.sourceModeCalibration}</td>
              </tr>
              <tr>
                <th scope="row">{ui.trackDeviceLabel}</th>
                <td>{deviceDisplayLabel}</td>
              </tr>
              <tr>
                <th scope="row">{ui.trackTargetLabel}</th>
                <td style={tabularStyle}>
                  {activePreset.shortLabel} ({activePreset.width}×{activePreset.height})
                </td>
              </tr>
              <tr>
                <th scope="row">{ui.trackActualLabel}</th>
                <td style={tabularStyle}>
                  {actualWidth}×{actualHeight} ({aspectLabel})
                </td>
              </tr>
              <tr>
                <th scope="row">{ui.trackStatusLabel}</th>
                <td>{getMatchLabel(ui, probeMatchStatus)}</td>
              </tr>
              <tr>
                <th scope="row">{ui.trackReportedFpsLabel}</th>
                <td style={tabularStyle}>
                  {sourceMode === 'camera' && trackInfo && trackInfo.frameRate !== null
                    ? `${formatNumber(lang, trackInfo.frameRate, { maximumFractionDigits: 1 })} ${ui.unitFps}`
                    : ui.trackNotReported}
                </td>
              </tr>
              <tr>
                <th scope="row">{ui.trackFacingLabel}</th>
                <td>
                  {getFacingLabel(ui, sourceMode === 'camera' && trackInfo ? trackInfo.facingMode : null)}
                </td>
              </tr>
              <tr>
                <th scope="row">{ui.trackAspectLabel}</th>
                <td style={tabularStyle}>
                  {sourceMode === 'camera' && trackInfo && trackInfo.aspectRatio !== null
                    ? formatNumber(lang, trackInfo.aspectRatio, { minimumFractionDigits: 2, maximumFractionDigits: 3 })
                    : aspectLabel}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Diagnostic JSON Report Export */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <div className="stack" style={{ gap: '0.2rem' }}>
            <strong>{ui.reportTitle}</strong>
            <span className="meta">{ui.reportHint}</span>
          </div>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <Copy text={reportJson} common={common} />
            <Download
              common={common}
              text={reportJson}
              name={`webcam-diagnostic-${actualWidth}x${actualHeight}.json`}
              type="application/json"
            />
            <button
              type="button"
              className="btn"
              onClick={() => setShowJson((prev) => !prev)}
            >
              {showJson ? ui.reportToggleHide : ui.reportToggleShow}
            </button>
          </div>
        </div>

        {showJson && (
          <pre
            dir="ltr"
            aria-label={ui.reportJsonAria}
            className="output"
            style={{
              margin: 0,
              maxHeight: '280px',
              overflow: 'auto',
              fontSize: '0.8rem',
              lineHeight: 1.45,
              ...tabularStyle,
            }}
          >
            {reportJson}
          </pre>
        )}
      </div>
    </div>
  );
}
