export const DEMO_DURATION_SEC = 8;
export const DEMO_FPS = 30;
export const DEMO_WIDTH = 640;
export const DEMO_HEIGHT = 360;
export const DEMO_BITRATE_BPS = 2_400_000;
export const DEMO_SIZE_BYTES = 2_400_000;

export const MIN_SEGMENT_SEC = 0.05;
export const MAX_DURATION_SEC = 86_400;
export const MAX_SEGMENTS = 100;
export const MIN_FPS = 1;
export const MAX_FPS = 240;
export const DEFAULT_FPS = 30;
export const MAX_VIDEO_FILE_BYTES = 2_000_000_000;

export const FPS_PRESETS: readonly number[] = [23.976, 24, 25, 29.97, 30, 50, 60];

export type TrimMode = 'keep' | 'remove';

export type TimeRange = {
  id: string;
  startSec: number;
  endSec: number;
  label?: string;
};

export type SegmentSpan = {
  startSec: number;
  endSec: number;
  durationSec: number;
  label?: string;
};

export type OutputTimelineItem = {
  index: number;
  startSec: number;
  endSec: number;
  sourceStartSec: number;
  sourceEndSec: number;
  durationSec: number;
  label?: string;
};

export type CutPlanErrorCode =
  | 'invalid_duration'
  | 'invalid_fps'
  | 'invalid_range'
  | 'segment_too_short'
  | 'nothing_kept'
  | 'too_many_segments'
  | 'overlapping_ranges';

export type CutPlanValidation =
  | { ok: true }
  | { ok: false; error: CutPlanErrorCode; segmentId?: string };

export type CutPlanSummary = {
  durationSec: number;
  keepSegments: SegmentSpan[];
  removeSegments: SegmentSpan[];
  keptDurationSec: number;
  removedDurationSec: number;
  savedFraction: number;
  keptFraction: number;
  estimatedBytes: number;
  estimatedBitrateBps: number;
  outputTimeline: OutputTimelineItem[];
};

export type FfmpegMode = 'copy' | 'reencode';

export type FfmpegOptions = {
  inputFile: string;
  outputFile: string;
  mode: FfmpegMode;
  crf?: number;
  preset?: string;
  includeAudio?: boolean;
};

export type TimecodeStyle = 'hms' | 'ms' | 'compact' | 'youtube' | 'smpte';

const EPS = 1e-6;

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (max < min) return min;
  return Math.min(max, Math.max(min, value));
}

export function roundMs(seconds: number): number {
  return Math.round(seconds * 1000) / 1000;
}

export function roundFrame(seconds: number): number {
  return Math.round(seconds * 1_000_000) / 1_000_000;
}

function pad2(n: number): string {
  return String(Math.floor(Math.abs(n))).padStart(2, '0');
}

function pad3(n: number): string {
  return String(Math.floor(Math.abs(n))).padStart(3, '0');
}

export function formatTimecode(
  seconds: number,
  style: TimecodeStyle = 'hms',
  fps: number = DEFAULT_FPS,
): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;

  if (style === 'smpte') {
    const safeFps =
      Number.isFinite(fps) && fps >= MIN_FPS && fps <= MAX_FPS ? fps : DEFAULT_FPS;
    const nominalFps = Math.max(1, Math.round(safeFps));
    const totalFrames = Math.round(safe * safeFps);
    const ff = totalFrames % nominalFps;
    const totalWholeSec = Math.floor(totalFrames / nominalFps);
    const ss = totalWholeSec % 60;
    const totalMin = Math.floor(totalWholeSec / 60);
    const mm = totalMin % 60;
    const hh = Math.floor(totalMin / 60);
    return `${pad2(hh)}:${pad2(mm)}:${pad2(ss)}:${pad2(ff)}`;
  }

  if (style === 'youtube') {
    const totalWholeSec = Math.floor(safe + 1e-4);
    const ss = totalWholeSec % 60;
    const totalMin = Math.floor(totalWholeSec / 60);
    const mm = totalMin % 60;
    const hh = Math.floor(totalMin / 60);
    if (hh > 0) return `${hh}:${pad2(mm)}:${pad2(ss)}`;
    return `${pad2(mm)}:${pad2(ss)}`;
  }

  const totalMs = Math.round(safe * 1000);
  const ms = totalMs % 1000;
  const totalSec = Math.floor(totalMs / 1000);
  const ss = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const mm = totalMin % 60;
  const hh = Math.floor(totalMin / 60);

  if (style === 'ms') {
    if (hh > 0) return `${pad2(hh)}:${pad2(mm)}:${pad2(ss)}.${pad3(ms)}`;
    return `${pad2(mm)}:${pad2(ss)}.${pad3(ms)}`;
  }

  if (style === 'compact') {
    const cs = Math.floor(ms / 10);
    if (hh > 0) return `${hh}:${pad2(mm)}:${pad2(ss)}.${pad2(cs)}`;
    return `${mm}:${pad2(ss)}.${pad2(cs)}`;
  }

  return `${pad2(hh)}:${pad2(mm)}:${pad2(ss)}.${pad3(ms)}`;
}

export function parseTimecode(input: string): number | null {
  const raw = input.trim();
  if (!raw) return null;
  if (raw.startsWith('-')) return null;

  const normalized = raw.replace(',', '.');
  const parts = normalized.split(':');
  if (parts.length > 3) return null;

  if (parts.length === 1) {
    if (!/^\d+(?:\.\d+)?$/.test(parts[0])) return null;
    const val = Number(parts[0]);
    return Number.isFinite(val) && val >= 0 ? roundMs(val) : null;
  }

  if (parts.length === 2) {
    const [mStr, sStr] = parts;
    if (!/^\d+$/.test(mStr) || !/^\d+(?:\.\d+)?$/.test(sStr)) return null;
    const m = Number(mStr);
    const s = Number(sStr);
    if (!Number.isFinite(m) || !Number.isFinite(s) || s >= 60) return null;
    return roundMs(m * 60 + s);
  }

  const [hStr, mStr, sStr] = parts;
  if (!/^\d+$/.test(hStr) || !/^\d+$/.test(mStr) || !/^\d+(?:\.\d+)?$/.test(sStr)) {
    return null;
  }
  const h = Number(hStr);
  const m = Number(mStr);
  const s = Number(sStr);
  if (!Number.isFinite(h) || !Number.isFinite(m) || !Number.isFinite(s) || m >= 60 || s >= 60) {
    return null;
  }
  return roundMs(h * 3600 + m * 60 + s);
}

export function stepByFrames(
  currentSec: number,
  deltaFrames: number,
  fps: number,
  durationSec: number = MAX_DURATION_SEC,
): number {
  const safeFps =
    Number.isFinite(fps) && fps >= MIN_FPS && fps <= MAX_FPS ? fps : DEFAULT_FPS;
  const safeCur = Number.isFinite(currentSec) ? currentSec : 0;
  const safeDur =
    Number.isFinite(durationSec) && durationSec > 0 ? durationSec : MAX_DURATION_SEC;
  const baseFrame = Math.round(safeCur * safeFps);
  const nextFrame = Math.max(0, baseFrame + Math.round(deltaFrames));
  return clamp(roundFrame(nextFrame / safeFps), 0, safeDur);
}

export function createDefaultRanges(durationSec: number, mode: TrimMode): TimeRange[] {
  const safeDur = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : DEMO_DURATION_SEC;
  if (Math.abs(safeDur - DEMO_DURATION_SEC) < 0.01) {
    if (mode === 'remove') {
      return [
        { id: 'cut-1', startSec: 1, endSec: 2, label: '' },
        { id: 'cut-2', startSec: 5, endSec: 6.5, label: '' },
      ];
    }
    return [{ id: 'keep-1', startSec: 1, endSec: 6, label: '' }];
  }

  if (mode === 'remove') {
    const start = roundMs(safeDur * 0.15);
    const end = roundMs(Math.min(safeDur, Math.max(start + MIN_SEGMENT_SEC, safeDur * 0.3)));
    if (end - start >= MIN_SEGMENT_SEC && safeDur - (end - start) >= MIN_SEGMENT_SEC) {
      return [{ id: 'cut-1', startSec: start, endSec: end, label: '' }];
    }
    return [];
  }

  const start = roundMs(safeDur * 0.15);
  const end = roundMs(Math.min(safeDur, Math.max(start + MIN_SEGMENT_SEC, safeDur * 0.85)));
  return [{ id: 'keep-1', startSec: start, endSec: end, label: '' }];
}

export function mergeOverlappingRanges(
  ranges: readonly { startSec: number; endSec: number; label?: string }[],
  durationSec: number,
): SegmentSpan[] {
  const safeDur = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  if (safeDur <= 0 || ranges.length === 0) return [];

  const normalized = ranges
    .filter((r) => Number.isFinite(r.startSec) && Number.isFinite(r.endSec))
    .map((r) => ({
      startSec: clamp(r.startSec, 0, safeDur),
      endSec: clamp(r.endSec, 0, safeDur),
      label: r.label?.trim() || undefined,
    }))
    .filter((r) => r.endSec - r.startSec > EPS)
    .sort((a, b) => a.startSec - b.startSec || a.endSec - b.endSec);

  if (normalized.length === 0) return [];

  const merged: SegmentSpan[] = [];
  for (const seg of normalized) {
    const prev = merged[merged.length - 1];
    if (prev && seg.startSec <= prev.endSec + EPS) {
      prev.endSec = Math.max(prev.endSec, seg.endSec);
      prev.durationSec = roundMs(prev.endSec - prev.startSec);
      if (!prev.label && seg.label) prev.label = seg.label;
    } else {
      merged.push({
        startSec: roundMs(seg.startSec),
        endSec: roundMs(seg.endSec),
        durationSec: roundMs(seg.endSec - seg.startSec),
        ...(seg.label ? { label: seg.label } : {}),
      });
    }
  }
  return merged;
}

export function hasOverlappingRanges(
  ranges: readonly { startSec: number; endSec: number }[],
): boolean {
  if (ranges.length < 2) return false;
  const sorted = ranges
    .filter((r) => Number.isFinite(r.startSec) && Number.isFinite(r.endSec) && r.endSec > r.startSec)
    .slice()
    .sort((a, b) => a.startSec - b.startSec || a.endSec - b.endSec);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].startSec < sorted[i - 1].endSec - EPS) {
      return true;
    }
  }
  return false;
}

export function computeKeepSegments(
  mode: TrimMode,
  ranges: readonly { startSec: number; endSec: number; label?: string }[],
  durationSec: number,
): SegmentSpan[] {
  const safeDur = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  if (safeDur <= 0) return [];

  const merged = mergeOverlappingRanges(ranges, safeDur);

  if (mode === 'keep') {
    if (merged.length === 0) {
      return [
        {
          startSec: 0,
          endSec: roundMs(safeDur),
          durationSec: roundMs(safeDur),
        },
      ];
    }
    return merged;
  }

  // Remove mode: invert merged cut ranges into kept gaps
  if (merged.length === 0) {
    return [
      {
        startSec: 0,
        endSec: roundMs(safeDur),
        durationSec: roundMs(safeDur),
      },
    ];
  }

  const kept: SegmentSpan[] = [];
  let cursor = 0;
  for (const cut of merged) {
    if (cut.startSec - cursor > EPS) {
      kept.push({
        startSec: roundMs(cursor),
        endSec: roundMs(cut.startSec),
        durationSec: roundMs(cut.startSec - cursor),
      });
    }
    cursor = Math.max(cursor, cut.endSec);
  }
  if (safeDur - cursor > EPS) {
    kept.push({
      startSec: roundMs(cursor),
      endSec: roundMs(safeDur),
      durationSec: roundMs(safeDur - cursor),
    });
  }
  return kept;
}

export function validateCutPlan(
  mode: TrimMode,
  ranges: readonly TimeRange[],
  durationSec: number,
  fps: number = DEFAULT_FPS,
): CutPlanValidation {
  if (!Number.isFinite(durationSec) || durationSec <= 0 || durationSec > MAX_DURATION_SEC) {
    return { ok: false, error: 'invalid_duration' };
  }
  if (!Number.isFinite(fps) || fps < MIN_FPS || fps > MAX_FPS) {
    return { ok: false, error: 'invalid_fps' };
  }
  if (ranges.length > MAX_SEGMENTS) {
    return { ok: false, error: 'too_many_segments' };
  }

  for (const r of ranges) {
    if (!Number.isFinite(r.startSec) || !Number.isFinite(r.endSec)) {
      return { ok: false, error: 'invalid_range', segmentId: r.id };
    }
    if (r.startSec < -EPS || r.endSec > durationSec + EPS || r.startSec >= r.endSec) {
      return { ok: false, error: 'invalid_range', segmentId: r.id };
    }
    if (r.endSec - r.startSec < MIN_SEGMENT_SEC - EPS) {
      return { ok: false, error: 'segment_too_short', segmentId: r.id };
    }
  }

  if (hasOverlappingRanges(ranges)) {
    return { ok: false, error: 'overlapping_ranges' };
  }

  const kept = computeKeepSegments(mode, ranges, durationSec);
  const keptDurations: number[] = kept.map((s) => s.durationSec);
  const totalKept = keptDurations.reduce((sum, d) => sum + d, 0);
  if (kept.length === 0 || totalKept < MIN_SEGMENT_SEC - EPS) {
    return { ok: false, error: 'nothing_kept' };
  }

  return { ok: true };
}

export function estimateBitrateBps(sourceBytes: number, sourceDurationSec: number): number {
  if (
    !Number.isFinite(sourceBytes) ||
    !Number.isFinite(sourceDurationSec) ||
    sourceBytes <= 0 ||
    sourceDurationSec <= 0
  ) {
    return 0;
  }
  return Math.round((sourceBytes * 8) / sourceDurationSec);
}

export function estimateOutputBytes(
  sourceBytes: number,
  sourceDurationSec: number,
  keptDurationSec: number,
): number {
  if (
    !Number.isFinite(sourceBytes) ||
    !Number.isFinite(sourceDurationSec) ||
    !Number.isFinite(keptDurationSec) ||
    sourceBytes <= 0 ||
    sourceDurationSec <= 0 ||
    keptDurationSec <= 0
  ) {
    return 0;
  }
  const frac = clamp(keptDurationSec / sourceDurationSec, 0, 1);
  return Math.round(sourceBytes * frac);
}

export function computeCutPlan(
  mode: TrimMode,
  ranges: readonly TimeRange[],
  durationSec: number,
  sourceBytes: number = 0,
): CutPlanSummary {
  const safeDur = Number.isFinite(durationSec) && durationSec > 0 ? roundMs(durationSec) : 0;
  if (safeDur <= 0) {
    return {
      durationSec: 0,
      keepSegments: [],
      removeSegments: [],
      keptDurationSec: 0,
      removedDurationSec: 0,
      savedFraction: 0,
      keptFraction: 0,
      estimatedBytes: 0,
      estimatedBitrateBps: 0,
      outputTimeline: [],
    };
  }

  const keepSegments = computeKeepSegments(mode, ranges, safeDur);
  const removeSegments =
    mode === 'remove'
      ? mergeOverlappingRanges(ranges, safeDur)
      : computeKeepSegments('remove', keepSegments, safeDur);

  const keptDurations: number[] = keepSegments.map((s) => s.durationSec);
  const keptDurationSec = roundMs(clamp(keptDurations.reduce((sum, d) => sum + d, 0), 0, safeDur));
  const removedDurationSec = roundMs(Math.max(0, safeDur - keptDurationSec));
  const keptFraction = clamp(keptDurationSec / safeDur, 0, 1);
  const savedFraction = clamp(1 - keptFraction, 0, 1);
  const estimatedBitrateBps = estimateBitrateBps(sourceBytes, safeDur);
  const estimatedBytes = estimateOutputBytes(sourceBytes, safeDur, keptDurationSec);

  let outCursor = 0;
  const outputTimeline: OutputTimelineItem[] = keepSegments.map((seg, i) => {
    const startSec = roundMs(outCursor);
    const endSec = roundMs(outCursor + seg.durationSec);
    outCursor = endSec;
    return {
      index: i + 1,
      startSec,
      endSec,
      sourceStartSec: seg.startSec,
      sourceEndSec: seg.endSec,
      durationSec: seg.durationSec,
      ...(seg.label ? { label: seg.label } : {}),
    };
  });

  return {
    durationSec: safeDur,
    keepSegments,
    removeSegments,
    keptDurationSec,
    removedDurationSec,
    savedFraction,
    keptFraction,
    estimatedBytes,
    estimatedBitrateBps,
    outputTimeline,
  };
}

export function findNextPlayableTime(
  timeSec: number,
  keepSegments: readonly SegmentSpan[],
): { timeSec: number; done: boolean } {
  if (keepSegments.length === 0) {
    return { timeSec: 0, done: true };
  }
  const safeTime = Number.isFinite(timeSec) && timeSec > 0 ? timeSec : 0;

  for (const seg of keepSegments) {
    if (safeTime < seg.startSec - EPS) {
      return { timeSec: seg.startSec, done: false };
    }
    if (safeTime >= seg.startSec - EPS && safeTime < seg.endSec - 0.01) {
      return { timeSec: safeTime, done: false };
    }
  }

  const last = keepSegments[keepSegments.length - 1];
  return { timeSec: last.endSec, done: true };
}

export function quoteShellArg(arg: string): string {
  if (/^[a-zA-Z0-9._/:=-]+$/.test(arg)) return arg;
  return `'${arg.replace(/'/g, `'\\''`)}'`;
}

function formatFfmpegNum(sec: number): string {
  return roundMs(Math.max(0, sec)).toFixed(3);
}

export function buildFfmpegFilterComplex(
  keepSegments: readonly SegmentSpan[],
  includeAudio: boolean = true,
): string {
  if (keepSegments.length === 0) return '';
  const parts: string[] = [];
  const concatInputs: string[] = [];

  for (let i = 0; i < keepSegments.length; i++) {
    const seg = keepSegments[i];
    const s = formatFfmpegNum(seg.startSec);
    const e = formatFfmpegNum(seg.endSec);
    parts.push(`[0:v]trim=start=${s}:end=${e},setpts=PTS-STARTPTS[v${i}]`);
    if (includeAudio) {
      parts.push(`[0:a]atrim=start=${s}:end=${e},asetpts=PTS-STARTPTS[a${i}]`);
      concatInputs.push(`[v${i}][a${i}]`);
    } else {
      concatInputs.push(`[v${i}]`);
    }
  }

  const n = keepSegments.length;
  if (includeAudio) {
    parts.push(`${concatInputs.join('')}concat=n=${n}:v=1:a=1[outv][outa]`);
  } else {
    parts.push(`${concatInputs.join('')}concat=n=${n}:v=1:a=0[outv]`);
  }
  return parts.join(';');
}

export function buildFfmpegCommand(
  keepSegments: readonly SegmentSpan[],
  options: FfmpegOptions,
): string {
  if (keepSegments.length === 0) return '';
  const inputFile = options.inputFile.trim() || 'input.mp4';
  const outputFile = options.outputFile.trim() || 'output.mp4';
  const includeAudio = options.includeAudio ?? true;
  const crf = Math.round(clamp(options.crf ?? 18, 0, 51));
  const preset = options.preset?.trim() || 'medium';

  const qIn = quoteShellArg(inputFile);
  const qOut = quoteShellArg(outputFile);

  if (keepSegments.length === 1) {
    const seg = keepSegments[0];
    const ss = formatTimecode(seg.startSec, 'hms');
    const to = formatTimecode(seg.endSec, 'hms');
    if (options.mode === 'copy') {
      const audioFlag = includeAudio ? '' : ' -an';
      return `ffmpeg -hide_banner -ss ${ss} -to ${to} -i ${qIn} -c copy${audioFlag} ${qOut}`;
    }
    const audioFlags = includeAudio ? '-c:a aac -b:a 192k' : '-an';
    return `ffmpeg -hide_banner -ss ${ss} -to ${to} -i ${qIn} -c:v libx264 -preset ${preset} -crf ${crf} ${audioFlags} -movflags +faststart ${qOut}`;
  }

  if (options.mode === 'copy') {
    const lines: string[] = [];
    const extMatch = outputFile.match(/\.[a-zA-Z0-9]+$/);
    const ext = extMatch ? extMatch[0] : '.mp4';
    const baseName = outputFile.replace(/\.[a-zA-Z0-9]+$/, '') || 'clip';
    const audioFlag = includeAudio ? '' : ' -an';
    const concatEntries: string[] = [];

    for (let i = 0; i < keepSegments.length; i++) {
      const seg = keepSegments[i];
      const partName = `${baseName}_part${String(i + 1).padStart(2, '0')}${ext}`;
      const ss = formatTimecode(seg.startSec, 'hms');
      const to = formatTimecode(seg.endSec, 'hms');
      lines.push(`ffmpeg -hide_banner -ss ${ss} -to ${to} -i ${qIn} -c copy${audioFlag} ${quoteShellArg(partName)}`);
      concatEntries.push(`file '${partName.replace(/'/g, `'\\''`)}'`);
    }

    lines.push(`printf "%s\\n" ${concatEntries.map((e) => quoteShellArg(e)).join(' ')} > cuts.txt`);
    lines.push(`ffmpeg -hide_banner -f concat -safe 0 -i cuts.txt -c copy ${qOut}`);
    return lines.join('\n');
  }

  const filter = buildFfmpegFilterComplex(keepSegments, includeAudio);
  const mapFlags = includeAudio ? '-map "[outv]" -map "[outa]"' : '-map "[outv]" -an';
  const audioFlags = includeAudio ? ' -c:a aac -b:a 192k' : '';
  return `ffmpeg -hide_banner -i ${qIn} -filter_complex "${filter}" ${mapFlags} -c:v libx264 -preset ${preset} -crf ${crf}${audioFlags} -movflags +faststart ${qOut}`;
}

export function buildYoutubeChapters(
  keepSegments: readonly SegmentSpan[],
  defaultPrefix: string = 'Clip',
): string {
  if (keepSegments.length === 0) return '';
  let cursor = 0;
  const lines: string[] = [];
  for (let i = 0; i < keepSegments.length; i++) {
    const seg = keepSegments[i];
    const ts = formatTimecode(cursor, 'youtube');
    const title = seg.label?.trim() || `${defaultPrefix} ${i + 1}`;
    lines.push(`${ts} ${title}`);
    cursor += seg.durationSec;
  }
  return lines.join('\n');
}

export function buildCmx3600Edl(
  keepSegments: readonly SegmentSpan[],
  title: string = 'CUT LIST',
  fps: number = DEFAULT_FPS,
): string {
  const safeTitle = (title.trim() || 'CUT LIST').replace(/[\r\n]+/g, ' ').toUpperCase();
  const lines: string[] = [`TITLE: ${safeTitle}`, 'FCM: NON-DROP FRAME', ''];
  let recCursor = 0;
  for (let i = 0; i < keepSegments.length; i++) {
    const seg = keepSegments[i];
    const eventNo = String(i + 1).padStart(3, '0');
    const srcIn = formatTimecode(seg.startSec, 'smpte', fps);
    const srcOut = formatTimecode(seg.endSec, 'smpte', fps);
    const recIn = formatTimecode(recCursor, 'smpte', fps);
    const recEnd = recCursor + seg.durationSec;
    const recOut = formatTimecode(recEnd, 'smpte', fps);
    lines.push(`${eventNo}  AX       V     C        ${srcIn} ${srcOut} ${recIn} ${recOut}`);
    if (seg.label?.trim()) {
      lines.push(`* FROM CLIP NAME: ${seg.label.trim()}`);
    }
    recCursor = recEnd;
  }
  return lines.join('\n');
}

export function buildCutListJson(
  mode: TrimMode,
  sourceName: string,
  plan: CutPlanSummary,
  fps: number,
): string {
  return JSON.stringify(
    {
      version: 1,
      mode,
      sourceName,
      fps,
      sourceDurationSec: plan.durationSec,
      keptDurationSec: plan.keptDurationSec,
      removedDurationSec: plan.removedDurationSec,
      savedFraction: Number(plan.savedFraction.toFixed(4)),
      estimatedOutputBytes: plan.estimatedBytes,
      keepSegments: plan.keepSegments,
      removeSegments: plan.removeSegments,
      outputTimeline: plan.outputTimeline,
    },
    null,
    2,
  );
}

export function computeRulerTicks(durationSec: number): number[] {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return [0];
  let step = 1;
  if (durationSec <= 2) step = 0.25;
  else if (durationSec <= 5) step = 0.5;
  else if (durationSec <= 12) step = 1;
  else if (durationSec <= 30) step = 2.5;
  else if (durationSec <= 60) step = 5;
  else if (durationSec <= 180) step = 15;
  else if (durationSec <= 600) step = 30;
  else if (durationSec <= 1800) step = 120;
  else step = 300;

  const ticks: number[] = [];
  let t = 0;
  while (t <= durationSec + EPS && ticks.length < 18) {
    ticks.push(roundMs(t));
    t += step;
  }
  return ticks;
}

export function findInsertGap(
  existing: readonly TimeRange[],
  durationSec: number,
  preferTimeSec: number,
): { startSec: number; endSec: number } | null {
  const safeDur = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  if (safeDur < MIN_SEGMENT_SEC) return null;

  const gaps = computeKeepSegments('remove', existing, safeDur).filter(
    (g) => g.durationSec >= MIN_SEGMENT_SEC,
  );
  if (gaps.length === 0) return null;

  const targetGap =
    gaps.find((g) => preferTimeSec >= g.startSec && preferTimeSec < g.endSec - MIN_SEGMENT_SEC) ??
    gaps.reduce((best, g) => (g.durationSec > best.durationSec ? g : best), gaps[0]);

  const defaultLen = Math.min(1.0, targetGap.durationSec * 0.5);
  const segLen = Math.max(MIN_SEGMENT_SEC, defaultLen);
  const startSec =
    preferTimeSec >= targetGap.startSec && preferTimeSec + segLen <= targetGap.endSec
      ? roundMs(preferTimeSec)
      : roundMs(targetGap.startSec);
  const endSec = roundMs(Math.min(targetGap.endSec, startSec + segLen));
  if (endSec - startSec < MIN_SEGMENT_SEC - EPS) return null;
  return { startSec, endSec };
}

export function slugifyFileName(name: string): string {
  const base = name.replace(/\.[^.]+$/, '');
  const cleaned = base
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'trimmed-video';
}
