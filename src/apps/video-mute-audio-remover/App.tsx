import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCircleCheck,
  IconDownload,
  IconInfoCircle,
  IconPlayerStop,
  IconRefresh,
  IconShieldLock,
  IconSparkles,
  IconTerminal2,
  IconUpload,
  IconVolume,
  IconVolumeOff,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BITRATE_PRESETS,
  DEMO_DURATION_SECONDS,
  DEMO_VIDEO_HEIGHT,
  DEMO_VIDEO_WIDTH,
  FPS_PRESETS,
  MAX_INSPECT_BUFFER_BYTES,
  buildFfmpegMuteCommand,
  buildFfmpegVideoOnlyMapCommand,
  buildMkvmergeMuteCommand,
  buildMutedFileName,
  formatTimecode,
  formatTrackBitrateKbps,
  getDemoInspection,
  inspectMp4Buffer,
  pickSupportedMimeType,
  readBoxHeader,
  type ContainerFormat,
  type InspectionErrorCode,
  type MediaInspection,
  type OutputPreference,
  type TrackKind,
} from './mp4Inspect';

type SegmentKey = 'video' | 'audio' | 'subtitle' | 'overhead';

type ExportResult = {
  url: string;
  sizeBytes: number;
  mimeType: string;
  fileName: string;
  audioTrackCount: number;
};

type QualityId = (typeof BITRATE_PRESETS)[number]['id'];

function formatContainerLabel(format: ContainerFormat, ui: Record<string, string>): string {
  switch (format) {
    case 'mp4':
      return ui.formatMp4Name;
    case 'mov':
      return ui.formatMovName;
    case 'm4v':
      return ui.formatM4vName;
    case 'webm':
      return ui.formatWebmName;
    case 'mkv':
      return ui.formatMkvName;
    case 'avi':
      return ui.formatAviName;
    default:
      return ui.formatUnknownName;
  }
}

function formatErrorLabel(code: InspectionErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'emptyFile':
      return ui.errorEmptyFile;
    case 'invalidContainer':
      return ui.errorInvalidContainer;
    case 'truncatedBox':
      return ui.errorTruncatedBox;
    case 'fileTooLarge':
      return ui.errorFileTooLarge;
    default:
      return ui.errorParseError;
  }
}

function formatTrackKindLabel(kind: TrackKind, ui: Record<string, string>): string {
  switch (kind) {
    case 'video':
      return ui.kindVideo;
    case 'audio':
      return ui.kindAudio;
    case 'subtitle':
      return ui.kindSubtitle;
    default:
      return ui.kindOther;
  }
}

function formatQualityLabel(id: QualityId, ui: Record<string, string>): string {
  switch (id) {
    case 'standard':
      return ui.qualityStandard;
    case 'high':
      return ui.qualityHigh;
    case 'ultra':
      return ui.qualityUltra;
  }
}

function drawDemoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elapsedSeconds: number,
  label: string,
  subLabel: string,
): void {
  const progress = Math.min(1, Math.max(0, elapsedSeconds / DEMO_DURATION_SECONDS));
  const phase = elapsedSeconds * 1.4;

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.55, '#1e3a5f');
  grad.addColorStop(1, '#0f766e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Moving ambient orb
  const orbX = width * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(phase * 0.7)));
  const orbY = height * (0.38 + 0.16 * Math.cos(phase * 0.9));
  const orb = ctx.createRadialGradient(orbX, orbY, 20, orbX, orbY, 280);
  orb.addColorStop(0, 'rgba(56, 189, 248, 0.32)');
  orb.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = orb;
  ctx.fillRect(0, 0, width, height);

  // Subtle horizon grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  for (let gx = 80; gx < width; gx += 120) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let gy = 80; gy < height; gy += 120) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }

  // Animated bars representing visual motion + muted audio waveform
  const barCount = 28;
  const barGap = 10;
  const totalBarWidth = width * 0.68;
  const barWidth = (totalBarWidth - barGap * (barCount - 1)) / barCount;
  const startX = (width - totalBarWidth) / 2;
  const centerY = height * 0.56;

  for (let i = 0; i < barCount; i++) {
    const wave =
      0.28 +
      0.52 * Math.abs(Math.sin(phase * 2.1 + i * 0.38)) * Math.abs(Math.cos(phase * 0.8 + i * 0.14));
    const barHeight = Math.max(18, wave * 150);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(148, 163, 184, 0.45)' : 'rgba(56, 189, 248, 0.55)';
    ctx.fillRect(startX + i * (barWidth + barGap), centerY - barHeight / 2, barWidth, barHeight);
  }

  // Diagonal mute line over waveform
  ctx.strokeStyle = 'rgba(248, 113, 113, 0.88)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(startX - 18, centerY + 86);
  ctx.lineTo(startX + totalBarWidth + 18, centerY - 86);
  ctx.stroke();

  // Header & sublabel
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 40px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, width / 2, height * 0.27);

  ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.font = '500 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(subLabel, width / 2, height * 0.34);

  // Timecode badge
  const tc = `${formatTimecode(elapsedSeconds)} / ${formatTimecode(DEMO_DURATION_SECONDS)}`;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
  ctx.fillRect(width / 2 - 125, height * 0.78 - 28, 250, 52);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
  ctx.lineWidth = 2;
  ctx.strokeRect(width / 2 - 125, height * 0.78 - 28, 250, 52);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 24px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(tc, width / 2, height * 0.78 + 7);

  // Bottom progress bar
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(0, height - 10, width, 10);
  ctx.fillStyle = '#14b8a6';
  ctx.fillRect(0, height - 10, width * progress, 10);
}

async function scanLargeIsoFileHeaders(file: File): Promise<MediaInspection | null> {
  const MAX_MOOV_BYTES = 16 * 1024 * 1024;
  const chunks: Uint8Array[] = [];
  let offset = 0;
  let hops = 0;
  let foundFtyp = false;
  let foundMoov = false;

  while (offset + 8 <= file.size && hops < 64) {
    hops += 1;
    const headBuf = await file.slice(offset, Math.min(file.size, offset + 16)).arrayBuffer();
    const headBytes = new Uint8Array(headBuf);
    const header = readBoxHeader(headBytes, 0, file.size);
    if (!header) break;
    if (header.type === 'ftyp' && header.size <= 1024 * 1024) {
      const ftypBuf = await file.slice(offset, offset + header.size).arrayBuffer();
      chunks.push(new Uint8Array(ftypBuf));
      foundFtyp = true;
    } else if (header.type === 'moov' && header.size <= MAX_MOOV_BYTES) {
      const moovBuf = await file.slice(offset, offset + header.size).arrayBuffer();
      chunks.push(new Uint8Array(moovBuf));
      foundMoov = true;
    }
    const next = offset + header.size;
    if (next <= offset || next > file.size) break;
    offset = next;
  }

  if (!foundFtyp && !foundMoov) return null;
  const totalLenNums: number[] = chunks.map((c) => c.byteLength);
  const totalLen = totalLenNums.reduce((acc, n) => acc + n, 0);
  const merged = new Uint8Array(totalLen);
  let pos = 0;
  for (const chunk of chunks) {
    merged.set(chunk, pos);
    pos += chunk.byteLength;
  }
  const result = inspectMp4Buffer(merged, {
    fileName: file.name,
    totalFileSize: file.size,
  });
  return result.ok ? result.value : null;
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const [inspection, setInspection] = useState<MediaInspection>(() => getDemoInspection());
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isHugeFileMode, setIsHugeFileMode] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [videoDuration, setVideoDuration] = useState<number>(DEMO_DURATION_SECONDS);
  const [videoSize, setVideoSize] = useState<{ w: number; h: number }>({
    w: DEMO_VIDEO_WIDTH,
    h: DEMO_VIDEO_HEIGHT,
  });

  // Output / engine settings
  const [outputPref, setOutputPref] = useState<OutputPreference>('auto');
  const [qualityId, setQualityId] = useState<QualityId>('high');
  const [fps, setFps] = useState<number>(30);

  // Recording state
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);

  // Interactive track map selection
  const [selectedSegment, setSelectedSegment] = useState<SegmentKey | null>(null);

  // CLI options
  const [fastStart, setFastStart] = useState<boolean>(true);
  const [stripMeta, setStripMeta] = useState<boolean>(false);
  const [stripSubs, setStripSubs] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const rafRef = useRef<number>(0);
  const activeStreamRef = useRef<MediaStream | null>(null);
  const recordingStartRef = useRef<number>(0);
  const demoPreviewTimeRef = useRef<number>(0);
  const isRecordingRef = useRef<boolean>(false);
  const sourceUrlRef = useRef<string>('');
  const exportUrlRef = useRef<string>('');

  useEffect(() => {
    isRecordingRef.current = isRecording;
  }, [isRecording]);

  useEffect(() => {
    sourceUrlRef.current = sourceUrl;
  }, [sourceUrl]);

  useEffect(() => {
    exportUrlRef.current = exportResult?.url ?? '';
  }, [exportResult]);

  // Cleanup object URLs & active loops on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore stop errors during unmount
        }
      }
      if (activeStreamRef.current) {
        for (const track of activeStreamRef.current.getTracks()) {
          track.stop();
        }
      }
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      if (exportUrlRef.current) URL.revokeObjectURL(exportUrlRef.current);
    };
  }, []);

  // Gentle idle animation for built-in demo canvas preview
  useEffect(() => {
    if (!inspection.isDemo || isRecording) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      demoPreviewTimeRef.current = (demoPreviewTimeRef.current + dt) % DEMO_DURATION_SECONDS;
      drawDemoFrame(
        ctx,
        canvas.width,
        canvas.height,
        demoPreviewTimeRef.current,
        ui.demoCanvasLabel,
        ui.demoCanvasSub,
      );
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [inspection.isDemo, isRecording, ui.demoCanvasLabel, ui.demoCanvasSub]);

  const stopActiveRecording = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // Ignore duplicate stop
      }
    }
    const vid = videoRef.current;
    if (vid && !vid.paused) {
      vid.pause();
    }
  }, []);

  const clearExport = useCallback(() => {
    setExportResult((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  const resetToDemo = useCallback(() => {
    stopActiveRecording();
    setIsRecording(false);
    setProgress(0);
    setElapsedSec(0);
    setErrorMsg('');
    setIsHugeFileMode(false);
    setSelectedSegment(null);
    clearExport();
    setSourceFile(null);
    setSourceUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
    setInspection(getDemoInspection());
    setVideoDuration(DEMO_DURATION_SECONDS);
    setVideoSize({ w: DEMO_VIDEO_WIDTH, h: DEMO_VIDEO_HEIGHT });
    demoPreviewTimeRef.current = 0;
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [clearExport, stopActiveRecording]);

  const handleFile = useCallback(
    async (file: File) => {
      stopActiveRecording();
      setIsRecording(false);
      setProgress(0);
      setElapsedSec(0);
      setErrorMsg('');
      setSelectedSegment(null);
      clearExport();

      if (file.size === 0) {
        setErrorMsg(ui.errorEmptyFile);
        return;
      }

      const nextUrl = URL.createObjectURL(file);
      setSourceUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
      setSourceFile(file);

      try {
        if (file.size > MAX_INSPECT_BUFFER_BYTES) {
          setIsHugeFileMode(true);
          const scanned = await scanLargeIsoFileHeaders(file);
          if (scanned) {
            setInspection(scanned);
            if (scanned.durationSeconds > 0) setVideoDuration(scanned.durationSeconds);
            if (scanned.width > 0 && scanned.height > 0) {
              setVideoSize({ w: scanned.width, h: scanned.height });
            }
            return;
          }
          // Fallback: inspect initial 2 MB slice for format magic bytes
          const headBuf = await file.slice(0, Math.min(file.size, 2 * 1024 * 1024)).arrayBuffer();
          const res = inspectMp4Buffer(new Uint8Array(headBuf), {
            fileName: file.name,
            totalFileSize: file.size,
          });
          if (res.ok) {
            setInspection(res.value);
          } else {
            setErrorMsg(formatErrorLabel(res.error, ui));
          }
          return;
        }

        setIsHugeFileMode(false);
        const buffer = await file.arrayBuffer();
        const res = inspectMp4Buffer(new Uint8Array(buffer), {
          fileName: file.name,
          totalFileSize: file.size,
        });
        if (!res.ok) {
          setErrorMsg(formatErrorLabel(res.error, ui));
          return;
        }
        setInspection(res.value);
        if (res.value.durationSeconds > 0) setVideoDuration(res.value.durationSeconds);
        if (res.value.width > 0 && res.value.height > 0) {
          setVideoSize({ w: res.value.width, h: res.value.height });
        }
      } catch {
        setErrorMsg(ui.errorParseError);
      }
    },
    [clearExport, stopActiveRecording, ui],
  );

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => {
    setIsDragging(false);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const onVideoMetadata = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const dur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : 0;
    const vw = vid.videoWidth || 0;
    const vh = vid.videoHeight || 0;
    if (dur > 0) setVideoDuration(dur);
    if (vw > 0 && vh > 0) setVideoSize({ w: vw, h: vh });

    setInspection((prev) => {
      if (prev.isDemo) return prev;
      const nextDuration = prev.durationSeconds > 0 ? prev.durationSeconds : dur;
      const nextWidth = prev.width > 0 ? prev.width : vw;
      const nextHeight = prev.height > 0 ? prev.height : vh;
      if (
        nextDuration === prev.durationSeconds &&
        nextWidth === prev.width &&
        nextHeight === prev.height
      ) {
        return prev;
      }
      const nextTotalBitrate =
        nextDuration > 0 ? (prev.fileSizeBytes * 8) / nextDuration / 1000 : prev.totalBitrateKbps;
      return {
        ...prev,
        durationSeconds: nextDuration,
        width: nextWidth,
        height: nextHeight,
        totalBitrateKbps: nextTotalBitrate,
        tracks: prev.tracks.map((t) => ({
          ...t,
          durationSeconds: t.durationSeconds > 0 ? t.durationSeconds : nextDuration,
          width: t.kind === 'video' && t.width === 0 ? nextWidth : t.width,
          height: t.kind === 'video' && t.height === 0 ? nextHeight : t.height,
          estimatedBitrateKbps:
            (t.durationSeconds > 0 ? t.durationSeconds : nextDuration) > 0
              ? (t.estimatedBytes * 8) /
                (t.durationSeconds > 0 ? t.durationSeconds : nextDuration) /
                1000
              : t.estimatedBitrateKbps,
        })),
      };
    });
  };

  const startSilentExport = async () => {
    setErrorMsg('');
    clearExport();

    if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
      setErrorMsg(ui.errorRecorderUnsupported);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas || typeof canvas.captureStream !== 'function') {
      setErrorMsg(ui.errorRecorderUnsupported);
      return;
    }

    const chosenFormat = pickSupportedMimeType(
      (mime) => MediaRecorder.isTypeSupported(mime),
      outputPref,
    );
    if (!chosenFormat) {
      setErrorMsg(ui.errorRecorderUnsupported);
      return;
    }

    const preset = BITRATE_PRESETS.find((p) => p.id === qualityId) ?? BITRATE_PRESETS[1];
    const targetDuration = inspection.isDemo
      ? DEMO_DURATION_SECONDS
      : videoDuration > 0
        ? videoDuration
        : inspection.durationSeconds;

    if (!inspection.isDemo) {
      const vid = videoRef.current;
      if (!vid || !sourceUrl) {
        setErrorMsg(ui.errorVideoLoad);
        return;
      }
      if (vid.readyState < 1) {
        setErrorMsg(ui.errorVideoLoad);
        return;
      }
      canvas.width = Math.max(2, vid.videoWidth || videoSize.w || 640);
      canvas.height = Math.max(2, vid.videoHeight || videoSize.h || 360);
      vid.muted = true;
      vid.currentTime = 0;
    } else {
      canvas.width = DEMO_VIDEO_WIDTH;
      canvas.height = DEMO_VIDEO_HEIGHT;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setErrorMsg(ui.errorRecorderUnsupported);
      return;
    }

    const stream = canvas.captureStream(fps);
    activeStreamRef.current = stream;
    const audioTrackCount = stream.getAudioTracks().length;

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, {
        mimeType: chosenFormat.mimeType,
        videoBitsPerSecond: preset.bps,
      });
    } catch {
      try {
        recorder = new MediaRecorder(stream, { mimeType: chosenFormat.mimeType });
      } catch {
        setErrorMsg(ui.errorRecorderUnsupported);
        for (const t of stream.getTracks()) t.stop();
        activeStreamRef.current = null;
        return;
      }
    }

    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
      }
    };
    recorder.onerror = () => {
      setErrorMsg(ui.errorRecordFailed);
      setIsRecording(false);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      for (const t of stream.getTracks()) t.stop();
      activeStreamRef.current = null;
    };
    recorder.onstop = () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      for (const t of stream.getTracks()) t.stop();
      activeStreamRef.current = null;
      setIsRecording(false);
      recorderRef.current = null;

      if (chunks.length === 0) {
        setErrorMsg(ui.errorRecordFailed);
        return;
      }
      const blob = new Blob(chunks, { type: chosenFormat.mimeType });
      const blobUrl = URL.createObjectURL(blob);
      const outName = buildMutedFileName(inspection.fileName, chosenFormat.ext);
      setProgress(1);
      setExportResult({
        url: blobUrl,
        sizeBytes: blob.size,
        mimeType: chosenFormat.mimeType,
        fileName: outName,
        audioTrackCount,
      });
    };

    recorderRef.current = recorder;
    setIsRecording(true);
    setProgress(0);
    setElapsedSec(0);
    recordingStartRef.current = performance.now();

    try {
      recorder.start(200);
    } catch {
      setErrorMsg(ui.errorRecordFailed);
      setIsRecording(false);
      for (const t of stream.getTracks()) t.stop();
      activeStreamRef.current = null;
      return;
    }

    if (inspection.isDemo) {
      const renderDemoLoop = (now: number) => {
        if (!isRecordingRef.current && recorder.state === 'inactive') return;
        const elapsed = (now - recordingStartRef.current) / 1000;
        drawDemoFrame(
          ctx,
          canvas.width,
          canvas.height,
          Math.min(elapsed, DEMO_DURATION_SECONDS),
          ui.demoCanvasLabel,
          ui.demoCanvasSub,
        );
        setElapsedSec(Math.min(elapsed, DEMO_DURATION_SECONDS));
        setProgress(Math.min(1, elapsed / DEMO_DURATION_SECONDS));
        if (elapsed >= DEMO_DURATION_SECONDS) {
          stopActiveRecording();
          return;
        }
        rafRef.current = requestAnimationFrame(renderDemoLoop);
      };
      rafRef.current = requestAnimationFrame(renderDemoLoop);
    } else {
      const vid = videoRef.current;
      if (!vid) {
        stopActiveRecording();
        return;
      }
      const handleEnded = () => {
        vid.removeEventListener('ended', handleEnded);
        stopActiveRecording();
      };
      vid.addEventListener('ended', handleEnded);
      try {
        await vid.play();
      } catch {
        vid.removeEventListener('ended', handleEnded);
        stopActiveRecording();
        setErrorMsg(ui.errorVideoLoad);
        return;
      }

      const renderVideoLoop = () => {
        if (vid.ended || vid.paused) {
          stopActiveRecording();
          return;
        }
        ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
        const cur = vid.currentTime;
        setElapsedSec(cur);
        if (targetDuration > 0) {
          setProgress(Math.min(1, cur / targetDuration));
        }
        rafRef.current = requestAnimationFrame(renderVideoLoop);
      };
      rafRef.current = requestAnimationFrame(renderVideoLoop);
    }
  };

  // --- Computed CLI commands ---
  const ffmpegCmd = buildFfmpegMuteCommand(inspection.fileName, {
    fastStart,
    stripMetadata: stripMeta,
    stripSubtitles: stripSubs,
  });
  const ffmpegStrictCmd = buildFfmpegVideoOnlyMapCommand(inspection.fileName);
  const mkvmergeCmd = buildMkvmergeMuteCommand(inspection.fileName);

  // --- Track Map SVG proportions ---
  const totalBytes = Math.max(1, inspection.fileSizeBytes);
  const barWidth = 520;
  const barHeight = 34;
  const barX = 16;

  const videoFrac = Math.max(0, inspection.videoBytes / totalBytes);
  const audioFrac = Math.max(0, inspection.audioBytes / totalBytes);
  const subFrac = Math.max(0, inspection.subtitleBytes / totalBytes);
  const overheadFrac = Math.max(0, (inspection.overheadBytes + inspection.otherBytes) / totalBytes);

  const vW = videoFrac * barWidth;
  const aW = audioFrac * barWidth;
  const sW = subFrac * barWidth;
  const oW = Math.max(0, barWidth - vW - aW - sW);

  const segments: {
    key: SegmentKey;
    label: string;
    bytes: number;
    fraction: number;
    color: string;
    status: string;
  }[] = [
    {
      key: 'video',
      label: ui.legendVideo,
      bytes: inspection.videoBytes,
      fraction: videoFrac,
      color: '#2563eb',
      status: ui.keptStatus,
    },
    {
      key: 'audio',
      label: ui.legendAudio,
      bytes: inspection.audioBytes,
      fraction: audioFrac,
      color: '#dc2626',
      status: ui.removedStatus,
    },
    {
      key: 'subtitle',
      label: ui.legendSubtitle,
      bytes: inspection.subtitleBytes,
      fraction: subFrac,
      color: '#0d9488',
      status: ui.keptStatus,
    },
    {
      key: 'overhead',
      label: ui.legendOverhead,
      bytes: inspection.overheadBytes + inspection.otherBytes,
      fraction: overheadFrac,
      color: '#64748b',
      status: ui.keptStatus,
    },
  ];

  const activeSegment = selectedSegment
    ? segments.find((seg) => seg.key === selectedSegment) ?? null
    : null;

  const segOpacity = (key: SegmentKey) =>
    selectedSegment === null || selectedSegment === key ? 1 : 0.28;

  const sampleMethodLabel =
    inspection.sampleSizeMethod === 'stsz'
      ? ui.sampleMethodStsz
      : inspection.sampleSizeMethod === 'estimated'
        ? ui.sampleMethodEst
        : ui.sampleMethodNone;

  const resolutionText =
    inspection.width > 0 && inspection.height > 0
      ? `${inspection.width}×${inspection.height}`
      : ui.unknownRes;

  const fmtInt = (val: number) =>
    formatNumber(lang, Math.round(val), { maximumFractionDigits: 0 });

  return (
    <div className="stack" dir={dir}>
      <div className="panel row" style={{ alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        <IconShieldLock size={20} aria-hidden="true" style={{ color: '#0d9488', flexShrink: 0 }} />
        <div className="stack" style={{ gap: '0.15rem', flex: '1 1 220px' }}>
          <strong>{ui.privacyTitle}</strong>
          <span className="meta">{ui.privacyBody}</span>
        </div>
      </div>

      <div className="split">
        {/* Left column: source dropzone + live preview + browser export */}
        <div className="stack">
          <h2>{ui.sourceHeading}</h2>

          <div
            className="panel stack"
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            style={{
              borderStyle: 'dashed',
              borderWidth: '2px',
              borderColor: isDragging ? '#2563eb' : undefined,
              textAlign: 'center',
              padding: '1.25rem',
            }}
          >
            <IconUpload size={28} aria-hidden="true" style={{ margin: '0 auto', opacity: 0.8 }} />
            <strong>{ui.dropPrompt}</strong>
            <span className="meta">{ui.dropHint}</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".mp4,.mov,.m4v,.webm,.mkv,.avi,video/*"
              onChange={onFileChange}
              style={{ display: 'none' }}
              aria-label={ui.chooseFileBtn}
            />
            <div className="actions" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="btn primary"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={18} aria-hidden="true" />
                {ui.chooseFileBtn}
              </button>
              <button type="button" className="btn" onClick={resetToDemo}>
                <IconSparkles size={18} aria-hidden="true" />
                {inspection.isDemo ? ui.resetBtn : ui.loadDemoBtn}
              </button>
            </div>
          </div>

          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <span className="meta">
              {ui.fileLoadedLabel}: <strong style={{ direction: 'ltr', unicodeBidi: 'embed' }}>{inspection.fileName}</strong>
            </span>
            {inspection.isDemo && (
              <span className="meta" style={{ fontWeight: 600, color: '#0d9488' }}>
                {ui.demoBadge}
              </span>
            )}
            {sourceFile && !inspection.isDemo && (
              <button type="button" className="btn" onClick={resetToDemo}>
                <IconRefresh size={16} aria-hidden="true" />
                {ui.removeFileBtn}
              </button>
            )}
          </div>

          {inspection.isDemo && (
            <div className="row" style={{ gap: '0.5rem', alignItems: 'flex-start' }}>
              <IconInfoCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span className="meta">{ui.demoAudioNotice}</span>
            </div>
          )}

          {isHugeFileMode && (
            <div className="panel row" role="status" style={{ gap: '0.5rem', alignItems: 'flex-start' }}>
              <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, color: '#d97706' }} />
              <span className="meta">{ui.hugeFileNotice}</span>
            </div>
          )}

          {errorMsg && (
            <div
              className="panel row"
              role="alert"
              style={{ gap: '0.5rem', alignItems: 'flex-start', borderColor: '#dc2626' }}
            >
              <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, color: '#dc2626' }} />
              <span>{errorMsg}</span>
            </div>
          )}

          {!inspection.hasAudio && inspection.isIsoBmff && !errorMsg && (
            <div className="panel row" role="status" style={{ gap: '0.5rem', alignItems: 'flex-start' }}>
              <IconCircleCheck size={18} aria-hidden="true" style={{ flexShrink: 0, color: '#0d9488' }} />
              <span className="meta">{ui.errorAlreadyMuted}</span>
            </div>
          )}

          <div className="stack">
            <span className="meta" style={{ fontWeight: 600 }}>
              {ui.previewHeading}
            </span>
            {inspection.isDemo ? (
              <canvas
                ref={canvasRef}
                width={DEMO_VIDEO_WIDTH}
                height={DEMO_VIDEO_HEIGHT}
                style={{ width: '100%', height: 'auto', borderRadius: '0.5rem', display: 'block' }}
              />
            ) : (
              <>
                <video
                  ref={videoRef}
                  src={sourceUrl || undefined}
                  controls
                  muted
                  playsInline
                  onLoadedMetadata={onVideoMetadata}
                  onError={() => setErrorMsg(ui.errorVideoLoad)}
                  style={{ width: '100%', borderRadius: '0.5rem', background: '#0f172a', display: 'block' }}
                />
                <canvas ref={canvasRef} style={{ display: 'none' }} />
              </>
            )}
            <span className="meta">{ui.liveCanvasNotice}</span>
          </div>

          <div className="panel stack">
            <h2>{ui.engineHeading}</h2>
            <span className="meta">{ui.engineNote}</span>

            <div className="pair">
              <label>
                {ui.outputFormatLabel}
                <select
                  value={outputPref}
                  disabled={isRecording}
                  onChange={(e) => setOutputPref(e.target.value as OutputPreference)}
                >
                  <option value="auto">{ui.formatAuto}</option>
                  <option value="mp4">{ui.formatMp4}</option>
                  <option value="webm">{ui.formatWebm}</option>
                </select>
              </label>

              <label>
                {ui.qualityLabel}
                <select
                  value={qualityId}
                  disabled={isRecording}
                  onChange={(e) => setQualityId(e.target.value as QualityId)}
                >
                  {BITRATE_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {formatQualityLabel(preset.id, ui)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label>
              <span className="row" style={{ gap: '0.4rem', justifyContent: 'flex-start' }}>
                <IconAdjustments size={16} aria-hidden="true" />
                {ui.fpsLabel}
              </span>
              <select
                value={String(fps)}
                disabled={isRecording}
                onChange={(e) => setFps(Number(e.target.value))}
              >
                {FPS_PRESETS.map((rate) => (
                  <option key={rate} value={String(rate)}>
                    {ui.fpsOption.replace('{fps}', String(rate))}
                  </option>
                ))}
              </select>
            </label>

            <div className="actions">
              {!isRecording ? (
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => void startSilentExport()}
                >
                  <IconVolumeOff size={18} aria-hidden="true" />
                  {ui.startMuteBtn}
                </button>
              ) : (
                <button type="button" className="btn primary" onClick={stopActiveRecording}>
                  <IconPlayerStop size={18} aria-hidden="true" />
                  {ui.stopSaveBtn}
                </button>
              )}
              <button type="button" className="btn" onClick={resetToDemo}>
                <IconRefresh size={18} aria-hidden="true" />
                {ui.resetBtn}
              </button>
            </div>

            {isRecording && (
              <div className="stack" aria-live="polite">
                <div className="row">
                  <span>{ui.recordingLabel}</span>
                  <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {`${formatTimecode(elapsedSec)} / ${formatTimecode(
                      inspection.isDemo ? DEMO_DURATION_SECONDS : videoDuration,
                    )} · ${formatPercent(lang, progress)}`}
                  </strong>
                </div>
                <progress
                  aria-label={ui.progressLabel}
                  max={100}
                  value={Math.round(progress * 100)}
                  style={{ width: '100%' }}
                />
                <span className="meta">{ui.recordingHint}</span>
              </div>
            )}

            {exportResult && (
              <div className="panel stack" aria-live="polite" style={{ borderColor: '#0d9488' }}>
                <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
                  <IconCircleCheck size={20} aria-hidden="true" style={{ color: '#0d9488' }} />
                  <h3>{ui.readyHeading}</h3>
                </div>
                <span className="meta">{ui.readySummary}</span>
                <div className="stack">
                  <div className="row">
                    <span>{ui.outputSizeLabel}</span>
                    <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {formatBytes(lang, exportResult.sizeBytes)}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.codecUsedLabel}</span>
                    <strong style={{ direction: 'ltr' }}>{exportResult.mimeType}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.zeroAudioConfirmed}</span>
                    <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {String(exportResult.audioTrackCount)}
                    </strong>
                  </div>
                </div>
                <video
                  src={exportResult.url}
                  controls
                  muted
                  playsInline
                  style={{ width: '100%', borderRadius: '0.5rem', background: '#0f172a' }}
                />
                <div className="actions">
                  <a
                    className="btn primary"
                    href={exportResult.url}
                    download={exportResult.fileName}
                  >
                    <IconDownload size={18} aria-hidden="true" />
                    {ui.downloadMutedBtn}
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right column: container inspector + interactive track map + tables + CLI */}
        <div className="panel stack">
          <h2>{ui.inspectorHeading}</h2>

          <div className="stack" aria-live="polite">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span>{ui.savingsLabel}</span>
              <span
                className="meta"
                style={{
                  fontWeight: 600,
                  color: inspection.hasAudio ? '#dc2626' : '#0d9488',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                }}
              >
                {inspection.hasAudio ? (
                  <>
                    <IconVolume size={15} aria-hidden="true" />
                    {ui.audioDetectedBadge}
                  </>
                ) : (
                  <>
                    <IconVolumeOff size={15} aria-hidden="true" />
                    {ui.noAudioBadge}
                  </>
                )}
              </span>
            </div>

            <span className="stat" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
              {formatBytes(lang, inspection.audioBytes)}
            </span>

            <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
              {`${formatPercent(lang, inspection.audioSavingsPercent)} · ${sampleMethodLabel}`}
            </span>
          </div>

          <div className="stack">
            <div className="row">
              <span>{ui.originalSizeLabel}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {`${formatBytes(lang, inspection.fileSizeBytes)} (${fmtInt(inspection.fileSizeBytes)} ${ui.unitBytes})`}
              </strong>
            </div>
            <div className="row">
              <span>{ui.mutedSizeLabel}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {`${formatBytes(lang, inspection.estimatedMutedBytes)} (${fmtInt(inspection.estimatedMutedBytes)} ${ui.unitBytes})`}
              </strong>
            </div>
            <div className="row">
              <span>{ui.containerLabel}</span>
              <strong>{formatContainerLabel(inspection.format, ui)}</strong>
            </div>
            <div className="row">
              <span>{ui.brandLabel}</span>
              <strong style={{ direction: 'ltr' }}>{inspection.majorBrand}</strong>
            </div>
            <div className="row">
              <span>{ui.durationLabel}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {formatTimecode(inspection.durationSeconds)}
              </strong>
            </div>
            <div className="row">
              <span>{ui.resolutionLabel}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {resolutionText}
              </strong>
            </div>
            <div className="row">
              <span>{ui.bitrateLabel}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {formatTrackBitrateKbps(inspection.totalBitrateKbps)}
              </strong>
            </div>
            {inspection.isIsoBmff && (
              <div className="row">
                <span>{ui.boxesCountLabel}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {fmtInt(inspection.totalBoxes)}
                </strong>
              </div>
            )}
          </div>

          {/* Interactive Track Map SVG */}
          <div className="stack">
            <h3>{ui.trackMapHeading}</h3>
            <span className="meta">{ui.trackMapHint}</span>

            <svg
              viewBox="0 0 552 152"
              width="100%"
              role="img"
              aria-label={ui.trackMapAria}
              style={{
                maxWidth: '100%',
                height: 'auto',
                display: 'block',
                direction: 'ltr',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {/* Before bar */}
              <text
                x={barX}
                y={20}
                fontSize={12}
                fontWeight={600}
                fill="currentColor"
                style={{ direction: 'ltr' }}
              >
                {ui.barBefore}
              </text>
              <text
                x={barX + barWidth}
                y={20}
                fontSize={12}
                textAnchor="end"
                fill="currentColor"
                opacity={0.75}
                style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
              >
                {formatBytes(lang, inspection.fileSizeBytes)}
              </text>

              <rect
                x={barX}
                y={28}
                width={barWidth}
                height={barHeight}
                rx={6}
                fill="rgba(148, 163, 184, 0.18)"
              />
              {vW > 0 && (
                <rect
                  x={barX}
                  y={28}
                  width={vW}
                  height={barHeight}
                  rx={4}
                  fill="#2563eb"
                  opacity={segOpacity('video')}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedSegment((s) => (s === 'video' ? null : 'video'))}
                />
              )}
              {aW > 0 && (
                <rect
                  x={barX + vW}
                  y={28}
                  width={Math.max(aW, 2)}
                  height={barHeight}
                  fill="#dc2626"
                  opacity={segOpacity('audio')}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedSegment((s) => (s === 'audio' ? null : 'audio'))}
                />
              )}
              {sW > 0 && (
                <rect
                  x={barX + vW + aW}
                  y={28}
                  width={Math.max(sW, 1)}
                  height={barHeight}
                  fill="#0d9488"
                  opacity={segOpacity('subtitle')}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedSegment((s) => (s === 'subtitle' ? null : 'subtitle'))}
                />
              )}
              {oW > 0 && (
                <rect
                  x={barX + vW + aW + sW}
                  y={28}
                  width={oW}
                  height={barHeight}
                  rx={3}
                  fill="#64748b"
                  opacity={segOpacity('overhead')}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedSegment((s) => (s === 'overhead' ? null : 'overhead'))}
                />
              )}

              {/* After bar */}
              <text
                x={barX}
                y={96}
                fontSize={12}
                fontWeight={600}
                fill="currentColor"
                style={{ direction: 'ltr' }}
              >
                {ui.barAfter}
              </text>
              <text
                x={barX + barWidth}
                y={96}
                fontSize={12}
                textAnchor="end"
                fill="currentColor"
                opacity={0.75}
                style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
              >
                {formatBytes(lang, inspection.estimatedMutedBytes)}
              </text>

              <rect
                x={barX}
                y={104}
                width={barWidth}
                height={barHeight}
                rx={6}
                fill="none"
                stroke="#dc2626"
                strokeWidth={1.5}
                strokeDasharray="6 4"
                opacity={0.55}
              />
              {vW > 0 && (
                <rect
                  x={barX}
                  y={104}
                  width={vW}
                  height={barHeight}
                  rx={4}
                  fill="#2563eb"
                  opacity={segOpacity('video')}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedSegment((s) => (s === 'video' ? null : 'video'))}
                />
              )}
              {sW > 0 && (
                <rect
                  x={barX + vW}
                  y={104}
                  width={Math.max(sW, 1)}
                  height={barHeight}
                  fill="#0d9488"
                  opacity={segOpacity('subtitle')}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedSegment((s) => (s === 'subtitle' ? null : 'subtitle'))}
                />
              )}
              {oW > 0 && (
                <rect
                  x={barX + vW + sW}
                  y={104}
                  width={oW}
                  height={barHeight}
                  rx={3}
                  fill="#64748b"
                  opacity={segOpacity('overhead')}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedSegment((s) => (s === 'overhead' ? null : 'overhead'))}
                />
              )}
            </svg>

            <div className="actions" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
              {segments.map((seg) => (
                <button
                  key={seg.key}
                  type="button"
                  className="btn"
                  aria-pressed={selectedSegment === seg.key}
                  onClick={() => setSelectedSegment((cur) => (cur === seg.key ? null : seg.key))}
                  style={{
                    fontSize: '0.8rem',
                    padding: '0.3rem 0.6rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '2px',
                      background: seg.color,
                      display: 'inline-block',
                    }}
                  />
                  {seg.label}
                </button>
              ))}
            </div>

            {activeSegment && (
              <div className="row" aria-live="polite">
                <span>
                  {ui.selectedSegmentLabel}: <strong>{activeSegment.label}</strong> ({activeSegment.status})
                </span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {`${formatBytes(lang, activeSegment.bytes)} · ${formatPercent(lang, activeSegment.fraction)}`}
                </strong>
              </div>
            )}
          </div>

          {/* Tracks table */}
          <div className="stack">
            <h3>{ui.tracksHeading}</h3>
            {inspection.tracks.length === 0 ? (
              <span className="meta">{ui.noTracks}</span>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colTrack}</th>
                      <th>{ui.colType}</th>
                      <th>{ui.colCodec}</th>
                      <th>{ui.colDetails}</th>
                      <th>{ui.colBitrate}</th>
                      <th>{ui.colSize}</th>
                      <th>{ui.colAction}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inspection.tracks.map((track) => {
                      const isAudio = track.kind === 'audio';
                      const specs =
                        track.kind === 'video' && track.width > 0 && track.height > 0
                          ? `${track.width}×${track.height}`
                          : track.kind === 'audio' && track.sampleRateHz > 0
                            ? `${fmtInt(track.sampleRateHz)} ${ui.unitHz}${
                                track.channelCount > 0 ? ` · ${track.channelCount} ${ui.unitCh}` : ''
                              }`
                            : '—';
                      return (
                        <tr key={track.id}>
                          <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                            {`#${track.id}`}
                          </td>
                          <td>{formatTrackKindLabel(track.kind, ui)}</td>
                          <td style={{ direction: 'ltr' }}>{track.codecLabel}</td>
                          <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                            {specs}
                          </td>
                          <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                            {formatTrackBitrateKbps(track.estimatedBitrateKbps)}
                          </td>
                          <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                            {`${formatBytes(lang, track.estimatedBytes)} (${formatPercent(
                              lang,
                              track.sharePercent / 100,
                            )})`}
                          </td>
                          <td>
                            <strong style={{ color: isAudio ? '#dc2626' : '#0d9488' }}>
                              {isAudio ? ui.actionRemove : ui.actionKeep}
                            </strong>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* ISOBMFF Top-level boxes */}
          {inspection.topBoxes.length > 0 && (
            <div className="stack">
              <h3>{ui.topBoxesHeading}</h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colBoxType}</th>
                      <th>{ui.colBoxOffset}</th>
                      <th>{ui.colBoxSize}</th>
                      <th>{ui.colBoxChildren}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inspection.topBoxes.slice(0, 12).map((box) => (
                      <tr key={`${box.type}-${box.offset}`}>
                        <td style={{ direction: 'ltr' }}>
                          <code className="output">{box.type}</code>{' '}
                          {box.isExtended && (
                            <span className="meta" style={{ fontWeight: 600 }}>
                              {ui.extended64Badge}
                            </span>
                          )}
                        </td>
                        <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                          {fmtInt(box.offset)}
                        </td>
                        <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                          {formatBytes(lang, box.size)}
                        </td>
                        <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                          {box.childCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Lossless CLI Commands */}
          <div className="stack">
            <div className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start' }}>
              <IconTerminal2 size={20} aria-hidden="true" />
              <h3>{ui.cliHeading}</h3>
            </div>
            <span className="meta">{ui.cliNote}</span>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={fastStart}
                  onChange={(e) => setFastStart(e.target.checked)}
                />
                <span>{ui.optFastStart}</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={stripMeta}
                  onChange={(e) => setStripMeta(e.target.checked)}
                />
                <span>{ui.optStripMeta}</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={stripSubs}
                  onChange={(e) => setStripSubs(e.target.checked)}
                />
                <span>{ui.optStripSubs}</span>
              </label>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <strong>{ui.cliFfmpegTitle}</strong>
              <pre
                className="output"
                dir="ltr"
                style={{ overflowX: 'auto', margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}
              >
                <code>{ffmpegCmd}</code>
              </pre>
              <div className="actions">
                <Copy text={ffmpegCmd} common={common}>
                  {ui.copyCmdBtn}
                </Copy>
              </div>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <strong>{ui.cliFfmpegStrictTitle}</strong>
              <pre
                className="output"
                dir="ltr"
                style={{ overflowX: 'auto', margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}
              >
                <code>{ffmpegStrictCmd}</code>
              </pre>
              <div className="actions">
                <Copy text={ffmpegStrictCmd} common={common}>
                  {ui.copyCmdBtn}
                </Copy>
              </div>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <strong>{ui.cliMkvmergeTitle}</strong>
              <pre
                className="output"
                dir="ltr"
                style={{ overflowX: 'auto', margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}
              >
                <code>{mkvmergeCmd}</code>
              </pre>
              <div className="actions">
                <Copy text={mkvmergeCmd} common={common}>
                  {ui.copyCmdBtn}
                </Copy>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
