export type CaptureMode = 'screen-pip' | 'screen-only' | 'webcam-only';

export type ResolutionPresetId = '720p' | '1080p' | '1440p';

export type FpsOption = 24 | 30 | 60;

export type VideoBitrateMbps = 1.5 | 3 | 5 | 8;

export type PipCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export type PipShape = 'circle' | 'rounded' | 'rectangle';

export type ContainerPreference = 'auto' | 'mp4' | 'webm';

export type ContainerExtension = 'mp4' | 'webm';

export type RecorderPhase = 'idle' | 'countdown' | 'recording' | 'paused' | 'stopping';

export type CaptureErrorCode =
  | 'not-allowed'
  | 'not-found'
  | 'not-readable'
  | 'overconstrained'
  | 'aborted'
  | 'unsupported'
  | 'recorder-unsupported'
  | 'unknown';

export type ResolutionPreset = {
  id: ResolutionPresetId;
  label: string;
  width: number;
  height: number;
};

export type PipConfig = {
  corner: PipCorner;
  shape: PipShape;
  sizePercent: number;
  marginPx: number;
  borderWidthPx: number;
  borderColor: string;
  mirrored: boolean;
};

export type PipRect = {
  x: number;
  y: number;
  width: number;
  height: number;
  borderRadius: number;
  cx: number;
  cy: number;
};

export type CropRect = {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
};

export type CodecCandidate = {
  mimeType: string;
  extension: ContainerExtension;
  shortLabel: string;
  codecTag: string;
};

export type NegotiatedCodec = {
  mimeType: string;
  extension: ContainerExtension;
  shortLabel: string;
  codecTag: string;
  isFallback: boolean;
};

export type RecorderState = {
  phase: RecorderPhase;
  countdownRemaining: number;
  elapsedMs: number;
};

export type RecorderAction =
  | { type: 'START_COUNTDOWN'; seconds: number }
  | { type: 'COUNTDOWN_TICK' }
  | { type: 'START_RECORDING' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'BEGIN_STOP' }
  | { type: 'STOP_COMPLETE' }
  | { type: 'CANCEL' }
  | { type: 'ELAPSED_TICK'; deltaMs: number };

export const CAPTURE_MODES: readonly CaptureMode[] = ['screen-pip', 'screen-only', 'webcam-only'];

export const RESOLUTION_PRESETS: readonly ResolutionPreset[] = [
  { id: '720p', label: '720p', width: 1280, height: 720 },
  { id: '1080p', label: '1080p', width: 1920, height: 1080 },
  { id: '1440p', label: '1440p', width: 2560, height: 1440 },
];

export const FPS_OPTIONS: readonly FpsOption[] = [24, 30, 60];

export const BITRATE_OPTIONS_MBPS: readonly VideoBitrateMbps[] = [1.5, 3, 5, 8];

export const PIP_CORNERS: readonly PipCorner[] = [
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
];

export const PIP_SHAPES: readonly PipShape[] = ['circle', 'rounded', 'rectangle'];

export const PIP_BORDER_SWATCHES: readonly string[] = [
  '#38bdf8',
  '#ffffff',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#818cf8',
  'none',
];

export const MIN_PIP_SIZE_PERCENT = 10;
export const MAX_PIP_SIZE_PERCENT = 32;
export const MIN_PIP_MARGIN_PX = 0;
export const MAX_PIP_MARGIN_PX = 96;
export const MIN_PIP_BORDER_PX = 0;
export const MAX_PIP_BORDER_PX = 12;

export const MIC_AUDIO_KBPS = 128;
export const SYSTEM_AUDIO_KBPS = 64;

export const CANDIDATE_CODECS: readonly CodecCandidate[] = [
  {
    mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    extension: 'mp4',
    shortLabel: 'MP4',
    codecTag: 'H.264 / AAC',
  },
  {
    mimeType: 'video/mp4',
    extension: 'mp4',
    shortLabel: 'MP4',
    codecTag: 'Auto',
  },
  {
    mimeType: 'video/webm;codecs=vp9,opus',
    extension: 'webm',
    shortLabel: 'WebM',
    codecTag: 'VP9 / Opus',
  },
  {
    mimeType: 'video/webm;codecs=vp8,opus',
    extension: 'webm',
    shortLabel: 'WebM',
    codecTag: 'VP8 / Opus',
  },
  {
    mimeType: 'video/webm',
    extension: 'webm',
    shortLabel: 'WebM',
    codecTag: 'Auto',
  },
];

export const DEFAULT_PIP_CONFIG: PipConfig = {
  corner: 'bottom-right',
  shape: 'circle',
  sizePercent: 22,
  marginPx: 28,
  borderWidthPx: 4,
  borderColor: '#38bdf8',
  mirrored: true,
};

export const INITIAL_RECORDER_STATE: RecorderState = {
  phase: 'idle',
  countdownRemaining: 0,
  elapsedMs: 0,
};

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function clampPipSizePercent(value: number): number {
  return Math.round(clampNumber(value, MIN_PIP_SIZE_PERCENT, MAX_PIP_SIZE_PERCENT));
}

export function clampPipMargin(value: number): number {
  return Math.round(clampNumber(value, MIN_PIP_MARGIN_PX, MAX_PIP_MARGIN_PX));
}

export function clampPipBorderWidth(value: number): number {
  return Math.round(clampNumber(value, MIN_PIP_BORDER_PX, MAX_PIP_BORDER_PX));
}

export function getResolutionPreset(id: ResolutionPresetId): ResolutionPreset {
  const found = RESOLUTION_PRESETS.find((preset) => preset.id === id);
  return found ?? RESOLUTION_PRESETS[1];
}

export function computePipRect(
  canvasWidth: number,
  canvasHeight: number,
  config: PipConfig,
  sourceAspect = 16 / 9,
): PipRect {
  const safeW = Math.max(120, Math.round(Number.isFinite(canvasWidth) ? canvasWidth : 1280));
  const safeH = Math.max(80, Math.round(Number.isFinite(canvasHeight) ? canvasHeight : 720));
  const sizePct = clampPipSizePercent(config.sizePercent);
  const maxMargin = Math.floor(Math.min(safeW, safeH) * 0.25);
  const margin = Math.min(clampPipMargin(config.marginPx), maxMargin);

  const availW = Math.max(40, safeW - margin * 2);
  const availH = Math.max(40, safeH - margin * 2);

  let width: number;
  let height: number;
  let borderRadius: number;

  if (config.shape === 'circle') {
    const rawSide = Math.round(Math.min(safeW, safeH) * (sizePct / 100));
    const side = Math.max(40, Math.min(availW, availH, rawSide));
    width = side;
    height = side;
    borderRadius = side / 2;
  } else {
    const safeAspect =
      Number.isFinite(sourceAspect) && sourceAspect > 0.2 && sourceAspect < 5 ? sourceAspect : 16 / 9;
    let rawW = Math.max(48, Math.round(safeW * (sizePct / 100)));
    let rawH = Math.max(36, Math.round(rawW / safeAspect));
    if (rawW > availW) {
      rawW = availW;
      rawH = Math.round(rawW / safeAspect);
    }
    if (rawH > availH) {
      rawH = availH;
      rawW = Math.round(rawH * safeAspect);
    }
    width = Math.max(40, rawW);
    height = Math.max(32, rawH);
    borderRadius = config.shape === 'rounded' ? Math.round(Math.min(width, height) * 0.14) : 0;
  }

  let x = margin;
  let y = margin;
  switch (config.corner) {
    case 'top-left':
      x = margin;
      y = margin;
      break;
    case 'top-right':
      x = safeW - margin - width;
      y = margin;
      break;
    case 'bottom-left':
      x = margin;
      y = safeH - margin - height;
      break;
    case 'bottom-right':
      x = safeW - margin - width;
      y = safeH - margin - height;
      break;
  }

  return {
    x,
    y,
    width,
    height,
    borderRadius,
    cx: x + width / 2,
    cy: y + height / 2,
  };
}

export function computeCoverCrop(
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number,
): CropRect {
  const safeSrcW = Math.max(1, srcWidth);
  const safeSrcH = Math.max(1, srcHeight);
  const safeDstW = Math.max(1, dstWidth);
  const safeDstH = Math.max(1, dstHeight);

  const srcAspect = safeSrcW / safeSrcH;
  const dstAspect = safeDstW / safeDstH;

  if (srcAspect > dstAspect) {
    const sw = safeSrcH * dstAspect;
    return {
      sx: (safeSrcW - sw) / 2,
      sy: 0,
      sw,
      sh: safeSrcH,
    };
  }

  const sh = safeSrcW / dstAspect;
  return {
    sx: 0,
    sy: (safeSrcH - sh) / 2,
    sw: safeSrcW,
    sh,
  };
}

export function computeAudioBitrateKbps(micEnabled: boolean, systemAudioEnabled: boolean): number {
  let total = 0;
  if (micEnabled) total += MIC_AUDIO_KBPS;
  if (systemAudioEnabled) total += SYSTEM_AUDIO_KBPS;
  return total;
}

export function estimateTotalBitrateBps(
  videoBitrateMbps: number,
  micEnabled: boolean,
  systemAudioEnabled: boolean,
): number {
  const safeVideoMbps = clampNumber(videoBitrateMbps, 0.25, 40);
  const audioKbps = computeAudioBitrateKbps(micEnabled, systemAudioEnabled);
  return Math.round(safeVideoMbps * 1_000_000 + audioKbps * 1_000);
}

export function estimateFileSizeBytes(
  durationSec: number,
  videoBitrateMbps: number,
  micEnabled: boolean,
  systemAudioEnabled: boolean,
): number {
  const safeSec = Math.max(0, Number.isFinite(durationSec) ? durationSec : 0);
  const bps = estimateTotalBitrateBps(videoBitrateMbps, micEnabled, systemAudioEnabled);
  return Math.round((bps / 8) * safeSec);
}

export function estimateFileSizeMB(
  durationSec: number,
  videoBitrateMbps: number,
  micEnabled: boolean,
  systemAudioEnabled: boolean,
): number {
  return estimateFileSizeBytes(durationSec, videoBitrateMbps, micEnabled, systemAudioEnabled) / 1_000_000;
}

export function estimateRecordingRates(
  videoBitrateMbps: number,
  micEnabled: boolean,
  systemAudioEnabled: boolean,
): { bytesPerSecond: number; mbPerMinute: number; minutesPer100MB: number } {
  const bps = estimateTotalBitrateBps(videoBitrateMbps, micEnabled, systemAudioEnabled);
  const bytesPerSecond = bps / 8;
  const mbPerMinute = (bytesPerSecond * 60) / 1_000_000;
  const minutesPer100MB = mbPerMinute > 0 ? 100 / mbPerMinute : 0;
  return {
    bytesPerSecond,
    mbPerMinute,
    minutesPer100MB,
  };
}

export function negotiateMimeType(
  isTypeSupported: (mime: string) => boolean,
  preference: ContainerPreference = 'auto',
): NegotiatedCodec {
  const ordered: CodecCandidate[] = [];
  if (preference === 'webm') {
    for (const c of CANDIDATE_CODECS) {
      if (c.extension === 'webm') ordered.push(c);
    }
    for (const c of CANDIDATE_CODECS) {
      if (c.extension === 'mp4') ordered.push(c);
    }
  } else if (preference === 'mp4') {
    for (const c of CANDIDATE_CODECS) {
      if (c.extension === 'mp4') ordered.push(c);
    }
    for (const c of CANDIDATE_CODECS) {
      if (c.extension === 'webm') ordered.push(c);
    }
  } else {
    for (const c of CANDIDATE_CODECS) {
      ordered.push(c);
    }
  }

  for (const candidate of ordered) {
    let supported = false;
    try {
      supported = isTypeSupported(candidate.mimeType);
    } catch {
      supported = false;
    }
    if (supported) {
      return {
        mimeType: candidate.mimeType,
        extension: candidate.extension,
        shortLabel: candidate.shortLabel,
        codecTag: candidate.codecTag,
        isFallback: preference !== 'auto' && candidate.extension !== preference,
      };
    }
  }

  return {
    mimeType: '',
    extension: 'webm',
    shortLabel: 'WebM',
    codecTag: 'Default',
    isFallback: true,
  };
}

export function listCodecSupport(
  isTypeSupported: (mime: string) => boolean,
): { candidate: CodecCandidate; supported: boolean }[] {
  return CANDIDATE_CODECS.map((candidate) => {
    let supported = false;
    try {
      supported = isTypeSupported(candidate.mimeType);
    } catch {
      supported = false;
    }
    return { candidate, supported };
  });
}

export function formatDuration(totalSeconds: number, includeTenths = false): string {
  const safeSec = Math.max(0, Number.isFinite(totalSeconds) ? totalSeconds : 0);
  const wholeSec = Math.floor(safeSec);
  const hours = Math.floor(wholeSec / 3600);
  const minutes = Math.floor((wholeSec % 3600) / 60);
  const seconds = wholeSec % 60;

  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const base = hours > 0 ? `${String(hours).padStart(2, '0')}:${mm}:${ss}` : `${mm}:${ss}`;

  if (!includeTenths) return base;
  const tenths = Math.floor((safeSec - wholeSec) * 10);
  return `${base}.${tenths}`;
}

export function sanitizeTakeName(raw: string, fallback = 'recording'): string {
  const cleaned = raw
    .trim()
    .replace(/[/\\:*?"<>|]+/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return cleaned || fallback;
}

export function buildTakeFilename(
  rawName: string,
  extension: ContainerExtension,
  isoTimestamp?: string,
): string {
  const stem = sanitizeTakeName(rawName, 'recording').toLowerCase();
  if (!isoTimestamp) return `${stem}.${extension}`;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(isoTimestamp);
  if (!match) return `${stem}.${extension}`;
  const stamp = `${match[1]}${match[2]}${match[3]}-${match[4]}${match[5]}`;
  return `${stem}-${stamp}.${extension}`;
}

export function recorderReducer(state: RecorderState, action: RecorderAction): RecorderState {
  switch (action.type) {
    case 'START_COUNTDOWN': {
      if (state.phase !== 'idle') return state;
      const secs = Math.max(1, Math.min(10, Math.round(action.seconds)));
      return { phase: 'countdown', countdownRemaining: secs, elapsedMs: 0 };
    }
    case 'COUNTDOWN_TICK': {
      if (state.phase !== 'countdown') return state;
      const next = state.countdownRemaining - 1;
      if (next <= 0) {
        return { phase: 'recording', countdownRemaining: 0, elapsedMs: 0 };
      }
      return { phase: 'countdown', countdownRemaining: next, elapsedMs: 0 };
    }
    case 'START_RECORDING': {
      if (state.phase !== 'idle' && state.phase !== 'countdown') return state;
      return { phase: 'recording', countdownRemaining: 0, elapsedMs: 0 };
    }
    case 'PAUSE': {
      if (state.phase !== 'recording') return state;
      return { ...state, phase: 'paused' };
    }
    case 'RESUME': {
      if (state.phase !== 'paused') return state;
      return { ...state, phase: 'recording' };
    }
    case 'BEGIN_STOP': {
      if (state.phase !== 'recording' && state.phase !== 'paused') return state;
      return { ...state, phase: 'stopping' };
    }
    case 'STOP_COMPLETE': {
      return { phase: 'idle', countdownRemaining: 0, elapsedMs: 0 };
    }
    case 'CANCEL': {
      return { phase: 'idle', countdownRemaining: 0, elapsedMs: 0 };
    }
    case 'ELAPSED_TICK': {
      if (state.phase !== 'recording') return state;
      const delta = Number.isFinite(action.deltaMs) && action.deltaMs > 0 ? action.deltaMs : 0;
      return { ...state, elapsedMs: state.elapsedMs + delta };
    }
  }
}

export function evaluateCaptureErrorCode(err: unknown): CaptureErrorCode {
  if (!err || typeof err !== 'object') return 'unknown';
  const name = 'name' in err && typeof err.name === 'string' ? err.name : '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return 'not-allowed';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'not-found';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'not-readable';
    case 'OverconstrainedError':
    case 'ConstraintNotSatisfiedError':
      return 'overconstrained';
    case 'AbortError':
      return 'aborted';
    case 'NotSupportedError':
      return 'unsupported';
    default:
      return 'unknown';
  }
}
