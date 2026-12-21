export const BYTES_PER_MB = 1_000_000;
export const DEFAULT_SAFETY_MARGIN_PCT = 5;
export const DEFAULT_TARGET_MB = 10;
export const DEFAULT_MAX_VIDEO_KBPS = 25_000;
export const MIN_USABLE_VIDEO_KBPS = 50;
export const MIN_TARGET_MB = 0.5;
export const MAX_TARGET_MB = 2000;
export const MIN_DURATION_SEC = 0.5;
export const MAX_DURATION_SEC = 14_400;
export const MIN_SAFETY_MARGIN_PCT = 0;
export const MAX_SAFETY_MARGIN_PCT = 25;
export const QUALITY_FLOOR_SHARP_BPP = 0.1;
export const QUALITY_FLOOR_CRISP_BPP = 0.15;

export type PresetId =
  | 'discord-10'
  | 'discord-25'
  | 'discord-50'
  | 'discord-100'
  | 'discord-500'
  | 'email-20'
  | 'slack-8'
  | 'custom';

export type TierId = '1080p60' | '1080p30' | '720p60' | '720p30' | '480p30' | '360p30';

export type QualityRating = 'poor' | 'fair' | 'good' | 'sharp' | 'crisp';

export type AudioBitrateOption = 0 | 64 | 96 | 128 | 160;

export type FfmpegCodec = 'h264' | 'vp9';

export type FfmpegShell = 'bash' | 'powershell';

export type PlatformPreset = {
  id: PresetId;
  limitMb: number;
  defaultSafetyMarginPct: number;
};

export type ResolutionTier = {
  id: TierId;
  label: string;
  width: number;
  height: number;
  fps: number;
  pixelsPerSecond: number;
};

export type BudgetErrorCode =
  | 'invalid_target'
  | 'invalid_duration'
  | 'invalid_margin'
  | 'invalid_audio';

export type TierEvaluation = {
  id: TierId;
  label: string;
  width: number;
  height: number;
  fps: number;
  bpp: number;
  rating: QualityRating;
  recommended: boolean;
};

export type BitrateBudgetInput = {
  targetMb: number;
  durationSec: number;
  safetyMarginPct?: number;
  audioKbps?: AudioBitrateOption | 'auto';
  muted?: boolean;
  tierId?: TierId | 'auto';
  minRecommendedBpp?: number;
  maxVideoKbps?: number;
};

export type BitrateBudget = {
  targetMb: number;
  limitBytes: number;
  safetyMarginPct: number;
  overheadBytes: number;
  safeBytes: number;
  durationSec: number;
  totalKbps: number;
  audioKbps: number;
  autoAudioRecommendedKbps: AudioBitrateOption;
  audioStarved: boolean;
  rawVideoKbps: number;
  videoKbps: number;
  videoBytes: number;
  audioBytes: number;
  estimatedTotalBytes: number;
  remainingHeadroomBytes: number;
  videoShare: number;
  audioShare: number;
  overheadShare: number;
  headroomShare: number;
  clamped: boolean;
  tier: ResolutionTier;
  recommendedTier: ResolutionTier;
  bpp: number;
  qualityRating: QualityRating;
  maxDurationSharpSec: number;
  tiers: TierEvaluation[];
};

export type BudgetResult =
  | { ok: true; budget: BitrateBudget }
  | { ok: false; error: BudgetErrorCode };

export const AUDIO_BITRATE_OPTIONS: readonly AudioBitrateOption[] = [0, 64, 96, 128, 160];

export const PLATFORM_PRESETS: readonly PlatformPreset[] = [
  { id: 'discord-10', limitMb: 10, defaultSafetyMarginPct: 5 },
  { id: 'discord-25', limitMb: 25, defaultSafetyMarginPct: 5 },
  { id: 'discord-50', limitMb: 50, defaultSafetyMarginPct: 5 },
  { id: 'discord-100', limitMb: 100, defaultSafetyMarginPct: 5 },
  { id: 'discord-500', limitMb: 500, defaultSafetyMarginPct: 5 },
  { id: 'email-20', limitMb: 20, defaultSafetyMarginPct: 5 },
  { id: 'slack-8', limitMb: 8, defaultSafetyMarginPct: 5 },
  { id: 'custom', limitMb: 10, defaultSafetyMarginPct: 5 },
];

export const RESOLUTION_TIERS: readonly ResolutionTier[] = [
  { id: '1080p60', label: '1080p60', width: 1920, height: 1080, fps: 60, pixelsPerSecond: 1920 * 1080 * 60 },
  { id: '1080p30', label: '1080p30', width: 1920, height: 1080, fps: 30, pixelsPerSecond: 1920 * 1080 * 30 },
  { id: '720p60', label: '720p60', width: 1280, height: 720, fps: 60, pixelsPerSecond: 1280 * 720 * 60 },
  { id: '720p30', label: '720p30', width: 1280, height: 720, fps: 30, pixelsPerSecond: 1280 * 720 * 30 },
  { id: '480p30', label: '480p30', width: 854, height: 480, fps: 30, pixelsPerSecond: 854 * 480 * 30 },
  { id: '360p30', label: '360p30', width: 640, height: 360, fps: 30, pixelsPerSecond: 640 * 360 * 30 },
];

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function getPresetById(id: PresetId): PlatformPreset {
  return PLATFORM_PRESETS.find((preset) => preset.id === id) ?? PLATFORM_PRESETS[0];
}

export function getTierById(id: TierId): ResolutionTier {
  return RESOLUTION_TIERS.find((tier) => tier.id === id) ?? RESOLUTION_TIERS[3];
}

export function recommendAudioKbps(totalKbps: number, muted = false): AudioBitrateOption {
  if (muted || !Number.isFinite(totalKbps) || totalKbps <= 0) return 0;
  if (totalKbps < 220) return 64;
  if (totalKbps < 600) return 96;
  if (totalKbps < 1800) return 128;
  return 160;
}

export function computeBpp(videoKbps: number, width: number, height: number, fps: number): number {
  if (videoKbps <= 0 || width <= 0 || height <= 0 || fps <= 0) return 0;
  return (videoKbps * 1000) / (width * height * fps);
}

export function rateBppQuality(bpp: number): QualityRating {
  if (!Number.isFinite(bpp) || bpp < 0.04) return 'poor';
  if (bpp < 0.07) return 'fair';
  if (bpp < 0.1) return 'good';
  if (bpp < 0.15) return 'sharp';
  return 'crisp';
}

export function recommendTier(
  videoKbps: number,
  minBpp: number = QUALITY_FLOOR_SHARP_BPP,
): ResolutionTier {
  const safeFloor = Number.isFinite(minBpp) && minBpp > 0 ? minBpp : QUALITY_FLOOR_SHARP_BPP;
  for (const tier of RESOLUTION_TIERS) {
    const bpp = computeBpp(videoKbps, tier.width, tier.height, tier.fps);
    if (bpp >= safeFloor) return tier;
  }
  return RESOLUTION_TIERS[RESOLUTION_TIERS.length - 1];
}

export function computeMaxDurationSec(options: {
  targetMb: number;
  safetyMarginPct?: number;
  audioKbps: number;
  tier: ResolutionTier;
  qualityFloorBpp?: number;
}): number {
  const {
    targetMb,
    safetyMarginPct = DEFAULT_SAFETY_MARGIN_PCT,
    audioKbps,
    tier,
    qualityFloorBpp = QUALITY_FLOOR_SHARP_BPP,
  } = options;
  if (
    !Number.isFinite(targetMb) ||
    targetMb <= 0 ||
    !Number.isFinite(safetyMarginPct) ||
    safetyMarginPct < 0 ||
    safetyMarginPct >= 100 ||
    !Number.isFinite(audioKbps) ||
    audioKbps < 0 ||
    !Number.isFinite(qualityFloorBpp) ||
    qualityFloorBpp <= 0
  ) {
    return 0;
  }
  const safeBytes = targetMb * BYTES_PER_MB * (1 - safetyMarginPct / 100);
  const requiredVideoKbps = (tier.pixelsPerSecond * qualityFloorBpp) / 1000;
  const requiredTotalKbps = requiredVideoKbps + audioKbps;
  if (requiredTotalKbps <= 0) return 0;
  return (safeBytes * 8) / (requiredTotalKbps * 1000);
}

export function computeScaledDimensions(
  srcWidth: number,
  srcHeight: number,
  tier: ResolutionTier,
): { width: number; height: number } {
  if (
    !Number.isFinite(srcWidth) ||
    !Number.isFinite(srcHeight) ||
    srcWidth <= 0 ||
    srcHeight <= 0
  ) {
    return { width: tier.width, height: tier.height };
  }
  const maxLong = Math.max(tier.width, tier.height);
  const maxShort = Math.min(tier.width, tier.height);
  const isLandscape = srcWidth >= srcHeight;
  const boundW = isLandscape ? maxLong : maxShort;
  const boundH = isLandscape ? maxShort : maxLong;
  const scale = Math.min(1, boundW / srcWidth, boundH / srcHeight);
  const rawW = Math.max(2, Math.round((srcWidth * scale) / 2) * 2);
  const rawH = Math.max(2, Math.round((srcHeight * scale) / 2) * 2);
  return { width: rawW, height: rawH };
}

export function validateBudgetInput(input: BitrateBudgetInput): BudgetErrorCode | null {
  if (
    !Number.isFinite(input.targetMb) ||
    input.targetMb < MIN_TARGET_MB ||
    input.targetMb > MAX_TARGET_MB
  ) {
    return 'invalid_target';
  }
  if (
    !Number.isFinite(input.durationSec) ||
    input.durationSec < MIN_DURATION_SEC ||
    input.durationSec > MAX_DURATION_SEC
  ) {
    return 'invalid_duration';
  }
  const margin = input.safetyMarginPct ?? DEFAULT_SAFETY_MARGIN_PCT;
  if (
    !Number.isFinite(margin) ||
    margin < MIN_SAFETY_MARGIN_PCT ||
    margin > MAX_SAFETY_MARGIN_PCT
  ) {
    return 'invalid_margin';
  }
  if (input.audioKbps !== undefined && input.audioKbps !== 'auto') {
    if (!Number.isFinite(input.audioKbps) || input.audioKbps < 0 || input.audioKbps > 512) {
      return 'invalid_audio';
    }
  }
  return null;
}

export function computeBitrateBudget(input: BitrateBudgetInput): BudgetResult {
  const err = validateBudgetInput(input);
  if (err) return { ok: false, error: err };

  const targetMb = input.targetMb;
  const safetyMarginPct = input.safetyMarginPct ?? DEFAULT_SAFETY_MARGIN_PCT;
  const durationSec = input.durationSec;
  const muted = Boolean(input.muted);
  const maxVideoKbps =
    input.maxVideoKbps !== undefined && Number.isFinite(input.maxVideoKbps) && input.maxVideoKbps > 0
      ? input.maxVideoKbps
      : DEFAULT_MAX_VIDEO_KBPS;

  const limitBytes = targetMb * BYTES_PER_MB;
  const overheadBytes = limitBytes * (safetyMarginPct / 100);
  const safeBytes = Math.max(0, limitBytes - overheadBytes);
  const totalKbps = (safeBytes * 8) / (durationSec * 1000);

  const autoAudioRecommendedKbps = recommendAudioKbps(totalKbps, muted);
  const requestedAudio = muted
    ? 0
    : input.audioKbps === undefined || input.audioKbps === 'auto'
      ? autoAudioRecommendedKbps
      : input.audioKbps;

  let effectiveAudioKbps: number = requestedAudio;
  let audioStarved = false;
  if (!muted && requestedAudio > 0 && totalKbps - requestedAudio < MIN_USABLE_VIDEO_KBPS) {
    audioStarved = true;
    effectiveAudioKbps = Math.max(0, Math.min(requestedAudio, Math.floor(totalKbps - MIN_USABLE_VIDEO_KBPS)));
  }

  const rawVideoKbps = Math.max(0, totalKbps - effectiveAudioKbps);
  const clamped = rawVideoKbps > maxVideoKbps;
  const videoKbps = Math.round(clamped ? maxVideoKbps : rawVideoKbps);

  const videoBytes = (videoKbps * 1000 * durationSec) / 8;
  const audioBytes = (effectiveAudioKbps * 1000 * durationSec) / 8;
  const estimatedTotalBytes = videoBytes + audioBytes + overheadBytes;
  const remainingHeadroomBytes = Math.max(0, limitBytes - estimatedTotalBytes);

  const safeDivisor = limitBytes > 0 ? limitBytes : 1;
  const videoShare = clamp(videoBytes / safeDivisor, 0, 1);
  const audioShare = clamp(audioBytes / safeDivisor, 0, 1);
  const overheadShare = clamp(overheadBytes / safeDivisor, 0, 1);
  const headroomShare = clamp(1 - videoShare - audioShare - overheadShare, 0, 1);

  const recommendedTier = recommendTier(videoKbps, input.minRecommendedBpp ?? QUALITY_FLOOR_SHARP_BPP);
  const tier =
    !input.tierId || input.tierId === 'auto' ? recommendedTier : getTierById(input.tierId);
  const bpp = computeBpp(videoKbps, tier.width, tier.height, tier.fps);
  const qualityRating = rateBppQuality(bpp);

  const maxDurationSharpSec = computeMaxDurationSec({
    targetMb,
    safetyMarginPct,
    audioKbps: effectiveAudioKbps,
    tier,
    qualityFloorBpp: input.minRecommendedBpp ?? QUALITY_FLOOR_SHARP_BPP,
  });

  const tiers: TierEvaluation[] = RESOLUTION_TIERS.map((entry) => {
    const entryBpp = computeBpp(videoKbps, entry.width, entry.height, entry.fps);
    return {
      id: entry.id,
      label: entry.label,
      width: entry.width,
      height: entry.height,
      fps: entry.fps,
      bpp: entryBpp,
      rating: rateBppQuality(entryBpp),
      recommended: entry.id === recommendedTier.id,
    };
  });

  return {
    ok: true,
    budget: {
      targetMb,
      limitBytes,
      safetyMarginPct,
      overheadBytes,
      safeBytes,
      durationSec,
      totalKbps,
      audioKbps: effectiveAudioKbps,
      autoAudioRecommendedKbps,
      audioStarved,
      rawVideoKbps,
      videoKbps,
      videoBytes,
      audioBytes,
      estimatedTotalBytes,
      remainingHeadroomBytes,
      videoShare,
      audioShare,
      overheadShare,
      headroomShare,
      clamped,
      tier,
      recommendedTier,
      bpp,
      qualityRating,
      maxDurationSharpSec,
      tiers,
    },
  };
}

export function sanitizeShellFileName(name: string, fallback: string): string {
  const cleaned = name
    .replace(/[\r\n\0"`$;&|<>^]/g, '')
    .trim();
  return cleaned.length > 0 ? cleaned : fallback;
}

export function formatDurationCompact(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.round(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function buildOutputFileName(sourceName: string, targetMb: number, ext: 'mp4' | 'webm'): string {
  const base = sourceName
    .replace(/\.[^.]+$/, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const slug = base || 'video';
  const mbTag = Number.isInteger(targetMb) ? String(targetMb) : targetMb.toFixed(1).replace('.', 'p');
  return `${slug}-${mbTag}mb.${ext}`;
}

export type FfmpegCommandOptions = {
  inputName: string;
  outputName?: string;
  targetMb: number;
  videoKbps: number;
  audioKbps: number;
  width: number;
  height: number;
  fps: number;
  codec: FfmpegCodec;
  shell: FfmpegShell;
  trimStartSec?: number;
  trimEndSec?: number;
  fullDurationSec?: number;
};

export function buildFfmpegCommand(options: FfmpegCommandOptions): string {
  const ext = options.codec === 'vp9' ? 'webm' : 'mp4';
  const inputName = sanitizeShellFileName(options.inputName, 'input.mp4');
  const outputName = sanitizeShellFileName(
    options.outputName || buildOutputFileName(inputName, options.targetMb, ext),
    `output.${ext}`,
  );
  const vKbps = Math.max(MIN_USABLE_VIDEO_KBPS, Math.round(options.videoKbps));
  const maxrateKbps = Math.round(vKbps * 1.1);
  const bufsizeKbps = vKbps * 2;
  const aKbps = Math.max(0, Math.round(options.audioKbps));
  const evenW = Math.max(2, Math.round(options.width / 2) * 2);
  const evenH = Math.max(2, Math.round(options.height / 2) * 2);
  const fps = Math.max(1, Math.round(options.fps));

  const trimArgs: string[] = [];
  const start = options.trimStartSec ?? 0;
  const end = options.trimEndSec;
  const full = options.fullDurationSec;
  const hasStartTrim = Number.isFinite(start) && start > 0.05;
  const hasEndTrim =
    end !== undefined &&
    Number.isFinite(end) &&
    (full === undefined || end < full - 0.05);

  if (hasStartTrim) {
    trimArgs.push(`-ss ${start.toFixed(2)}`);
  }
  if (hasEndTrim && end !== undefined) {
    const segLen = Math.max(0.1, end - (hasStartTrim ? start : 0));
    trimArgs.push(`-t ${segLen.toFixed(2)}`);
  }

  const trimSegment = trimArgs.length > 0 ? ` ${trimArgs.join(' ')}` : '';
  const vf = `-vf "scale=${evenW}:${evenH}:flags=lanczos:force_original_aspect_ratio=decrease,pad=ceil(iw/2)*2:ceil(ih/2)*2,fps=${fps}"`;
  const nullTarget = options.shell === 'powershell' ? 'NUL' : '/dev/null';
  const audioCodec = options.codec === 'vp9' ? 'libopus' : 'aac';
  const audioArgs = aKbps > 0 ? `-c:a ${audioCodec} -b:a ${aKbps}k` : '-an';

  const pass1 =
    options.codec === 'vp9'
      ? `ffmpeg -y${trimSegment} -i "${inputName}" ${vf} -c:v libvpx-vp9 -b:v ${vKbps}k -pass 1 -row-mt 1 -an -f null ${nullTarget}`
      : `ffmpeg -y${trimSegment} -i "${inputName}" ${vf} -c:v libx264 -b:v ${vKbps}k -maxrate ${maxrateKbps}k -bufsize ${bufsizeKbps}k -pass 1 -pix_fmt yuv420p -an -f null ${nullTarget}`;

  const pass2 =
    options.codec === 'vp9'
      ? `ffmpeg -y${trimSegment} -i "${inputName}" ${vf} -c:v libvpx-vp9 -b:v ${vKbps}k -pass 2 -row-mt 1 -auto-alt-ref 1 -lag-in-frames 25 ${audioArgs} "${outputName}"`
      : `ffmpeg -y${trimSegment} -i "${inputName}" ${vf} -c:v libx264 -b:v ${vKbps}k -maxrate ${maxrateKbps}k -bufsize ${bufsizeKbps}k -pass 2 -pix_fmt yuv420p ${audioArgs} -movflags +faststart "${outputName}"`;

  if (options.shell === 'powershell') {
    return `${pass1}; if ($LASTEXITCODE -eq 0) { ${pass2} }`;
  }
  return `${pass1} && \\\n${pass2}`;
}
