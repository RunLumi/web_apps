import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  IconAlertTriangle,
  IconBraces,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconFileText,
  IconInfoCircle,
  IconListDetails,
  IconMovie,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerStop,
  IconPlus,
  IconRefresh,
  IconScissors,
  IconSparkles,
  IconTerminal2,
  IconTrash,
  IconUpload,
  IconVolume,
  IconVolumeOff,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEMO_DURATION_SEC,
  DEMO_FPS,
  DEMO_HEIGHT,
  DEMO_SIZE_BYTES,
  DEMO_WIDTH,
  FPS_PRESETS,
  MAX_VIDEO_FILE_BYTES,
  MIN_SEGMENT_SEC,
  buildCmx3600Edl,
  buildCutListJson,
  buildFfmpegCommand,
  buildYoutubeChapters,
  clamp,
  computeCutPlan,
  computeRulerTicks,
  createDefaultRanges,
  findInsertGap,
  findNextPlayableTime,
  formatTimecode,
  hasOverlappingRanges,
  mergeOverlappingRanges,
  parseTimecode,
  roundMs,
  slugifyFileName,
  stepByFrames,
  validateCutPlan,
  type CutPlanErrorCode,
  type FfmpegMode,
  type TimeRange,
  type TrimMode,
} from './videoTrim';

type AudioWindow = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

type VideoSourceKind = 'demo-canvas' | 'demo-webm' | 'file';

type VideoSourceInfo = {
  kind: VideoSourceKind;
  name: string;
  objectUrl: string | null;
  durationSec: number;
  sizeBytes: number;
  width: number;
  height: number;
};

type ExportTab = 'ffmpeg' | 'chapters' | 'edl' | 'json';

type CodecOption = {
  mimeType: string;
  label: string;
  ext: string;
};

type MediaStreamVideoElement = HTMLVideoElement & {
  captureStream?: () => MediaStream;
  mozCaptureStream?: () => MediaStream;
};

type ExportBlobResult = {
  url: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
};

const CANDIDATE_CODECS: readonly CodecOption[] = [
  { mimeType: 'video/webm;codecs=vp9,opus', label: 'WebM (VP9 + Opus)', ext: 'webm' },
  { mimeType: 'video/webm;codecs=vp8,opus', label: 'WebM (VP8 + Opus)', ext: 'webm' },
  { mimeType: 'video/webm', label: 'WebM (default)', ext: 'webm' },
  { mimeType: 'video/mp4', label: 'MP4 (native)', ext: 'mp4' },
];

function detectSupportedCodecs(): CodecOption[] {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return [];
  if (typeof MediaRecorder.isTypeSupported !== 'function') {
    return [{ mimeType: '', label: 'WebM (default)', ext: 'webm' }];
  }
  const found = CANDIDATE_CODECS.filter((c) => MediaRecorder.isTypeSupported(c.mimeType));
  if (found.length === 0) {
    return [{ mimeType: '', label: 'WebM (default)', ext: 'webm' }];
  }
  return found;
}

function getValidationErrorText(code: CutPlanErrorCode, ui: Record<string, string>): string {
  if (code === 'invalid_duration') return ui.errInvalidDuration;
  if (code === 'invalid_fps') return ui.errInvalidFps;
  if (code === 'invalid_range') return ui.errInvalidRange;
  if (code === 'segment_too_short') return ui.errSegmentTooShort;
  if (code === 'nothing_kept') return ui.errNothingKept;
  if (code === 'too_many_segments') return ui.errTooManySegments;
  if (code === 'overlapping_ranges') return ui.errOverlappingRanges;
  return ui.errInvalidRange;
}

function fmtFixed(lang: AppProps['lang'], val: number, digits = 2): string {
  return formatNumber(lang, val, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function drawDemoFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  durationSec: number,
  fps: number,
  isCut: boolean,
  chapterLabels: readonly string[],
  keepBadge: string,
  cutBadge: string,
): void {
  const safeDur = Math.max(0.001, durationSec);
  const t = clamp(timeSec, 0, safeDur);
  const frac = t / safeDur;

  // Chapter selection synced to the 8-second demo cut plan
  let chIdx = 0;
  let accent = '#0ea5e9';
  let bgA = '#0f172a';
  let bgB = '#0c4a6e';
  if (t >= 1 && t < 2) {
    chIdx = 1;
    accent = '#f43f5e';
    bgA = '#1f0d16';
    bgB = '#4c0519';
  } else if (t >= 2 && t < 5) {
    chIdx = 2;
    accent = '#10b981';
    bgA = '#06201a';
    bgB = '#064e3b';
  } else if (t >= 5 && t < 6.5) {
    chIdx = 3;
    accent = '#f43f5e';
    bgA = '#1f0d16';
    bgB = '#4c0519';
  } else if (t >= 6.5) {
    chIdx = 4;
    accent = '#8b5cf6';
    bgA = '#140f2d';
    bgB = '#3b0764';
  }

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, bgA);
  grad.addColorStop(1, bgB);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle geometric grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  const grid = 40;
  for (let x = grid; x < w; x += grid) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = grid; y < h; y += grid) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Animated progress arc / pulse ring
  const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 2);
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.25 + pulse * 0.2;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2 - 6, 92 + pulse * 10, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Top-left chapter label
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(24, 22, 220, 34);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 15px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(chapterLabels[chIdx] ?? '', 38, 39);

  // Top-right KEEP / CUT badge
  ctx.fillStyle = isCut ? '#dc2626' : '#16a34a';
  ctx.fillRect(w - 114, 22, 90, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 14px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isCut ? cutBadge : keepBadge, w - 69, 39);

  // Big central tabular timecode
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 54px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(formatTimecode(t, 'ms'), w / 2, h / 2 - 8);

  // Frame counter subtitle
  const frameNum = Math.round(t * fps);
  const totalFrames = Math.round(safeDur * fps);
  ctx.fillStyle = 'rgba(248,250,252,0.78)';
  ctx.font = '600 16px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`F ${String(frameNum).padStart(3, '0')} / ${String(totalFrames).padStart(3, '0')} · ${fps} fps`, w / 2, h / 2 + 40);

  // Bottom progress bar
  const barX = 28;
  const barY = h - 38;
  const barW = w - 56;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(barX, barY, barW, 12);
  ctx.fillStyle = accent;
  ctx.fillRect(barX, barY, barW * frac, 12);

  // Moving dot marker
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(barX + barW * frac, barY + 6, 8, 0, Math.PI * 2);
  ctx.fill();
}

export default function App({ lang, ui, common }: AppProps) {
  const textDir = getLocale(lang).dir;
  const [source, setSource] = useState<VideoSourceInfo>({
    kind: 'demo-canvas',
    name: ui.demoClipName,
    objectUrl: null,
    durationSec: DEMO_DURATION_SEC,
    sizeBytes: DEMO_SIZE_BYTES,
    width: DEMO_WIDTH,
    height: DEMO_HEIGHT,
  });
  const [fps, setFps] = useState<number>(DEMO_FPS);
  const [mode, setMode] = useState<TrimMode>('remove');
  const [ranges, setRanges] = useState<TimeRange[]>(() =>
    createDefaultRanges(DEMO_DURATION_SEC, 'remove'),
  );
  const [activeRangeId, setActiveRangeId] = useState<string>('cut-1');
  const [draftTimes, setDraftTimes] = useState<Record<string, { start: string; end: string }>>({});
  const [timecodeErr, setTimecodeErr] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

  // Playback state
  const [playheadSec, setPlayheadSec] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [skipCuts, setSkipCuts] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isScrubbing, setIsScrubbing] = useState<boolean>(false);

  // Export & CLI state
  const [exportTab, setExportTab] = useState<ExportTab>('ffmpeg');
  const [ffmpegMode, setFfmpegMode] = useState<FfmpegMode>('copy');
  const [includeAudio, setIncludeAudio] = useState<boolean>(true);
  const [crf, setCrf] = useState<number>(18);
  const [supportedCodecs, setSupportedCodecs] = useState<CodecOption[]>([]);
  const [selectedMime, setSelectedMime] = useState<string>('');
  const [isGeneratingDemo, setIsGeneratingDemo] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [exportStatusText, setExportStatusText] = useState<string>('');
  const [exportedVideo, setExportedVideo] = useState<ExportBlobResult | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timelineSvgRef = useRef<SVGSVGElement | null>(null);
  const nextIdRef = useRef<number>(3);
  const rafRef = useRef<number | null>(null);
  const lastFrameMsRef = useRef<number>(0);
  const playheadRef = useRef<number>(0);
  const exportCancelRef = useRef<{ cancelled: boolean; recorder: MediaRecorder | null }>({
    cancelled: false,
    recorder: null,
  });

  useEffect(() => {
    playheadRef.current = playheadSec;
  }, [playheadSec]);

  useEffect(() => {
    const list = detectSupportedCodecs();
    setSupportedCodecs(list);
    if (list.length > 0) setSelectedMime(list[0].mimeType);
  }, []);

  // Revoke object URLs on unmount / replace
  const prevSourceUrlRef = useRef<string | null>(null);
  useEffect(() => {
    if (prevSourceUrlRef.current && prevSourceUrlRef.current !== source.objectUrl) {
      URL.revokeObjectURL(prevSourceUrlRef.current);
    }
    prevSourceUrlRef.current = source.objectUrl;
  }, [source.objectUrl]);

  const prevExportUrlRef = useRef<string | null>(null);
  useEffect(() => {
    if (prevExportUrlRef.current && prevExportUrlRef.current !== exportedVideo?.url) {
      URL.revokeObjectURL(prevExportUrlRef.current);
    }
    prevExportUrlRef.current = exportedVideo?.url ?? null;
  }, [exportedVideo]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (exportCancelRef.current.recorder && exportCancelRef.current.recorder.state !== 'inactive') {
        try {
          exportCancelRef.current.recorder.stop();
        } catch {
          // Ignore stop errors on unmount
        }
      }
      if (prevSourceUrlRef.current) URL.revokeObjectURL(prevSourceUrlRef.current);
      if (prevExportUrlRef.current) URL.revokeObjectURL(prevExportUrlRef.current);
    };
  }, []);

  const chapterLabels = useMemo(
    () => [
      ui.demoChapter1,
      ui.demoChapter2,
      ui.demoChapter3,
      ui.demoChapter4,
      ui.demoChapter5,
    ],
    [ui.demoChapter1, ui.demoChapter2, ui.demoChapter3, ui.demoChapter4, ui.demoChapter5],
  );

  const validation = useMemo(
    () => validateCutPlan(mode, ranges, source.durationSec, fps),
    [fps, mode, ranges, source.durationSec],
  );

  const plan = useMemo(
    () => computeCutPlan(mode, ranges, source.durationSec, source.sizeBytes),
    [mode, ranges, source.durationSec, source.sizeBytes],
  );

  const hasOverlaps = useMemo(() => hasOverlappingRanges(ranges), [ranges]);

  const isPlayheadInCut = useMemo(() => {
    return plan.removeSegments.some(
      (seg) => playheadSec >= seg.startSec - 1e-4 && playheadSec < seg.endSec - 1e-4,
    );
  }, [plan.removeSegments, playheadSec]);

  // Draw live demo canvas whenever playhead/segments update in canvas mode
  useEffect(() => {
    if (source.kind !== 'demo-canvas') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawDemoFrame(
      ctx,
      canvas.width,
      canvas.height,
      playheadSec,
      source.durationSec,
      fps,
      isPlayheadInCut,
      chapterLabels,
      ui.badgeKeepFrame,
      ui.badgeCutFrame,
    );
  }, [
    chapterLabels,
    fps,
    isPlayheadInCut,
    playheadSec,
    source.durationSec,
    source.kind,
    ui.badgeCutFrame,
    ui.badgeKeepFrame,
  ]);

  // Playback seek helper
  const seekTo = useCallback(
    (nextSec: number) => {
      const clamped = clamp(roundMs(nextSec), 0, source.durationSec);
      playheadRef.current = clamped;
      setPlayheadSec(clamped);
      const vid = videoRef.current;
      if (vid && source.objectUrl && Number.isFinite(vid.duration)) {
        try {
          vid.currentTime = clamped;
        } catch {
          // Ignore seek errors before metadata is ready
        }
      }
    },
    [source.durationSec, source.objectUrl],
  );

  const stopPlayback = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const vid = videoRef.current;
    if (vid) {
      vid.pause();
    }
    setIsPlaying(false);
  }, []);

  // Playback animation loop (handles both real <video> and instant demo canvas)
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    lastFrameMsRef.current = performance.now();

    const tick = (nowMs: number) => {
      const dt = Math.max(0, (nowMs - lastFrameMsRef.current) / 1000);
      lastFrameMsRef.current = nowMs;

      if (source.objectUrl && videoRef.current) {
        const vid = videoRef.current;
        let t = vid.currentTime;
        if (skipCuts && plan.keepSegments.length > 0) {
          const next = findNextPlayableTime(t, plan.keepSegments);
          if (next.done) {
            vid.pause();
            playheadRef.current = next.timeSec;
            setPlayheadSec(next.timeSec);
            setIsPlaying(false);
            return;
          }
          if (Math.abs(next.timeSec - t) > 0.04) {
            vid.currentTime = next.timeSec;
            t = next.timeSec;
          }
        }
        playheadRef.current = t;
        setPlayheadSec(t);
        if (vid.ended || t >= source.durationSec - 0.005) {
          setIsPlaying(false);
          return;
        }
      } else {
        let nextT = playheadRef.current + dt;
        if (skipCuts && plan.keepSegments.length > 0) {
          const next = findNextPlayableTime(nextT, plan.keepSegments);
          if (next.done) {
            playheadRef.current = next.timeSec;
            setPlayheadSec(next.timeSec);
            setIsPlaying(false);
            return;
          }
          nextT = next.timeSec;
        }
        if (nextT >= source.durationSec) {
          playheadRef.current = source.durationSec;
          setPlayheadSec(source.durationSec);
          setIsPlaying(false);
          return;
        }
        playheadRef.current = nextT;
        setPlayheadSec(nextT);
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying, plan.keepSegments, skipCuts, source.durationSec, source.objectUrl]);

  const togglePlay = useCallback(() => {
    setErrorMsg('');
    if (isPlaying) {
      stopPlayback();
      return;
    }

    let startAt = playheadRef.current;
    if (startAt >= source.durationSec - 0.02) startAt = 0;
    if (skipCuts && plan.keepSegments.length > 0) {
      const next = findNextPlayableTime(startAt, plan.keepSegments);
      startAt = next.done ? plan.keepSegments[0].startSec : next.timeSec;
    }

    playheadRef.current = startAt;
    setPlayheadSec(startAt);

    if (source.objectUrl && videoRef.current) {
      const vid = videoRef.current;
      vid.muted = isMuted;
      try {
        vid.currentTime = startAt;
      } catch {
        // Ignore seek errors
      }
      vid.play().catch(() => {
        setIsPlaying(false);
      });
    }
    setIsPlaying(true);
  }, [isMuted, isPlaying, plan.keepSegments, skipCuts, source.durationSec, source.objectUrl, stopPlayback]);

  const handleStepFrame = useCallback(
    (delta: number) => {
      stopPlayback();
      seekTo(stepByFrames(playheadRef.current, delta, fps, source.durationSec));
    },
    [fps, seekTo, source.durationSec, stopPlayback],
  );

  const ensureActiveRange = useCallback((): string | null => {
    if (ranges.some((r) => r.id === activeRangeId)) return activeRangeId;
    if (ranges.length > 0) {
      setActiveRangeId(ranges[0].id);
      return ranges[0].id;
    }
    return null;
  }, [activeRangeId, ranges]);

  const handleSetIn = useCallback(() => {
    const id = ensureActiveRange();
    if (!id) {
      const end = roundMs(Math.min(source.durationSec, playheadRef.current + 1));
      if (end - playheadRef.current >= MIN_SEGMENT_SEC) {
        const newId = `${mode === 'remove' ? 'cut' : 'keep'}-${nextIdRef.current++}`;
        setRanges([{ id: newId, startSec: roundMs(playheadRef.current), endSec: end, label: '' }]);
        setActiveRangeId(newId);
      }
      return;
    }
    setTimecodeErr('');
    setRanges((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const maxStart = Math.max(0, r.endSec - MIN_SEGMENT_SEC);
        return { ...r, startSec: roundMs(clamp(playheadRef.current, 0, maxStart)) };
      }),
    );
    setDraftTimes((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  }, [ensureActiveRange, mode, source.durationSec]);

  const handleSetOut = useCallback(() => {
    const id = ensureActiveRange();
    if (!id) {
      const start = roundMs(Math.max(0, playheadRef.current - 1));
      if (playheadRef.current - start >= MIN_SEGMENT_SEC) {
        const newId = `${mode === 'remove' ? 'cut' : 'keep'}-${nextIdRef.current++}`;
        setRanges([{ id: newId, startSec: start, endSec: roundMs(playheadRef.current), label: '' }]);
        setActiveRangeId(newId);
      }
      return;
    }
    setTimecodeErr('');
    setRanges((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const minEnd = Math.min(source.durationSec, r.startSec + MIN_SEGMENT_SEC);
        return { ...r, endSec: roundMs(clamp(playheadRef.current, minEnd, source.durationSec)) };
      }),
    );
    setDraftTimes((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  }, [ensureActiveRange, mode, source.durationSec]);

  // Global keyboard shortcuts (disabled when editing inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === '[') {
        e.preventDefault();
        handleSetIn();
      } else if (e.key === ']') {
        e.preventDefault();
        handleSetOut();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepFrame(e.shiftKey ? -10 : -1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepFrame(e.shiftKey ? 10 : 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSetIn, handleSetOut, handleStepFrame, togglePlay]);

  // File loading
  const loadVideoFile = useCallback(
    (file: File) => {
      stopPlayback();
      setErrorMsg('');
      setStatusMsg('');
      setTimecodeErr('');
      setExportedVideo(null);

      if (file.size > MAX_VIDEO_FILE_BYTES) {
        setErrorMsg(ui.fileTooLargeErr);
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      const probe = document.createElement('video');
      probe.preload = 'metadata';
      probe.muted = true;

      const state = { cleaned: false };
      const cleanup = () => {
        if (state.cleaned) return;
        state.cleaned = true;
        probe.onloadedmetadata = null;
        probe.onerror = null;
        probe.removeAttribute('src');
        probe.load();
      };

      probe.onloadedmetadata = () => {
        const dur = Number.isFinite(probe.duration) && probe.duration > 0 ? roundMs(probe.duration) : 0;
        const w = probe.videoWidth || DEMO_WIDTH;
        const h = probe.videoHeight || DEMO_HEIGHT;
        cleanup();
        if (dur <= 0) {
          URL.revokeObjectURL(objectUrl);
          setErrorMsg(ui.videoLoadErr);
          return;
        }
        setSource({
          kind: 'file',
          name: file.name,
          objectUrl,
          durationSec: dur,
          sizeBytes: file.size,
          width: w,
          height: h,
        });
        const nextRanges = createDefaultRanges(dur, mode);
        setRanges(nextRanges);
        setDraftTimes({});
        setActiveRangeId(nextRanges[0]?.id ?? '');
        playheadRef.current = 0;
        setPlayheadSec(0);
        setStatusMsg(
          ui.fileLoadedStatus
            .replace('{name}', file.name)
            .replace('{size}', formatBytes(lang, file.size))
            .replace('{duration}', formatTimecode(dur, 'hms')),
        );
      };

      probe.onerror = () => {
        cleanup();
        URL.revokeObjectURL(objectUrl);
        setErrorMsg(ui.videoLoadErr);
      };

      probe.src = objectUrl;
    },
    [lang, mode, stopPlayback, ui.fileLoadedStatus, ui.fileTooLargeErr, ui.videoLoadErr],
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) loadVideoFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) loadVideoFile(file);
  };

  // Synthesize real playable 8s WebM demo clip with chapter beeps via Canvas + MediaRecorder
  const handleGenerateDemoVideo = useCallback(async () => {
    if (isGeneratingDemo) return;
    stopPlayback();
    setErrorMsg('');
    setStatusMsg('');
    setExportedVideo(null);

    if (typeof MediaRecorder === 'undefined') {
      setErrorMsg(ui.demoCreateErr);
      return;
    }

    const offscreen = document.createElement('canvas');
    offscreen.width = DEMO_WIDTH;
    offscreen.height = DEMO_HEIGHT;
    const ctx = offscreen.getContext('2d');
    if (!ctx || typeof offscreen.captureStream !== 'function') {
      setErrorMsg(ui.demoCreateErr);
      return;
    }

    setIsGeneratingDemo(true);

    const state: {
      audioCtx: AudioContext | null;
      rafId: number | null;
      recorder: MediaRecorder | null;
    } = {
      audioCtx: null,
      rafId: null,
      recorder: null,
    };

    try {
      const videoStream = offscreen.captureStream(DEMO_FPS);
      const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

      const audioWin = window as AudioWindow;
      const AudioCtor = audioWin.AudioContext ?? audioWin.webkitAudioContext;
      if (AudioCtor) {
        try {
          const ac = new AudioCtor();
          state.audioCtx = ac;
          const dest = ac.createMediaStreamDestination();
          const gain = ac.createGain();
          gain.gain.value = 0.08;
          gain.connect(dest);
          const osc = ac.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = 440;
          osc.connect(gain);

          // Schedule subtle chapter transition tones inside 8s
          const now = ac.currentTime;
          const cueTimes = [0, 1, 2, 5, 6.5];
          const cueFreqs = [523.25, 293.66, 659.25, 293.66, 783.99];
          for (let i = 0; i < cueTimes.length; i++) {
            const t0 = now + cueTimes[i];
            gain.gain.setValueAtTime(0.0, t0);
            gain.gain.linearRampToValueAtTime(0.12, t0 + 0.02);
            osc.frequency.setValueAtTime(cueFreqs[i], t0);
            gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.25);
          }
          osc.start(now);
          osc.stop(now + DEMO_DURATION_SEC);
          tracks.push(...dest.stream.getAudioTracks());
        } catch {
          // Proceed video-only if audio capture fails
        }
      }

      const combined = new MediaStream(tracks);
      const mimeType = selectedMime || supportedCodecs[0]?.mimeType || '';
      const recorder = mimeType
        ? new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 1_800_000 })
        : new MediaRecorder(combined);
      state.recorder = recorder;

      const chunks: BlobPart[] = [];
      const blob = await new Promise<Blob>((resolve, reject) => {
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onerror = () => reject(new Error('recorder_error'));
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: recorder.mimeType || 'video/webm' }));
        };

        const startPerf = performance.now();
        recorder.start(120);

        const step = () => {
          const elapsed = (performance.now() - startPerf) / 1000;
          const t = Math.min(elapsed, DEMO_DURATION_SEC);
          const inCut = (t >= 1 && t < 2) || (t >= 5 && t < 6.5);
          drawDemoFrame(
            ctx,
            DEMO_WIDTH,
            DEMO_HEIGHT,
            t,
            DEMO_DURATION_SEC,
            DEMO_FPS,
            inCut,
            chapterLabels,
            ui.badgeKeepFrame,
            ui.badgeCutFrame,
          );
          if (elapsed < DEMO_DURATION_SEC) {
            state.rafId = window.requestAnimationFrame(step);
          } else {
            recorder.stop();
          }
        };
        step();
      });

      const objectUrl = URL.createObjectURL(blob);
      setSource({
        kind: 'demo-webm',
        name: 'demo-clip.webm',
        objectUrl,
        durationSec: DEMO_DURATION_SEC,
        sizeBytes: blob.size,
        width: DEMO_WIDTH,
        height: DEMO_HEIGHT,
      });
      const nextRanges = createDefaultRanges(DEMO_DURATION_SEC, mode);
      setRanges(nextRanges);
      setDraftTimes({});
      setActiveRangeId(nextRanges[0]?.id ?? '');
      setFps(DEMO_FPS);
      playheadRef.current = 0;
      setPlayheadSec(0);
      setStatusMsg(ui.demoCreatedStatus.replace('{size}', formatBytes(lang, blob.size)));
    } catch {
      setErrorMsg(ui.demoCreateErr);
    } finally {
      if (state.rafId !== null) window.cancelAnimationFrame(state.rafId);
      if (state.audioCtx && state.audioCtx.state !== 'closed') {
        state.audioCtx.close().catch(() => {});
      }
      setIsGeneratingDemo(false);
    }
  }, [
    chapterLabels,
    isGeneratingDemo,
    lang,
    mode,
    selectedMime,
    stopPlayback,
    supportedCodecs,
    ui.badgeCutFrame,
    ui.badgeKeepFrame,
    ui.demoCreateErr,
    ui.demoCreatedStatus,
  ]);

  // Mode toggle
  const handleModeChange = (nextMode: TrimMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setTimecodeErr('');
    setErrorMsg('');
    const nextRanges = createDefaultRanges(source.durationSec, nextMode);
    setRanges(nextRanges);
    setDraftTimes({});
    setActiveRangeId(nextRanges[0]?.id ?? '');
  };

  const handleAddRange = () => {
    setErrorMsg('');
    setTimecodeErr('');
    const gap = findInsertGap(ranges, source.durationSec, playheadRef.current);
    if (!gap) {
      setErrorMsg(ui.errNoGapForInsert);
      return;
    }
    const id = `${mode === 'remove' ? 'cut' : 'keep'}-${nextIdRef.current++}`;
    setRanges((prev) =>
      [...prev, { id, startSec: gap.startSec, endSec: gap.endSec, label: '' }].sort(
        (a, b) => a.startSec - b.startSec,
      ),
    );
    setActiveRangeId(id);
  };

  const handleDeleteRange = (id: string) => {
    setTimecodeErr('');
    setRanges((prev) => {
      const next = prev.filter((r) => r.id !== id);
      if (activeRangeId === id) {
        setActiveRangeId(next[0]?.id ?? '');
      }
      return next;
    });
    setDraftTimes((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  };

  const handleMergeOverlaps = () => {
    const merged = mergeOverlappingRanges(ranges, source.durationSec);
    const rebuilt: TimeRange[] = merged.map((seg, i) => ({
      id: `${mode === 'remove' ? 'cut' : 'keep'}-${nextIdRef.current++ + i}`,
      startSec: seg.startSec,
      endSec: seg.endSec,
      label: seg.label ?? '',
    }));
    setRanges(rebuilt);
    setDraftTimes({});
    setActiveRangeId(rebuilt[0]?.id ?? '');
    setTimecodeErr('');
    setStatusMsg(ui.mergedStatus.replace('{count}', String(rebuilt.length)));
  };

  const handleResetPlan = () => {
    const defaults = createDefaultRanges(source.durationSec, mode);
    setRanges(defaults);
    setDraftTimes({});
    setActiveRangeId(defaults[0]?.id ?? '');
    setTimecodeErr('');
    setErrorMsg('');
    setStatusMsg('');
  };

  const updateDraft = (id: string, field: 'start' | 'end', value: string) => {
    setDraftTimes((prev) => {
      const r = ranges.find((x) => x.id === id);
      const fallbackStart = r ? formatTimecode(r.startSec, 'hms') : '00:00:00.000';
      const fallbackEnd = r ? formatTimecode(r.endSec, 'hms') : '00:00:00.000';
      const existing = prev[id] ?? { start: fallbackStart, end: fallbackEnd };
      return {
        ...prev,
        [id]: { ...existing, [field]: value },
      };
    });
  };

  const commitDraft = (id: string, field: 'start' | 'end') => {
    const entry = draftTimes[id];
    if (!entry) return;
    const raw = entry[field];
    const parsed = parseTimecode(raw);
    if (parsed === null) {
      setTimecodeErr(ui.errTimecodeInvalid);
      setDraftTimes((prev) => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      return;
    }
    setTimecodeErr('');
    setRanges((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        if (field === 'start') {
          return { ...r, startSec: roundMs(clamp(parsed, 0, source.durationSec)) };
        }
        return { ...r, endSec: roundMs(clamp(parsed, 0, source.durationSec)) };
      }),
    );
    setDraftTimes((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  };

  const updateLabel = (id: string, label: string) => {
    setRanges((prev) => prev.map((r) => (r.id === id ? { ...r, label } : r)));
  };

  // Timeline SVG geometry & scrubbing
  const svgW = 820;
  const svgH = 128;
  const padX = 18;
  const barY = 34;
  const barH = 54;
  const plotW = svgW - padX * 2;

  const timeToX = useCallback(
    (sec: number) => {
      if (source.durationSec <= 0) return padX;
      return padX + clamp(sec / source.durationSec, 0, 1) * plotW;
    },
    [plotW, source.durationSec],
  );

  const clientXToTime = useCallback(
    (clientX: number) => {
      const el = timelineSvgRef.current;
      if (!el || source.durationSec <= 0) return 0;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return 0;
      const svgX = ((clientX - rect.left) / rect.width) * svgW;
      const frac = clamp((svgX - padX) / plotW, 0, 1);
      return roundMs(frac * source.durationSec);
    },
    [plotW, source.durationSec],
  );

  const handleTimelinePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    e.preventDefault();
    stopPlayback();
    setIsScrubbing(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
    seekTo(clientXToTime(e.clientX));
  };

  const handleTimelinePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!isScrubbing) return;
    seekTo(clientXToTime(e.clientX));
  };

  const handleTimelinePointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!isScrubbing) return;
    setIsScrubbing(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release errors
    }
  };

  // Offline browser export via MediaRecorder
  const handleCancelExport = () => {
    exportCancelRef.current.cancelled = true;
    const rec = exportCancelRef.current.recorder;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // Ignore
      }
    }
  };

  const handleExportVideo = useCallback(async () => {
    if (isExporting || !validation.ok || plan.keepSegments.length === 0) return;
    stopPlayback();
    setErrorMsg('');
    setExportedVideo(null);

    if (typeof MediaRecorder === 'undefined') {
      setErrorMsg(ui.exportUnsupportedErr);
      return;
    }

    const codec = supportedCodecs.find((c) => c.mimeType === selectedMime) ?? supportedCodecs[0];
    const mimeType = codec?.mimeType ?? '';
    const ext = codec?.ext ?? 'webm';

    exportCancelRef.current = { cancelled: false, recorder: null };
    setIsExporting(true);
    setExportProgress(0);

    const recCanvas = document.createElement('canvas');
    recCanvas.width = source.width || DEMO_WIDTH;
    recCanvas.height = source.height || DEMO_HEIGHT;
    const rCtx = recCanvas.getContext('2d');
    if (!rCtx || typeof recCanvas.captureStream !== 'function') {
      setIsExporting(false);
      setErrorMsg(ui.exportUnsupportedErr);
      return;
    }

    const state: {
      rafId: number | null;
      vid: HTMLVideoElement | null;
    } = {
      rafId: null,
      vid: null,
    };

    try {
      const stream = recCanvas.captureStream(fps);
      const tracks: MediaStreamTrack[] = [...stream.getVideoTracks()];

      // Attach audio track from real video element if available
      if (source.objectUrl && includeAudio) {
        const expVid = document.createElement('video') as MediaStreamVideoElement;
        expVid.src = source.objectUrl;
        expVid.muted = false;
        expVid.volume = 0.001; // Keep active without blasting user speakers during capture
        expVid.playsInline = true;
        state.vid = expVid;
        await new Promise<void>((resolve, reject) => {
          expVid.onloadedmetadata = () => resolve();
          expVid.onerror = () => reject(new Error('video_load_failed'));
        });
        const vStream = expVid.captureStream?.() ?? expVid.mozCaptureStream?.();
        if (vStream) {
          const aTracks = vStream.getAudioTracks();
          if (aTracks.length > 0) tracks.push(...aTracks);
        }
      }

      const outStream = new MediaStream(tracks);
      const recorder = mimeType
        ? new MediaRecorder(outStream, { mimeType, videoBitsPerSecond: 2_500_000 })
        : new MediaRecorder(outStream);
      exportCancelRef.current.recorder = recorder;

      const chunks: BlobPart[] = [];
      const blobPromise = new Promise<Blob>((resolve, reject) => {
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onerror = () => reject(new Error('record_error'));
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: recorder.mimeType || mimeType || 'video/webm' }));
        };
      });

      recorder.start(100);
      const totalKept = Math.max(0.01, plan.keptDurationSec);
      let recordedSec = 0;

      for (let i = 0; i < plan.keepSegments.length; i++) {
        if (exportCancelRef.current.cancelled) break;
        const seg = plan.keepSegments[i];

        if (state.vid && source.objectUrl) {
          const v = state.vid;
          v.currentTime = seg.startSec;
          await new Promise<void>((resolve) => {
            const onSeeked = () => {
              v.removeEventListener('seeked', onSeeked);
              resolve();
            };
            v.addEventListener('seeked', onSeeked);
          });
          if (exportCancelRef.current.cancelled) break;
          await v.play();
          await new Promise<void>((resolve) => {
            const drawLoop = () => {
              if (exportCancelRef.current.cancelled) {
                v.pause();
                resolve();
                return;
              }
              const cur = v.currentTime;
              rCtx.drawImage(v, 0, 0, recCanvas.width, recCanvas.height);
              const doneInSeg = clamp(cur - seg.startSec, 0, seg.durationSec);
              const frac = clamp((recordedSec + doneInSeg) / totalKept, 0, 1);
              setExportProgress(frac);
              setExportStatusText(
                ui.exportingStatus
                  .replace('{current}', String(i + 1))
                  .replace('{total}', String(plan.keepSegments.length))
                  .replace('{pct}', formatPercent(lang, frac)),
              );
              if (cur >= seg.endSec - 0.02 || v.ended) {
                v.pause();
                resolve();
                return;
              }
              state.rafId = window.requestAnimationFrame(drawLoop);
            };
            drawLoop();
          });
        } else {
          // Canvas demo export
          const segStartPerf = performance.now();
          await new Promise<void>((resolve) => {
            const drawLoop = () => {
              if (exportCancelRef.current.cancelled) {
                resolve();
                return;
              }
              const elapsed = (performance.now() - segStartPerf) / 1000;
              const t = Math.min(seg.endSec, seg.startSec + elapsed);
              drawDemoFrame(
                rCtx,
                recCanvas.width,
                recCanvas.height,
                t,
                source.durationSec,
                fps,
                false,
                chapterLabels,
                ui.badgeKeepFrame,
                ui.badgeCutFrame,
              );
              const doneInSeg = clamp(elapsed, 0, seg.durationSec);
              const frac = clamp((recordedSec + doneInSeg) / totalKept, 0, 1);
              setExportProgress(frac);
              setExportStatusText(
                ui.exportingStatus
                  .replace('{current}', String(i + 1))
                  .replace('{total}', String(plan.keepSegments.length))
                  .replace('{pct}', formatPercent(lang, frac)),
              );
              if (elapsed >= seg.durationSec) {
                resolve();
                return;
              }
              state.rafId = window.requestAnimationFrame(drawLoop);
            };
            drawLoop();
          });
        }

        recordedSec += seg.durationSec;
      }

      if (recorder.state !== 'inactive') recorder.stop();
      const blob = await blobPromise;

      if (exportCancelRef.current.cancelled) {
        setExportStatusText(ui.exportCancelledStatus);
      } else {
        const fileName = `${slugifyFileName(source.name)}-trimmed.${ext}`;
        const url = URL.createObjectURL(blob);
        setExportedVideo({
          url,
          name: fileName,
          sizeBytes: blob.size,
          mimeType: blob.type || mimeType || 'video/webm',
        });
        setExportProgress(1);
        setExportStatusText(
          ui.exportDoneStatus
            .replace('{name}', fileName)
            .replace('{size}', formatBytes(lang, blob.size)),
        );
      }
    } catch {
      setErrorMsg(ui.exportUnsupportedErr);
      setExportStatusText('');
    } finally {
      if (state.rafId !== null) window.cancelAnimationFrame(state.rafId);
      if (state.vid) {
        state.vid.pause();
        state.vid.removeAttribute('src');
        state.vid.load();
      }
      exportCancelRef.current.recorder = null;
      setIsExporting(false);
    }
  }, [
    chapterLabels,
    fps,
    includeAudio,
    isExporting,
    lang,
    plan.keepSegments,
    plan.keptDurationSec,
    selectedMime,
    source.durationSec,
    source.height,
    source.name,
    source.objectUrl,
    source.width,
    stopPlayback,
    supportedCodecs,
    ui.badgeCutFrame,
    ui.badgeKeepFrame,
    ui.exportCancelledStatus,
    ui.exportDoneStatus,
    ui.exportUnsupportedErr,
    ui.exportingStatus,
    validation.ok,
  ]);

  // Derived exporter strings
  const outputFileName = useMemo(() => {
    const extMatch = source.name.match(/\.[a-zA-Z0-9]+$/);
    const ext = extMatch ? extMatch[0].toLowerCase() : '.mp4';
    return `${slugifyFileName(source.name)}-trimmed${ext}`;
  }, [source.name]);

  const ffmpegCommand = useMemo(
    () =>
      buildFfmpegCommand(plan.keepSegments, {
        inputFile: source.name,
        outputFile: outputFileName,
        mode: ffmpegMode,
        crf,
        includeAudio,
      }),
    [crf, ffmpegMode, includeAudio, outputFileName, plan.keepSegments, source.name],
  );

  const youtubeChapters = useMemo(
    () => buildYoutubeChapters(plan.keepSegments, ui.defaultClipPrefix),
    [plan.keepSegments, ui.defaultClipPrefix],
  );

  const edlText = useMemo(
    () => buildCmx3600Edl(plan.keepSegments, slugifyFileName(source.name), fps),
    [fps, plan.keepSegments, source.name],
  );

  const jsonText = useMemo(
    () => buildCutListJson(mode, source.name, plan, fps),
    [fps, mode, plan, source.name],
  );

  const rulerTicks = useMemo(() => computeRulerTicks(source.durationSec), [source.durationSec]);
  const activeError = !validation.ok ? getValidationErrorText(validation.error, ui) : errorMsg;
  const playheadX = timeToX(playheadSec);
  const clipCountLabel =
    plan.keepSegments.length === 1 ? ui.unitClipSingular : ui.unitClips;
  const sourceBitrateMbps = plan.estimatedBitrateBps / 1_000_000;

  return (
    <div className="stack" dir={textDir}>
      {/* Top KPI Summary Bar */}
      <div className="panel row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {formatTimecode(plan.keptDurationSec, 'hms')}
          </strong>
          <span>{ui.statKeptDuration}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {fmtFixed(lang, plan.removedDurationSec, 3)} {ui.unitSec}
          </strong>
          <span>
            {ui.statRemovedDuration} ({formatPercent(lang, plan.savedFraction)})
          </span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {formatNumber(lang, plan.keepSegments.length)} {clipCountLabel}
          </strong>
          <span>{ui.statKeptClips}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {plan.estimatedBytes > 0 ? formatBytes(lang, plan.estimatedBytes) : '--'}
          </strong>
          <span>{ui.statEstimatedSize}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {fmtFixed(lang, source.durationSec, 3)} {ui.unitSec} · {fps} {ui.unitFps}
          </strong>
          <span>
            {ui.statSourceMeta}
            {sourceBitrateMbps > 0
              ? ` (${fmtFixed(lang, sourceBitrateMbps, 2)} ${ui.unitMbps})`
              : ''}
          </span>
        </div>
      </div>

      {/* Video Source + Preview Player */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between' }}>
          <div className="stack" style={{ gap: '0.2rem' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconMovie size={18} aria-hidden="true" />
              {ui.sourceHeading}
            </strong>
            <span className="meta">{ui.sourceHint}</span>
          </div>
          <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <IconInfoCircle size={15} aria-hidden="true" />
            {ui.localBadge}
          </span>
        </div>

        {/* Dropzone + Actions */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          style={{
            border: `2px dashed ${isDragOver ? 'var(--accent, #2563eb)' : 'var(--line, #cbd5e1)'}`,
            borderRadius: '0.75rem',
            padding: '0.9rem 1rem',
            background: isDragOver ? 'rgba(37, 99, 235, 0.06)' : 'transparent',
            transition: 'border-color 140ms ease, background 140ms ease',
          }}
        >
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="stack" style={{ gap: '0.15rem' }}>
              <strong style={{ fontSize: '0.95rem' }}>{ui.dropTitle}</strong>
              <span className="meta" style={{ fontSize: '0.82rem' }}>
                {ui.dropMeta} · {source.name} (
                {source.kind === 'demo-canvas'
                  ? ui.demoSourceBadge
                  : source.kind === 'demo-webm'
                    ? ui.demoRecordedBadge
                    : ui.fileSourceBadge}
                )
              </span>
            </div>
            <div className="actions" style={{ margin: 0 }}>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
                style={{ display: 'none' }}
                onChange={handleFileChange}
              />
              <button
                type="button"
                className="btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={isExporting || isGeneratingDemo}
              >
                <IconUpload size={17} aria-hidden="true" />
                {ui.chooseFileBtn}
              </button>
              <button
                type="button"
                className="btn primary"
                onClick={() => void handleGenerateDemoVideo()}
                disabled={isExporting || isGeneratingDemo}
              >
                <IconSparkles size={17} aria-hidden="true" />
                {isGeneratingDemo ? ui.generatingDemoBtn : ui.loadDemoBtn}
              </button>
            </div>
          </div>
        </div>

        {/* Video / Demo Canvas Stage */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            background: '#020617',
            borderRadius: '0.75rem',
            overflow: 'hidden',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            aspectRatio: '16 / 9',
            maxHeight: '420px',
          }}
        >
          {source.objectUrl ? (
            <video
              ref={videoRef}
              src={source.objectUrl}
              muted={isMuted}
              playsInline
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                display: 'block',
              }}
              onClick={togglePlay}
              onTimeUpdate={() => {
                if (!isPlaying && videoRef.current) {
                  setPlayheadSec(videoRef.current.currentTime);
                }
              }}
              onEnded={() => setIsPlaying(false)}
            />
          ) : (
            <canvas
              ref={canvasRef}
              width={DEMO_WIDTH}
              height={DEMO_HEIGHT}
              onClick={togglePlay}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                display: 'block',
                cursor: 'pointer',
              }}
            />
          )}
        </div>

        {source.kind === 'demo-canvas' && (
          <span className="meta" style={{ fontSize: '0.82rem' }}>
            {ui.demoPreviewNote}
          </span>
        )}

        {/* Transport & Frame-Step Controls */}
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.6rem', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="actions" style={{ margin: 0, flexWrap: 'wrap' }}>
            <button type="button" className="btn primary" onClick={togglePlay}>
              {isPlaying ? <IconPlayerPause size={17} aria-hidden="true" /> : <IconPlayerPlay size={17} aria-hidden="true" />}
              {isPlaying ? ui.pauseBtn : ui.playBtn}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                stopPlayback();
                seekTo(0);
              }}
            >
              <IconPlayerStop size={17} aria-hidden="true" />
              {ui.stopBtn}
            </button>
            <button type="button" className="btn" onClick={() => handleStepFrame(-1)} title="-1f">
              <IconChevronLeft size={16} aria-hidden="true" />
              {ui.stepBackBtn}
            </button>
            <button type="button" className="btn" onClick={() => handleStepFrame(1)} title="+1f">
              {ui.stepForwardBtn}
              <IconChevronRight size={16} aria-hidden="true" />
            </button>
            <button type="button" className="btn" onClick={handleSetIn}>
              <IconScissors size={16} aria-hidden="true" />
              {ui.setInBtn}
            </button>
            <button type="button" className="btn" onClick={handleSetOut}>
              <IconScissors size={16} aria-hidden="true" />
              {ui.setOutBtn}
            </button>
            {source.objectUrl && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  const next = !isMuted;
                  setIsMuted(next);
                  if (videoRef.current) videoRef.current.muted = next;
                }}
              >
                {isMuted ? <IconVolumeOff size={16} aria-hidden="true" /> : <IconVolume size={16} aria-hidden="true" />}
                {isMuted ? ui.unmuteBtn : ui.muteBtn}
              </button>
            )}
          </div>

          <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', margin: 0, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={skipCuts}
                onChange={(e) => setSkipCuts(e.target.checked)}
              />
              <span style={{ fontSize: '0.88rem' }}>{ui.skipCutsLabel}</span>
            </label>

            <span
              className="output"
              style={{
                direction: 'ltr',
                fontVariantNumeric: 'tabular-nums',
                padding: '0.25rem 0.6rem',
                borderRadius: '0.45rem',
                fontSize: '0.9rem',
                fontWeight: 700,
              }}
              aria-label={ui.playheadLabel}
            >
              {formatTimecode(playheadSec, 'hms')}
            </span>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', margin: 0 }}>
              <span className="meta" style={{ fontSize: '0.82rem' }}>{ui.fpsLabel}</span>
              <select
                value={fps}
                onChange={(e) => setFps(Number(e.target.value))}
                style={{ width: 'auto', minWidth: '5.5rem', padding: '0.25rem 0.45rem' }}
              >
                {FPS_PRESETS.map((preset) => (
                  <option key={preset} value={preset}>
                    {preset}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Crisp SVG Timeline Scrubber */}
        <div className="stack" style={{ gap: '0.4rem' }}>
          <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '0.9rem' }}>{ui.timelineHeading}</strong>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.8rem', fontSize: '0.78rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: '#16a34a', display: 'inline-block' }} />
                {ui.legendKept}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: '#dc2626', display: 'inline-block' }} />
                {ui.legendCut}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, border: '2px solid #2563eb', background: 'transparent', display: 'inline-block' }} />
                {ui.legendActive}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{ width: 3, height: 12, background: '#f59e0b', display: 'inline-block' }} />
                {ui.legendPlayhead}
              </span>
            </div>
          </div>

          <svg
            ref={timelineSvgRef}
            viewBox={`0 0 ${svgW} ${svgH}`}
            role="img"
            aria-label={ui.timelineAria}
            onPointerDown={handleTimelinePointerDown}
            onPointerMove={handleTimelinePointerMove}
            onPointerUp={handleTimelinePointerUp}
            style={{
              width: '100%',
              height: 'auto',
              display: 'block',
              borderRadius: '0.6rem',
              border: '1px solid var(--line, #cbd5e1)',
              background: '#0f172a',
              cursor: isScrubbing ? 'grabbing' : 'pointer',
              touchAction: 'none',
              userSelect: 'none',
              direction: 'ltr',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {/* Ruler Ticks */}
            {rulerTicks.map((t) => {
              const x = timeToX(t);
              return (
                <g key={t}>
                  <line x1={x} y1={20} x2={x} y2={barY} stroke="rgba(148,163,184,0.45)" strokeWidth={1} />
                  <text
                    x={x}
                    y={15}
                    fill="#cbd5e1"
                    fontSize={10}
                    textAnchor={t === 0 ? 'start' : t >= source.durationSec - 0.01 ? 'end' : 'middle'}
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {formatTimecode(t, 'youtube')}
                  </text>
                </g>
              );
            })}

            {/* Track Base */}
            <rect
              x={padX}
              y={barY}
              width={plotW}
              height={barH}
              rx={6}
              fill="#1e293b"
            />

            {/* Kept Segments */}
            {plan.keepSegments.map((seg, i) => {
              const x = timeToX(seg.startSec);
              const w = Math.max(2, timeToX(seg.endSec) - x);
              return (
                <g key={`k-${i}`}>
                  <rect
                    x={x}
                    y={barY + 2}
                    width={w}
                    height={barH - 4}
                    rx={4}
                    fill="rgba(22, 163, 74, 0.72)"
                    stroke="#4ade80"
                    strokeWidth={1}
                  />
                  {w > 34 && (
                    <text
                      x={x + w / 2}
                      y={barY + barH / 2 + 4}
                      fill="#ffffff"
                      fontSize={11}
                      fontWeight={700}
                      textAnchor="middle"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {`#${i + 1}`}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Removed / Cut Segments */}
            {plan.removeSegments.map((seg, i) => {
              const x = timeToX(seg.startSec);
              const w = Math.max(2, timeToX(seg.endSec) - x);
              return (
                <g key={`r-${i}`}>
                  <rect
                    x={x}
                    y={barY + 2}
                    width={w}
                    height={barH - 4}
                    rx={4}
                    fill="rgba(220, 38, 38, 0.65)"
                    stroke="#f87171"
                    strokeWidth={1}
                    strokeDasharray="4 2"
                  />
                  {w > 38 && (
                    <text
                      x={x + w / 2}
                      y={barY + barH / 2 + 4}
                      fill="#fee2e2"
                      fontSize={10}
                      fontWeight={700}
                      textAnchor="middle"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {`${seg.durationSec.toFixed(1)}s`}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Active Range Highlight */}
            {ranges
              .filter((r) => r.id === activeRangeId)
              .map((r) => {
                const x = timeToX(r.startSec);
                const w = Math.max(2, timeToX(r.endSec) - x);
                return (
                  <rect
                    key={r.id}
                    x={x}
                    y={barY}
                    width={w}
                    height={barH}
                    rx={5}
                    fill="none"
                    stroke="#60a5fa"
                    strokeWidth={2.5}
                  />
                );
              })}

            {/* Playhead Needle */}
            <line
              x1={playheadX}
              y1={20}
              x2={playheadX}
              y2={barY + barH + 8}
              stroke="#f59e0b"
              strokeWidth={2.5}
            />
            <polygon
              points={`${playheadX - 6},20 ${playheadX + 6},20 ${playheadX},29`}
              fill="#f59e0b"
            />
            <rect
              x={clamp(playheadX - 36, padX, svgW - padX - 72)}
              y={barY + barH + 10}
              width={72}
              height={18}
              rx={4}
              fill="#f59e0b"
            />
            <text
              x={clamp(playheadX, padX + 36, svgW - padX - 36)}
              y={barY + barH + 22}
              fill="#0f172a"
              fontSize={10}
              fontWeight={700}
              textAnchor="middle"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              {formatTimecode(playheadSec, 'ms')}
            </text>
          </svg>

          <span className="meta" style={{ fontSize: '0.8rem' }}>{ui.shortcutsHint}</span>
        </div>

        {(activeError || timecodeErr) && (
          <div
            role="alert"
            className="panel row"
            style={{
              gap: '0.5rem',
              borderColor: '#dc2626',
              background: 'rgba(220, 38, 38, 0.08)',
              padding: '0.65rem 0.9rem',
              alignItems: 'center',
            }}
          >
            <IconAlertTriangle size={18} color="#dc2626" aria-hidden="true" />
            <span>{activeError || timecodeErr}</span>
          </div>
        )}

        {statusMsg && (
          <div
            role="status"
            className="panel row"
            style={{
              gap: '0.5rem',
              borderColor: '#16a34a',
              background: 'rgba(22, 163, 74, 0.08)',
              padding: '0.65rem 0.9rem',
              alignItems: 'center',
            }}
          >
            <IconCheck size={18} color="#16a34a" aria-hidden="true" />
            <span>{statusMsg}</span>
          </div>
        )}
      </section>

      {/* Cut List Planner Panel */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconListDetails size={18} aria-hidden="true" />
            {ui.plannerHeading}
          </strong>
          <div className="actions" style={{ margin: 0, flexWrap: 'wrap' }}>
            <button type="button" className="btn primary" onClick={handleAddRange}>
              <IconPlus size={16} aria-hidden="true" />
              {mode === 'remove' ? ui.addCutBtn : ui.addKeepBtn}
            </button>
            {hasOverlaps && (
              <button type="button" className="btn" onClick={handleMergeOverlaps}>
                {ui.mergeOverlapsBtn}
              </button>
            )}
            <button type="button" className="btn" onClick={handleResetPlan}>
              <IconRefresh size={16} aria-hidden="true" />
              {ui.resetPlanBtn}
            </button>
          </div>
        </div>

        {/* Mode Selector */}
        <div className="pair">
          <button
            type="button"
            className={`btn${mode === 'remove' ? ' primary' : ''}`}
            onClick={() => handleModeChange('remove')}
            style={{
              flexDirection: 'column',
              alignItems: 'flex-start',
              textAlign: 'start',
              padding: '0.75rem 0.9rem',
              height: 'auto',
              gap: '0.2rem',
            }}
          >
            <strong>{ui.modeRemoveLabel}</strong>
            <span style={{ fontSize: '0.8rem', opacity: 0.88, fontWeight: 400 }}>
              {ui.modeRemoveDesc}
            </span>
          </button>
          <button
            type="button"
            className={`btn${mode === 'keep' ? ' primary' : ''}`}
            onClick={() => handleModeChange('keep')}
            style={{
              flexDirection: 'column',
              alignItems: 'flex-start',
              textAlign: 'start',
              padding: '0.75rem 0.9rem',
              height: 'auto',
              gap: '0.2rem',
            }}
          >
            <strong>{ui.modeKeepLabel}</strong>
            <span style={{ fontSize: '0.8rem', opacity: 0.88, fontWeight: 400 }}>
              {ui.modeKeepDesc}
            </span>
          </button>
        </div>

        {/* Editable Segment Table */}
        {ranges.length === 0 ? (
          <p className="meta">
            {mode === 'remove' ? ui.emptyRangesNoteRemove : ui.emptyRangesNoteKeep}
          </p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colIndex}</th>
                  <th>{ui.colStart}</th>
                  <th>{ui.colEnd}</th>
                  <th>{ui.colDuration}</th>
                  <th>{ui.colLabel}</th>
                  <th>{ui.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {ranges.map((r, idx) => {
                  const isSelected = r.id === activeRangeId;
                  const draft = draftTimes[r.id];
                  const startVal = draft?.start ?? formatTimecode(r.startSec, 'hms');
                  const endVal = draft?.end ?? formatTimecode(r.endSec, 'hms');
                  const lenSec = Math.max(0, r.endSec - r.startSec);
                  return (
                    <tr
                      key={r.id}
                      style={{
                        background: isSelected ? 'rgba(37, 99, 235, 0.08)' : undefined,
                      }}
                    >
                      <td>
                        <button
                          type="button"
                          className={`btn${isSelected ? ' primary' : ''}`}
                          style={{ padding: '0.2rem 0.5rem', fontSize: '0.8rem' }}
                          onClick={() => setActiveRangeId(r.id)}
                          aria-label={`${ui.activeLabel} ${idx + 1}`}
                        >
                          {idx + 1}
                        </button>
                      </td>
                      <td>
                        <input
                          type="text"
                          value={startVal}
                          onFocus={() => setActiveRangeId(r.id)}
                          onChange={(e) => updateDraft(r.id, 'start', e.target.value)}
                          onBlur={() => commitDraft(r.id, 'start')}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitDraft(r.id, 'start');
                          }}
                          style={{
                            direction: 'ltr',
                            fontVariantNumeric: 'tabular-nums',
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                            minWidth: '8.2rem',
                            padding: '0.3rem 0.45rem',
                          }}
                          aria-label={`${ui.colStart} ${idx + 1}`}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          value={endVal}
                          onFocus={() => setActiveRangeId(r.id)}
                          onChange={(e) => updateDraft(r.id, 'end', e.target.value)}
                          onBlur={() => commitDraft(r.id, 'end')}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitDraft(r.id, 'end');
                          }}
                          style={{
                            direction: 'ltr',
                            fontVariantNumeric: 'tabular-nums',
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                            minWidth: '8.2rem',
                            padding: '0.3rem 0.45rem',
                          }}
                          aria-label={`${ui.colEnd} ${idx + 1}`}
                        />
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {fmtFixed(lang, lenSec, 3)} {ui.unitSec}
                      </td>
                      <td>
                        <input
                          type="text"
                          value={r.label ?? ''}
                          placeholder={ui.labelPlaceholder}
                          onChange={(e) => updateLabel(r.id, e.target.value)}
                          style={{ minWidth: '8rem', padding: '0.3rem 0.45rem' }}
                          aria-label={`${ui.colLabel} ${idx + 1}`}
                        />
                      </td>
                      <td>
                        <div className="actions" style={{ margin: 0, flexWrap: 'nowrap' }}>
                          <button
                            type="button"
                            className="btn"
                            style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem' }}
                            onClick={() => {
                              setActiveRangeId(r.id);
                              seekTo(r.startSec);
                            }}
                          >
                            {ui.jumpToBtn}
                          </button>
                          <button
                            type="button"
                            className="btn"
                            style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem' }}
                            onClick={() => handleDeleteRange(r.id)}
                            aria-label={`${ui.deleteBtn} ${idx + 1}`}
                          >
                            <IconTrash size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Resulting Kept Sequence */}
        {plan.outputTimeline.length > 0 && (
          <div className="stack" style={{ gap: '0.4rem' }}>
            <strong style={{ fontSize: '0.9rem' }}>{ui.sequenceHeading}</strong>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colIndex}</th>
                    <th>{ui.colSourceRange}</th>
                    <th>{ui.colOutputRange}</th>
                    <th>{ui.colDuration}</th>
                    <th>{ui.colShare}</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.outputTimeline.map((item) => (
                    <tr key={item.index}>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>{item.index}</td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {formatTimecode(item.sourceStartSec, 'hms')} → {formatTimecode(item.sourceEndSec, 'hms')}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {formatTimecode(item.startSec, 'hms')} → {formatTimecode(item.endSec, 'hms')}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {fmtFixed(lang, item.durationSec, 3)} {ui.unitSec}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {formatPercent(lang, plan.durationSec > 0 ? item.durationSec / plan.durationSec : 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Bottom Split: Browser Offline Exporter + FFmpeg / EDL / Chapters / JSON */}
      <div className="split">
        <section className="panel stack">
          <div className="stack" style={{ gap: '0.2rem' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconDownload size={18} aria-hidden="true" />
              {ui.exportHeading}
            </strong>
            <span className="meta">{ui.exportHint}</span>
          </div>

          <label className="stack" style={{ gap: '0.25rem' }}>
            <span style={{ fontSize: '0.88rem' }}>{ui.codecLabel}</span>
            <select
              value={selectedMime}
              onChange={(e) => setSelectedMime(e.target.value)}
              disabled={isExporting || supportedCodecs.length === 0}
            >
              {supportedCodecs.map((c) => (
                <option key={c.mimeType || 'default'} value={c.mimeType}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={includeAudio}
              onChange={(e) => setIncludeAudio(e.target.checked)}
              disabled={isExporting}
            />
            <span style={{ fontSize: '0.9rem' }}>{ui.includeAudioLabel}</span>
          </label>

          <div className="actions" style={{ margin: 0, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn primary"
              onClick={() => void handleExportVideo()}
              disabled={isExporting || isGeneratingDemo || !validation.ok || plan.keepSegments.length === 0}
            >
              <IconScissors size={17} aria-hidden="true" />
              {ui.exportBtn}
            </button>
            {isExporting && (
              <button type="button" className="btn" onClick={handleCancelExport}>
                {ui.cancelExportBtn}
              </button>
            )}
            {exportedVideo && (
              <a
                className="btn primary"
                href={exportedVideo.url}
                download={exportedVideo.name}
                style={{ textDecoration: 'none' }}
              >
                <IconDownload size={17} aria-hidden="true" />
                {ui.downloadVideoBtn} ({formatBytes(lang, exportedVideo.sizeBytes)})
              </a>
            )}
          </div>

          {(isExporting || exportProgress > 0) && (
            <div className="stack" style={{ gap: '0.35rem' }}>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(exportProgress * 100)}
                style={{
                  width: '100%',
                  height: 10,
                  borderRadius: 999,
                  background: 'rgba(148,163,184,0.28)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${Math.round(exportProgress * 100)}%`,
                    height: '100%',
                    background: '#16a34a',
                    transition: 'width 120ms linear',
                  }}
                />
              </div>
              {exportStatusText && (
                <span className="meta" role="status" style={{ fontSize: '0.84rem' }}>
                  {exportStatusText}
                </span>
              )}
            </div>
          )}
        </section>

        <section className="panel stack">
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconTerminal2 size={18} aria-hidden="true" />
            {ui.cliHeading}
          </strong>

          <div className="actions" style={{ margin: 0, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn${exportTab === 'ffmpeg' ? ' primary' : ''}`}
              onClick={() => setExportTab('ffmpeg')}
            >
              <IconTerminal2 size={15} aria-hidden="true" />
              {ui.tabFfmpeg}
            </button>
            <button
              type="button"
              className={`btn${exportTab === 'chapters' ? ' primary' : ''}`}
              onClick={() => setExportTab('chapters')}
            >
              <IconFileText size={15} aria-hidden="true" />
              {ui.tabChapters}
            </button>
            <button
              type="button"
              className={`btn${exportTab === 'edl' ? ' primary' : ''}`}
              onClick={() => setExportTab('edl')}
            >
              <IconListDetails size={15} aria-hidden="true" />
              {ui.tabEdl}
            </button>
            <button
              type="button"
              className={`btn${exportTab === 'json' ? ' primary' : ''}`}
              onClick={() => setExportTab('json')}
            >
              <IconBraces size={15} aria-hidden="true" />
              {ui.tabJson}
            </button>
          </div>

          {exportTab === 'ffmpeg' && (
            <div className="stack" style={{ gap: '0.6rem' }}>
              <div className="pair">
                <button
                  type="button"
                  className={`btn${ffmpegMode === 'copy' ? ' primary' : ''}`}
                  onClick={() => setFfmpegMode('copy')}
                >
                  {ui.ffmpegModeCopy}
                </button>
                <button
                  type="button"
                  className={`btn${ffmpegMode === 'reencode' ? ' primary' : ''}`}
                  onClick={() => setFfmpegMode('reencode')}
                >
                  {ui.ffmpegModeReencode}
                </button>
              </div>

              {ffmpegMode === 'reencode' && (
                <Range
                  label={ui.crfLabel}
                  value={crf}
                  min={14}
                  max={32}
                  step={1}
                  onChange={setCrf}
                />
              )}

              {plan.keepSegments.length > 1 && (
                <span className="meta" style={{ fontSize: '0.82rem' }}>
                  {ffmpegMode === 'copy' ? ui.ffmpegCopyMultiNote : ui.ffmpegReencodeNote}
                </span>
              )}

              <pre dir="ltr" style={{ margin: 0, overflowX: 'auto' }}>
                <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {ffmpegCommand}
                </code>
              </pre>
              <div className="actions" style={{ margin: 0 }}>
                <Copy text={ffmpegCommand} common={common}>
                  {ui.copyCmdBtn}
                </Copy>
              </div>
            </div>
          )}

          {exportTab === 'chapters' && (
            <div className="stack" style={{ gap: '0.6rem' }}>
              <pre dir="ltr" style={{ margin: 0, overflowX: 'auto' }}>
                <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap' }}>
                  {youtubeChapters}
                </code>
              </pre>
              <div className="actions" style={{ margin: 0, flexWrap: 'wrap' }}>
                <Copy text={youtubeChapters} common={common}>
                  {ui.copyTextBtn}
                </Copy>
                <Download
                  common={common}
                  text={youtubeChapters}
                  name={`${slugifyFileName(source.name)}-chapters.txt`}
                  type="text/plain"
                />
              </div>
            </div>
          )}

          {exportTab === 'edl' && (
            <div className="stack" style={{ gap: '0.6rem' }}>
              <pre dir="ltr" style={{ margin: 0, overflowX: 'auto' }}>
                <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap' }}>
                  {edlText}
                </code>
              </pre>
              <div className="actions" style={{ margin: 0, flexWrap: 'wrap' }}>
                <Copy text={edlText} common={common}>
                  {ui.copyTextBtn}
                </Copy>
                <Download
                  common={common}
                  text={edlText}
                  name={`${slugifyFileName(source.name)}.edl`}
                  type="text/plain"
                />
              </div>
            </div>
          )}

          {exportTab === 'json' && (
            <div className="stack" style={{ gap: '0.6rem' }}>
              <pre dir="ltr" style={{ margin: 0, overflowX: 'auto' }}>
                <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap' }}>
                  {jsonText}
                </code>
              </pre>
              <div className="actions" style={{ margin: 0, flexWrap: 'wrap' }}>
                <Copy text={jsonText} common={common}>
                  {ui.copyTextBtn}
                </Copy>
                <Download
                  common={common}
                  text={jsonText}
                  name={`${slugifyFileName(source.name)}-cuts.json`}
                  type="application/json"
                />
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
