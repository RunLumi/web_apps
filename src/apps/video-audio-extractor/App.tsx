import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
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
  DEMO_DURATION_SECONDS,
  DEMO_SAMPLE_RATE,
  MAX_INSPECT_BUFFER_BYTES,
  NORMALIZE_TARGET_DBFS,
  SAMPLE_RATE_OPTIONS,
  WAVEFORM_BARS,
  analyzeAudioLevels,
  buildDemoVideoReport,
  buildExtractedFileName,
  buildFfmpegDemuxCommand,
  buildFfmpegTranscodeCommand,
  calculateFormatEstimates,
  formatBitrateKbps,
  formatDbfs,
  formatTimecode,
  generateDemoAudioChannels,
  generateWaveformPeaks,
  inspectMediaAudioTracks,
  pickSupportedAudioRecorderMime,
  processAndEncodeWav,
  readBoxHeader,
  type AudioLevelStats,
  type CliTranscodeFormat,
  type ContainerFormat,
  type InspectionErrorCode,
  type MediaAudioReport,
  type OutputAudioFormat,
  type SizeEstimateId,
  type TrackKind,
} from './extractAudio';

type SegmentKey = 'video' | 'audio' | 'subtitle' | 'overhead';

type AudioSourceBuffer = {
  channels: Float32Array[];
  sampleRate: number;
  durationSeconds: number;
};

type ExportResult = {
  url: string;
  sizeBytes: number;
  mimeType: string;
  fileName: string;
  durationSeconds: number;
  sampleRate: number;
  channelCount: number;
  peakDbfs: number;
  rmsDbfs: number;
};

type RecorderRunState = {
  recorder: MediaRecorder | null;
  ctx: AudioContext | null;
  source: AudioBufferSourceNode | null;
  timerId: number;
  stopped: boolean;
};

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

function formatEstimateLabel(id: SizeEstimateId, ui: Record<string, string>): string {
  switch (id) {
    case 'wav16':
      return ui.estWav16;
    case 'wav24':
      return ui.estWav24;
    case 'mp3_128':
      return ui.estMp3128;
    case 'mp3_192':
      return ui.estMp3192;
    case 'mp3_320':
      return ui.estMp3320;
    case 'm4a_128':
      return ui.estM4a128;
    case 'm4a_256':
      return ui.estM4a256;
    case 'opus_96':
      return ui.estOpus96;
    case 'opus_160':
      return ui.estOpus160;
  }
}

async function scanLargeIsoFileHeaders(file: File): Promise<MediaAudioReport | null> {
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
  const lengthList: number[] = chunks.map((c) => c.byteLength);
  const totalLen = lengthList.reduce((acc, n) => acc + n, 0);
  const merged = new Uint8Array(totalLen);
  let pos = 0;
  for (const chunk of chunks) {
    merged.set(chunk, pos);
    pos += chunk.byteLength;
  }
  const result = inspectMediaAudioTracks(merged, {
    fileName: file.name,
    totalFileSize: file.size,
  });
  return result.ok ? result.value : null;
}

async function decodeFileAudio(buffer: ArrayBuffer): Promise<AudioSourceBuffer> {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('unsupported');
  }
  const ctx = new AudioCtx();
  try {
    const copy = buffer.slice(0);
    const decoded = await ctx.decodeAudioData(copy);
    const channels: Float32Array[] = [];
    for (let c = 0; c < decoded.numberOfChannels; c += 1) {
      channels.push(decoded.getChannelData(c).slice());
    }
    return {
      channels,
      sampleRate: decoded.sampleRate,
      durationSeconds: decoded.duration,
    };
  } finally {
    try {
      await ctx.close();
    } catch {
      // Ignore close error
    }
  }
}

function buildStaticDemoWaveform(barCount: number): number[] {
  const peaks: number[] = [];
  for (let i = 0; i < barCount; i += 1) {
    const pos = i / Math.max(1, barCount - 1);
    const beat = Math.abs(Math.sin(pos * Math.PI * 16));
    const phrase = 0.45 + 0.45 * Math.sin(pos * Math.PI * 4 + 0.4);
    const edge = Math.min(1, Math.min(pos, 1 - pos) * 18);
    peaks.push(Math.max(0.08, Math.min(0.96, (0.28 + 0.56 * beat * phrase) * edge)));
  }
  return peaks;
}

const INITIAL_DEMO_WAVEFORM = buildStaticDemoWaveform(WAVEFORM_BARS);

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const [report, setReport] = useState<MediaAudioReport>(() => buildDemoVideoReport());
  const [audioSource, setAudioSource] = useState<AudioSourceBuffer | null>(null);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isDecoding, setIsDecoding] = useState<boolean>(false);
  const [isHugeFileMode, setIsHugeFileMode] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [decodeWarning, setDecodeWarning] = useState<string>('');

  // Trim & processing controls
  const [startSec, setStartSec] = useState<number>(0);
  const [endSec, setEndSec] = useState<number>(DEMO_DURATION_SECONDS);
  const [outputFormat, setOutputFormat] = useState<OutputAudioFormat>('wav16');
  const [targetSampleRate, setTargetSampleRate] = useState<number>(DEMO_SAMPLE_RATE);
  const [mono, setMono] = useState<boolean>(false);
  const [normalize, setNormalize] = useState<boolean>(true);
  const [fadeInSec, setFadeInSec] = useState<number>(0.1);
  const [fadeOutSec, setFadeOutSec] = useState<number>(0.3);

  // Encoding & export state
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);

  // Track map & CLI state
  const [selectedSegment, setSelectedSegment] = useState<SegmentKey | null>(null);
  const [cliFormat, setCliFormat] = useState<CliTranscodeFormat>('mp3-192');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const exportUrlRef = useRef<string>('');
  const runStateRef = useRef<RecorderRunState>({
    recorder: null,
    ctx: null,
    source: null,
    timerId: 0,
    stopped: false,
  });

  useEffect(() => {
    exportUrlRef.current = exportResult?.url ?? '';
  }, [exportResult]);

  const stopActiveRecorder = useCallback(() => {
    const rs = runStateRef.current;
    rs.stopped = true;
    if (rs.timerId) {
      window.clearInterval(rs.timerId);
      rs.timerId = 0;
    }
    if (rs.source) {
      try {
        rs.source.stop();
      } catch {
        // Ignore already stopped
      }
      rs.source = null;
    }
    if (rs.recorder && rs.recorder.state !== 'inactive') {
      try {
        rs.recorder.stop();
      } catch {
        // Ignore already stopped
      }
    }
    if (rs.ctx) {
      void rs.ctx.close().catch(() => {});
      rs.ctx = null;
    }
  }, []);

  // Load synthetic demo audio buffer client-side after mount (keeps SSR lean)
  useEffect(() => {
    const channels = generateDemoAudioChannels(DEMO_SAMPLE_RATE, DEMO_DURATION_SECONDS);
    setAudioSource({
      channels,
      sampleRate: DEMO_SAMPLE_RATE,
      durationSeconds: DEMO_DURATION_SECONDS,
    });
    return () => {
      stopActiveRecorder();
      if (exportUrlRef.current) URL.revokeObjectURL(exportUrlRef.current);
    };
  }, [stopActiveRecorder]);

  const clearExport = useCallback(() => {
    setExportResult((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  const loadDemo = useCallback(() => {
    stopActiveRecorder();
    setIsExporting(false);
    setExportProgress(0);
    setErrorMsg('');
    setDecodeWarning('');
    setIsHugeFileMode(false);
    setSelectedSegment(null);
    setSourceFile(null);
    clearExport();

    const demoReport = buildDemoVideoReport();
    setReport(demoReport);
    const channels = generateDemoAudioChannels(DEMO_SAMPLE_RATE, DEMO_DURATION_SECONDS);
    setAudioSource({
      channels,
      sampleRate: DEMO_SAMPLE_RATE,
      durationSeconds: DEMO_DURATION_SECONDS,
    });
    setStartSec(0);
    setEndSec(DEMO_DURATION_SECONDS);
    setTargetSampleRate(DEMO_SAMPLE_RATE);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [clearExport, stopActiveRecorder]);

  const handleFile = useCallback(
    async (file: File) => {
      stopActiveRecorder();
      setIsExporting(false);
      setExportProgress(0);
      setErrorMsg('');
      setDecodeWarning('');
      setSelectedSegment(null);
      clearExport();

      if (file.size === 0) {
        setErrorMsg(ui.errorEmptyFile);
        return;
      }

      setSourceFile(file);

      try {
        if (file.size > MAX_INSPECT_BUFFER_BYTES) {
          setIsHugeFileMode(true);
          setAudioSource(null);
          const scanned = await scanLargeIsoFileHeaders(file);
          if (scanned) {
            setReport(scanned);
            setStartSec(0);
            setEndSec(scanned.durationSeconds > 0 ? scanned.durationSeconds : 0);
          } else {
            const headBuf = await file.slice(0, Math.min(file.size, 2 * 1024 * 1024)).arrayBuffer();
            const res = inspectMediaAudioTracks(new Uint8Array(headBuf), {
              fileName: file.name,
              totalFileSize: file.size,
            });
            if (res.ok) {
              setReport(res.value);
              setStartSec(0);
              setEndSec(res.value.durationSeconds > 0 ? res.value.durationSeconds : 0);
            } else {
              setErrorMsg(formatErrorLabel(res.error, ui));
            }
          }
          setDecodeWarning(ui.hugeFileNotice);
          return;
        }

        setIsHugeFileMode(false);
        const buffer = await file.arrayBuffer();
        const inspected = inspectMediaAudioTracks(new Uint8Array(buffer), {
          fileName: file.name,
          totalFileSize: file.size,
        });
        if (!inspected.ok) {
          setErrorMsg(formatErrorLabel(inspected.error, ui));
          setAudioSource(null);
          return;
        }
        setReport(inspected.value);

        setIsDecoding(true);
        try {
          const decoded = await decodeFileAudio(buffer);
          setAudioSource(decoded);
          setStartSec(0);
          setEndSec(decoded.durationSeconds);
          setReport((prev) => {
            if (prev.durationSeconds > 0) return prev;
            const totalBr =
              decoded.durationSeconds > 0
                ? (prev.fileSizeBytes * 8) / decoded.durationSeconds / 1000
                : prev.totalBitrateKbps;
            return {
              ...prev,
              durationSeconds: decoded.durationSeconds,
              totalBitrateKbps: totalBr,
              hasAudio: true,
              primaryAudioSampleRate: prev.primaryAudioSampleRate || decoded.sampleRate,
              primaryAudioChannels: prev.primaryAudioChannels || decoded.channels.length,
            };
          });
        } catch {
          setAudioSource(null);
          setDecodeWarning(ui.errorAudioDecode);
          setStartSec(0);
          setEndSec(inspected.value.durationSeconds > 0 ? inspected.value.durationSeconds : 0);
        } finally {
          setIsDecoding(false);
        }
      } catch {
        setIsDecoding(false);
        setErrorMsg(ui.errorParseError);
      }
    },
    [clearExport, stopActiveRecorder, ui],
  );

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handleFile(file);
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
    if (file) void handleFile(file);
  };

  const totalDuration = audioSource?.durationSeconds ?? report.durationSeconds;
  const clampedStart = Math.max(0, Math.min(totalDuration, startSec));
  const clampedEnd = Math.max(clampedStart, Math.min(totalDuration, endSec));
  const selectedDuration = Math.max(0, clampedEnd - clampedStart);

  const fullWaveform = useMemo(() => {
    if (!audioSource) return report.isDemo ? INITIAL_DEMO_WAVEFORM : [];
    return generateWaveformPeaks(audioSource.channels, WAVEFORM_BARS);
  }, [audioSource, report.isDemo]);

  const audioStats: AudioLevelStats | null = useMemo(() => {
    if (!audioSource) return null;
    return analyzeAudioLevels(audioSource.channels);
  }, [audioSource]);

  const outChannelCount = mono
    ? 1
    : Math.min(2, audioSource?.channels.length ?? (report.primaryAudioChannels || 2));

  const sizeEstimates = useMemo(() => {
    return calculateFormatEstimates(
      report.fileSizeBytes,
      selectedDuration > 0 ? selectedDuration : totalDuration,
      outChannelCount,
      targetSampleRate,
    );
  }, [report.fileSizeBytes, selectedDuration, totalDuration, outChannelCount, targetSampleRate]);

  const selectedWavEstimate = useMemo(() => {
    const targetId = outputFormat === 'wav24' ? 'wav24' : 'wav16';
    return sizeEstimates.find((e) => e.id === targetId) ?? sizeEstimates[0];
  }, [sizeEstimates, outputFormat]);

  const startExtraction = useCallback(() => {
    setErrorMsg('');
    clearExport();
    if (!audioSource || audioSource.channels.length === 0) {
      setErrorMsg(ui.errorNoAudioDecoded);
      return;
    }
    if (selectedDuration <= 0.01) {
      setErrorMsg(ui.errorRangeTooShort);
      return;
    }

    const bitDepth: 16 | 24 = outputFormat === 'wav24' ? 24 : 16;
    const processed = processAndEncodeWav(audioSource.channels, audioSource.sampleRate, {
      startSec: clampedStart,
      endSec: clampedEnd,
      targetSampleRate,
      mono,
      normalize,
      targetDbfs: NORMALIZE_TARGET_DBFS,
      fadeInSec,
      fadeOutSec,
      bitDepth,
    });

    if (outputFormat === 'wav16' || outputFormat === 'wav24') {
      const blob = new Blob([processed.wavBytes], { type: 'audio/wav' });
      const url = URL.createObjectURL(blob);
      const outName = buildExtractedFileName(report.fileName, 'wav');
      setExportProgress(1);
      setExportResult({
        url,
        sizeBytes: blob.size,
        mimeType: bitDepth === 24 ? 'audio/wav (24-bit PCM)' : 'audio/wav (16-bit PCM)',
        fileName: outName,
        durationSeconds: processed.durationSeconds,
        sampleRate: processed.sampleRate,
        channelCount: processed.channels.length,
        peakDbfs: processed.processedStats.peakDbfs,
        rmsDbfs: processed.processedStats.rmsDbfs,
      });
      return;
    }

    // Native browser MediaRecorder export for WebM/Opus or M4A/AAC
    if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
      setErrorMsg(ui.errorRecorderUnsupported);
      return;
    }
    const chosen = pickSupportedAudioRecorderMime(
      (mime) => MediaRecorder.isTypeSupported(mime),
      outputFormat,
    );
    if (!chosen) {
      setErrorMsg(ui.errorRecorderUnsupported);
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      setErrorMsg(ui.errorRecorderUnsupported);
      return;
    }

    let ctx: AudioContext;
    try {
      ctx = new AudioCtx({ sampleRate: processed.sampleRate });
    } catch {
      ctx = new AudioCtx();
    }

    const chCount = processed.channels.length;
    const frameCount = processed.channels[0]?.length ?? 0;
    const audioBuf = ctx.createBuffer(chCount, frameCount, processed.sampleRate);
    for (let c = 0; c < chCount; c += 1) {
      audioBuf.getChannelData(c).set(processed.channels[c]);
    }

    const dest = ctx.createMediaStreamDestination();
    const srcNode = ctx.createBufferSource();
    srcNode.buffer = audioBuf;
    srcNode.connect(dest);

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(dest.stream, { mimeType: chosen.mimeType });
    } catch {
      try {
        recorder = new MediaRecorder(dest.stream);
      } catch {
        setErrorMsg(ui.errorRecorderUnsupported);
        void ctx.close().catch(() => {});
        return;
      }
    }

    const chunks: Blob[] = [];
    const rs: RecorderRunState = {
      recorder,
      ctx,
      source: srcNode,
      timerId: 0,
      stopped: false,
    };
    runStateRef.current = rs;

    const startWallMs = performance.now();
    const totalMs = Math.max(200, processed.durationSeconds * 1000);

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onerror = () => {
      if (rs.timerId) window.clearInterval(rs.timerId);
      rs.timerId = 0;
      setIsExporting(false);
      setErrorMsg(ui.errorRecordFailed);
      void ctx.close().catch(() => {});
    };
    recorder.onstop = () => {
      if (rs.timerId) window.clearInterval(rs.timerId);
      rs.timerId = 0;
      setIsExporting(false);
      void ctx.close().catch(() => {});
      if (chunks.length === 0) {
        setErrorMsg(ui.errorRecordFailed);
        return;
      }
      const blob = new Blob(chunks, { type: chosen.mimeType });
      const url = URL.createObjectURL(blob);
      const outName = buildExtractedFileName(report.fileName, chosen.ext);
      setExportProgress(1);
      setExportResult({
        url,
        sizeBytes: blob.size,
        mimeType: chosen.mimeType,
        fileName: outName,
        durationSeconds: processed.durationSeconds,
        sampleRate: processed.sampleRate,
        channelCount: chCount,
        peakDbfs: processed.processedStats.peakDbfs,
        rmsDbfs: processed.processedStats.rmsDbfs,
      });
    };

    srcNode.onended = () => {
      if (!rs.stopped && recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // Ignore stop race
        }
      }
    };

    setIsExporting(true);
    setExportProgress(0);
    recorder.start(150);
    srcNode.start();
    rs.timerId = window.setInterval(() => {
      const elapsed = performance.now() - startWallMs;
      setExportProgress(Math.min(0.99, elapsed / totalMs));
    }, 100);
  }, [
    audioSource,
    clampedEnd,
    clampedStart,
    clearExport,
    fadeInSec,
    fadeOutSec,
    mono,
    normalize,
    outputFormat,
    report.fileName,
    selectedDuration,
    targetSampleRate,
    ui,
  ]);

  // --- Track Map proportions ---
  const totalBytes = Math.max(1, report.fileSizeBytes);
  const barWidth = 520;
  const barHeight = 34;
  const barX = 16;

  const videoFrac = Math.max(0, report.videoBytes / totalBytes);
  const audioFrac = Math.max(0, report.audioBytes / totalBytes);
  const subFrac = Math.max(0, report.subtitleBytes / totalBytes);
  const overheadFrac = Math.max(0, (report.overheadBytes + report.otherBytes) / totalBytes);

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
      bytes: report.videoBytes,
      fraction: videoFrac,
      color: '#64748b',
      status: ui.droppedStatus,
    },
    {
      key: 'audio',
      label: ui.legendAudio,
      bytes: report.audioBytes,
      fraction: audioFrac,
      color: '#0d9488',
      status: ui.extractedStatus,
    },
    {
      key: 'subtitle',
      label: ui.legendSubtitle,
      bytes: report.subtitleBytes,
      fraction: subFrac,
      color: '#6366f1',
      status: ui.droppedStatus,
    },
    {
      key: 'overhead',
      label: ui.legendOverhead,
      bytes: report.overheadBytes + report.otherBytes,
      fraction: overheadFrac,
      color: '#94a3b8',
      status: ui.droppedStatus,
    },
  ];

  const activeSegment = selectedSegment
    ? segments.find((s) => s.key === selectedSegment) ?? null
    : null;

  const segOpacity = (key: SegmentKey) =>
    selectedSegment === null || selectedSegment === key ? 1 : 0.25;

  // --- Waveform SVG dimensions ---
  const wfWidth = 560;
  const wfHeight = 128;
  const wfPadX = 12;
  const wfPlotW = wfWidth - wfPadX * 2;
  const wfCenterY = wfHeight / 2;
  const startFrac = totalDuration > 0 ? clampedStart / totalDuration : 0;
  const endFrac = totalDuration > 0 ? clampedEnd / totalDuration : 1;
  const selStartX = wfPadX + startFrac * wfPlotW;
  const selEndX = wfPadX + endFrac * wfPlotW;

  // --- Copyable CLI commands ---
  const trimObj = {
    startSec: clampedStart,
    endSec: clampedEnd,
    totalDurationSec: totalDuration,
  };
  const demuxCmd = buildFfmpegDemuxCommand(report.fileName, report.primaryAudioCodec, trimObj);
  const transcodeCmd = buildFfmpegTranscodeCommand(report.fileName, cliFormat, {
    mono,
    sampleRate: targetSampleRate,
    normalize,
    trim: trimObj,
  });

  const fmtInt = (val: number) =>
    formatNumber(lang, Math.round(val), { maximumFractionDigits: 0 });

  const sampleMethodLabel =
    report.sampleSizeMethod === 'stsz'
      ? ui.sampleMethodStsz
      : report.sampleSizeMethod === 'estimated'
        ? ui.sampleMethodEst
        : ui.sampleMethodNone;

  const heroSavingsFraction = exportResult
    ? 1 - exportResult.sizeBytes / totalBytes
    : selectedWavEstimate
      ? selectedWavEstimate.savingsFraction
      : 0;
  const heroSizeBytes = exportResult
    ? exportResult.sizeBytes
    : selectedWavEstimate
      ? selectedWavEstimate.bytes
      : report.audioBytes;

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
        {/* Left column: dropzone + waveform trimmer + export engine */}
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
              borderColor: isDragging ? '#0d9488' : undefined,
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
              <button type="button" className="btn" onClick={loadDemo}>
                <IconSparkles size={18} aria-hidden="true" />
                {report.isDemo ? ui.resetBtn : ui.loadDemoBtn}
              </button>
            </div>
          </div>

          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <span className="meta">
              {ui.fileLoadedLabel}:{' '}
              <strong style={{ direction: 'ltr', unicodeBidi: 'embed' }}>{report.fileName}</strong>
            </span>
            {report.isDemo && (
              <span className="meta" style={{ fontWeight: 600, color: '#0d9488' }}>
                {ui.demoBadge}
              </span>
            )}
            {sourceFile && !report.isDemo && (
              <button type="button" className="btn" onClick={loadDemo}>
                <IconRefresh size={16} aria-hidden="true" />
                {ui.removeFileBtn}
              </button>
            )}
          </div>

          {report.isDemo && (
            <div className="row" style={{ gap: '0.5rem', alignItems: 'flex-start' }}>
              <IconInfoCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span className="meta">{ui.demoAudioNotice}</span>
            </div>
          )}

          {isDecoding && (
            <div className="panel row" role="status" style={{ gap: '0.5rem' }}>
              <IconAdjustments size={18} aria-hidden="true" />
              <span>{ui.decodingNotice}</span>
            </div>
          )}

          {isHugeFileMode && (
            <div className="panel row" role="status" style={{ gap: '0.5rem', alignItems: 'flex-start' }}>
              <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, color: '#d97706' }} />
              <span className="meta">{ui.hugeFileNotice}</span>
            </div>
          )}

          {decodeWarning && !isHugeFileMode && (
            <div className="panel row" role="status" style={{ gap: '0.5rem', alignItems: 'flex-start' }}>
              <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, color: '#d97706' }} />
              <span className="meta">{decodeWarning}</span>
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

          {/* Interactive Waveform Range Studio */}
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3>{ui.waveformHeading}</h3>
              <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {`${formatTimecode(clampedStart)} → ${formatTimecode(clampedEnd)} (${selectedDuration.toFixed(1)}s)`}
              </span>
            </div>

            {fullWaveform.length > 0 ? (
              <svg
                viewBox={`0 0 ${wfWidth} ${wfHeight}`}
                width="100%"
                role="img"
                aria-label={ui.waveformAria}
                style={{
                  maxWidth: '100%',
                  height: 'auto',
                  display: 'block',
                  direction: 'ltr',
                  fontVariantNumeric: 'tabular-nums',
                  background: 'rgba(15, 23, 42, 0.06)',
                  borderRadius: '0.5rem',
                }}
              >
                {/* Selected window highlight */}
                <rect
                  x={selStartX}
                  y={6}
                  width={Math.max(1, selEndX - selStartX)}
                  height={wfHeight - 12}
                  rx={4}
                  fill="rgba(13, 148, 136, 0.14)"
                />
                {/* Center baseline */}
                <line
                  x1={wfPadX}
                  y1={wfCenterY}
                  x2={wfPadX + wfPlotW}
                  y2={wfCenterY}
                  stroke="rgba(148, 163, 184, 0.45)"
                  strokeWidth={1}
                />
                {/* Waveform bars */}
                {fullWaveform.map((amp, i) => {
                  const slotW = wfPlotW / fullWaveform.length;
                  const bx = wfPadX + i * slotW + 0.5;
                  const bw = Math.max(1.5, slotW - 1.5);
                  const bh = Math.max(3, amp * (wfHeight - 28));
                  const barMid = bx + bw / 2;
                  const active = barMid >= selStartX && barMid <= selEndX;
                  return (
                    <rect
                      key={i}
                      x={bx}
                      y={wfCenterY - bh / 2}
                      width={bw}
                      height={bh}
                      rx={1}
                      fill={active ? '#0d9488' : '#94a3b8'}
                      opacity={active ? 0.95 : 0.35}
                    />
                  );
                })}
                {/* Trim boundary lines */}
                <line
                  x1={selStartX}
                  y1={4}
                  x2={selStartX}
                  y2={wfHeight - 4}
                  stroke="#0f766e"
                  strokeWidth={2}
                />
                <line
                  x1={selEndX}
                  y1={4}
                  x2={selEndX}
                  y2={wfHeight - 4}
                  stroke="#0f766e"
                  strokeWidth={2}
                />
              </svg>
            ) : (
              <span className="meta">{ui.noWaveformNotice}</span>
            )}

            {totalDuration > 0 && (
              <div className="pair">
                <label>
                  <span className="row">
                    {ui.trimStartLabel}
                    <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {formatTimecode(clampedStart)}
                    </strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.trimStartLabel}
                    min={0}
                    max={Math.max(0.1, totalDuration)}
                    step={0.1}
                    value={clampedStart}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setStartSec(Math.min(next, Math.max(0, clampedEnd - 0.1)));
                    }}
                  />
                </label>

                <label>
                  <span className="row">
                    {ui.trimEndLabel}
                    <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {formatTimecode(clampedEnd)}
                    </strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.trimEndLabel}
                    min={0}
                    max={Math.max(0.1, totalDuration)}
                    step={0.1}
                    value={clampedEnd}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setEndSec(Math.max(next, Math.min(totalDuration, clampedStart + 0.1)));
                    }}
                  />
                </label>
              </div>
            )}

            {audioStats && (
              <div className="pair">
                <div className="row">
                  <span className="meta">{ui.peakLevelLabel}</span>
                  <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {formatDbfs(audioStats.peakDbfs)}
                  </strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.rmsLevelLabel}</span>
                  <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {formatDbfs(audioStats.rmsDbfs)}
                  </strong>
                </div>
              </div>
            )}
          </div>

          {/* Export Engine Controls */}
          <div className="panel stack">
            <h2>{ui.engineHeading}</h2>
            <span className="meta">{ui.engineNote}</span>

            <div className="pair">
              <label>
                {ui.outputFormatLabel}
                <select
                  value={outputFormat}
                  disabled={isExporting}
                  onChange={(e) => setOutputFormat(e.target.value as OutputAudioFormat)}
                >
                  <option value="wav16">{ui.optWav16}</option>
                  <option value="wav24">{ui.optWav24}</option>
                  <option value="webm-opus">{ui.optWebmOpus}</option>
                  <option value="m4a-aac">{ui.optM4aAac}</option>
                </select>
              </label>

              <label>
                {ui.sampleRateLabel}
                <select
                  value={String(targetSampleRate)}
                  disabled={isExporting}
                  onChange={(e) => setTargetSampleRate(Number(e.target.value))}
                >
                  {SAMPLE_RATE_OPTIONS.map((rate) => (
                    <option key={rate} value={String(rate)}>
                      {`${fmtInt(rate)} ${ui.unitHz}`}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.channelsLabel}
                <select
                  value={mono ? 'mono' : 'stereo'}
                  disabled={isExporting}
                  onChange={(e) => setMono(e.target.value === 'mono')}
                >
                  <option value="stereo">{ui.optStereo}</option>
                  <option value="mono">{ui.optMono}</option>
                </select>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', alignSelf: 'end', paddingBottom: '0.35rem' }}>
                <input
                  type="checkbox"
                  checked={normalize}
                  disabled={isExporting}
                  onChange={(e) => setNormalize(e.target.checked)}
                />
                <span>{ui.normalizeLabel}</span>
              </label>
            </div>

            <div className="pair">
              <label>
                <span className="row">
                  {ui.fadeInLabel}
                  <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {`${fadeInSec.toFixed(1)}s`}
                  </strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.fadeInLabel}
                  min={0}
                  max={5}
                  step={0.1}
                  value={fadeInSec}
                  disabled={isExporting}
                  onChange={(e) => setFadeInSec(Number(e.target.value))}
                />
              </label>

              <label>
                <span className="row">
                  {ui.fadeOutLabel}
                  <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {`${fadeOutSec.toFixed(1)}s`}
                  </strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.fadeOutLabel}
                  min={0}
                  max={5}
                  step={0.1}
                  value={fadeOutSec}
                  disabled={isExporting}
                  onChange={(e) => setFadeOutSec(Number(e.target.value))}
                />
              </label>
            </div>

            <div className="actions">
              {!isExporting ? (
                <button
                  type="button"
                  className="btn primary"
                  disabled={!audioSource || isDecoding}
                  onClick={startExtraction}
                >
                  <IconVolume size={18} aria-hidden="true" />
                  {ui.extractBtn}
                </button>
              ) : (
                <button type="button" className="btn primary" onClick={stopActiveRecorder}>
                  <IconPlayerStop size={18} aria-hidden="true" />
                  {ui.stopSaveBtn}
                </button>
              )}
              <button type="button" className="btn" onClick={loadDemo}>
                <IconRefresh size={18} aria-hidden="true" />
                {ui.resetBtn}
              </button>
            </div>

            {isExporting && (
              <div className="stack" aria-live="polite">
                <div className="row">
                  <span>{ui.exportingLabel}</span>
                  <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {formatPercent(lang, exportProgress)}
                  </strong>
                </div>
                <progress
                  aria-label={ui.progressLabel}
                  max={100}
                  value={Math.round(exportProgress * 100)}
                  style={{ width: '100%' }}
                />
              </div>
            )}

            {exportResult && (
              <div className="panel stack" aria-live="polite" style={{ borderColor: '#0d9488' }}>
                <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
                  <IconCircleCheck size={20} aria-hidden="true" style={{ color: '#0d9488' }} />
                  <h3>{ui.readyHeading}</h3>
                </div>
                <div className="stack">
                  <div className="row">
                    <span>{ui.outputSizeLabel}</span>
                    <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {`${formatBytes(lang, exportResult.sizeBytes)} (${fmtInt(exportResult.sizeBytes)} ${ui.unitBytes})`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.codecUsedLabel}</span>
                    <strong style={{ direction: 'ltr' }}>{exportResult.mimeType}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.exportedSpecLabel}</span>
                    <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {`${fmtInt(exportResult.sampleRate)} ${ui.unitHz} · ${exportResult.channelCount} ${ui.unitCh} · ${exportResult.durationSeconds.toFixed(1)}s`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.exportedLevelsLabel}</span>
                    <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {`${formatDbfs(exportResult.peakDbfs)} / ${formatDbfs(exportResult.rmsDbfs)}`}
                    </strong>
                  </div>
                </div>
                <audio controls src={exportResult.url} style={{ width: '100%' }} />
                <div className="actions">
                  <a
                    className="btn primary"
                    href={exportResult.url}
                    download={exportResult.fileName}
                  >
                    <IconDownload size={18} aria-hidden="true" />
                    {ui.downloadAudioBtn}
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right column: savings KPI + track map + track table + format matrix + FFmpeg CLI */}
        <div className="panel stack">
          <h2>{ui.inspectorHeading}</h2>

          <div className="stack" aria-live="polite">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span>{exportResult ? ui.actualSizeLabel : ui.estimatedSizeLabel}</span>
              <span
                className="meta"
                style={{
                  fontWeight: 600,
                  color: report.hasAudio ? '#0d9488' : '#dc2626',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                }}
              >
                {report.hasAudio ? (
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
              {formatBytes(lang, heroSizeBytes)}
            </span>

            <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
              {heroSavingsFraction >= 0
                ? `${ui.savingsPrefix}: ${formatPercent(lang, heroSavingsFraction)} · ${sampleMethodLabel}`
                : `${ui.largerPrefix}: ${formatPercent(lang, Math.abs(heroSavingsFraction))} · ${sampleMethodLabel}`}
            </span>
          </div>

          <div className="stack">
            <div className="row">
              <span>{ui.originalSizeLabel}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {`${formatBytes(lang, report.fileSizeBytes)} (${fmtInt(report.fileSizeBytes)} ${ui.unitBytes})`}
              </strong>
            </div>
            <div className="row">
              <span>{ui.containerLabel}</span>
              <strong>{formatContainerLabel(report.format, ui)}</strong>
            </div>
            <div className="row">
              <span>{ui.brandLabel}</span>
              <strong style={{ direction: 'ltr' }}>{report.majorBrand}</strong>
            </div>
            <div className="row">
              <span>{ui.durationLabel}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {formatTimecode(totalDuration)}
              </strong>
            </div>
            <div className="row">
              <span>{ui.bitrateLabel}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {formatBitrateKbps(report.totalBitrateKbps)}
              </strong>
            </div>
            <div className="row">
              <span>{ui.audioBitrateLabel}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {formatBitrateKbps(report.audioBitrateKbps)}
              </strong>
            </div>
            {report.isIsoBmff && (
              <div className="row">
                <span>{ui.boxesCountLabel}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {fmtInt(report.totalBoxes)}
                </strong>
              </div>
            )}
          </div>

          {/* Track Map SVG */}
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
              {/* Source bar */}
              <text x={barX} y={20} fontSize={12} fontWeight={600} fill="currentColor">
                {ui.barBefore}
              </text>
              <text
                x={barX + barWidth}
                y={20}
                fontSize={12}
                textAnchor="end"
                fill="currentColor"
                opacity={0.75}
              >
                {formatBytes(lang, report.fileSizeBytes)}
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
                  fill="#64748b"
                  opacity={segOpacity('video')}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedSegment((s) => (s === 'video' ? null : 'video'))}
                />
              )}
              {aW > 0 && (
                <rect
                  x={barX + vW}
                  y={28}
                  width={Math.max(aW, 4)}
                  height={barHeight}
                  fill="#0d9488"
                  opacity={segOpacity('audio')}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedSegment((s) => (s === 'audio' ? null : 'audio'))}
                />
              )}
              {sW > 0 && (
                <rect
                  x={barX + vW + aW}
                  y={28}
                  width={Math.max(sW, 2)}
                  height={barHeight}
                  fill="#6366f1"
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
                  fill="#94a3b8"
                  opacity={segOpacity('overhead')}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedSegment((s) => (s === 'overhead' ? null : 'overhead'))}
                />
              )}

              {/* Extracted audio-only bar */}
              <text x={barX} y={96} fontSize={12} fontWeight={600} fill="currentColor">
                {ui.barAfter}
              </text>
              <text
                x={barX + barWidth}
                y={96}
                fontSize={12}
                textAnchor="end"
                fill="currentColor"
                opacity={0.75}
              >
                {formatBytes(lang, report.audioBytes)}
              </text>

              <rect
                x={barX}
                y={104}
                width={barWidth}
                height={barHeight}
                rx={6}
                fill="none"
                stroke="#0d9488"
                strokeWidth={1.5}
                strokeDasharray="6 4"
                opacity={0.55}
              />
              {aW > 0 && (
                <rect
                  x={barX}
                  y={104}
                  width={Math.max(aW, 4)}
                  height={barHeight}
                  rx={4}
                  fill="#0d9488"
                  opacity={segOpacity('audio')}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedSegment((s) => (s === 'audio' ? null : 'audio'))}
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

          {/* Detected Tracks Table */}
          <div className="stack">
            <h3>{ui.tracksHeading}</h3>
            {report.tracks.length === 0 ? (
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
                    {report.tracks.map((track) => {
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
                            {formatBitrateKbps(track.estimatedBitrateKbps)}
                          </td>
                          <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                            {`${formatBytes(lang, track.estimatedBytes)} (${formatPercent(
                              lang,
                              track.shareFraction,
                            )})`}
                          </td>
                          <td>
                            <strong style={{ color: isAudio ? '#0d9488' : '#64748b' }}>
                              {isAudio ? ui.actionExtract : ui.actionDrop}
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

          {/* Output Size & Savings Calculator Table */}
          <div className="stack">
            <h3>{ui.estimatesHeading}</h3>
            <span className="meta">{ui.estimatesNote}</span>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colFormat}</th>
                    <th>{ui.colBitrate}</th>
                    <th>{ui.colEstSize}</th>
                    <th>{ui.colSavings}</th>
                  </tr>
                </thead>
                <tbody>
                  {sizeEstimates.map((row) => (
                    <tr key={row.id}>
                      <td>{formatEstimateLabel(row.id, ui)}</td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {formatBitrateKbps(row.kbps)}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {formatBytes(lang, row.bytes)}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        <strong
                          style={{
                            color: row.savingsFraction >= 0 ? '#0d9488' : '#d97706',
                          }}
                        >
                          {row.savingsFraction >= 0
                            ? `−${formatPercent(lang, row.savingsFraction)}`
                            : `+${formatPercent(lang, Math.abs(row.savingsFraction))}`}
                        </strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Lossless & Transcode FFmpeg CLI Commands */}
          <div className="stack">
            <div className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start' }}>
              <IconTerminal2 size={20} aria-hidden="true" />
              <h3>{ui.cliHeading}</h3>
            </div>
            <span className="meta">{ui.cliNote}</span>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <strong>{ui.cliDemuxTitle}</strong>
              <pre
                className="output"
                dir="ltr"
                style={{ overflowX: 'auto', margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}
              >
                <code>{demuxCmd}</code>
              </pre>
              <div className="actions">
                <Copy text={demuxCmd} common={common}>
                  {ui.copyCmdBtn}
                </Copy>
              </div>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <label>
                {ui.cliTranscodeLabel}
                <select
                  value={cliFormat}
                  onChange={(e) => setCliFormat(e.target.value as CliTranscodeFormat)}
                >
                  <option value="mp3-192">{ui.estMp3192}</option>
                  <option value="mp3-320">{ui.estMp3320}</option>
                  <option value="wav16">{ui.estWav16}</option>
                  <option value="wav24">{ui.estWav24}</option>
                  <option value="m4a-256">{ui.estM4a256}</option>
                  <option value="opus-128">{ui.cliOpus128}</option>
                  <option value="flac">{ui.cliFlac}</option>
                </select>
              </label>
              <pre
                className="output"
                dir="ltr"
                style={{ overflowX: 'auto', margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}
              >
                <code>{transcodeCmd}</code>
              </pre>
              <div className="actions">
                <Copy text={transcodeCmd} common={common}>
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
