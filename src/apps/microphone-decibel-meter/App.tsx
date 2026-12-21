import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconActivity,
  IconAlertTriangle,
  IconCircleCheck,
  IconClock,
  IconHeadphones,
  IconInfoCircle,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconShieldCheck,
  IconVolume,
  IconWaveSine,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  CLIP_THRESHOLD_DBFS,
  DEFAULT_CALIBRATION_OFFSET_DB,
  DEMO_SCENARIO_IDS,
  DEMO_SPECTRUM_BINS,
  HISTORY_CAPACITY,
  MAX_CALIBRATION_OFFSET_DB,
  MAX_DBFS,
  MIN_CALIBRATION_OFFSET_DB,
  MIN_DBFS,
  REFERENCE_LEVELS,
  VOICE_MAX_DBFS,
  VOICE_MIN_DBFS,
  analyzeTimeDomainBuffer,
  appendHistoryEntry,
  buildCsvLog,
  buildDiagnosticReportText,
  buildDiagnostics,
  classifySignalHealth,
  createEmptySessionStats,
  dbfsToEstimatedSpl,
  dbfsToPercent,
  evaluateDemoFrame,
  resetPeakHold,
  updateSessionStats,
  validateCalibrationOffset,
  type DemoScenarioId,
  type DiagnosticId,
  type DiagnosticStatus,
  type HistoryEntry,
  type MeterZone,
  type ReferenceLevelRow,
  type SessionStats,
  type SignalHealthId,
} from './acoustics';

type AudioWindow = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

type SourceMode = 'demo' | 'live';

type MicDeviceOption = {
  deviceId: string;
  label: string;
};

const VU_WIDTH = 640;
const VU_HEIGHT = 98;
const VU_PAD_X = 24;
const VU_BAR_Y = 24;
const VU_BAR_H = 30;
const VU_TICKS = [-96, -72, -48, -36, -24, -18, -12, -6, -0.5, 0] as const;

const HIST_WIDTH = 640;
const HIST_HEIGHT = 176;
const HIST_PAD_X = 44;
const HIST_PAD_Y = 16;
const HIST_GRID_DBS = [-12, -24, -48, -72] as const;

const INITIAL_DEMO_FRAME = evaluateDemoFrame('voice-check', 0);

const INITIAL_STATS: SessionStats = updateSessionStats(
  createEmptySessionStats(),
  {
    rms: Math.pow(10, INITIAL_DEMO_FRAME.rmsDbfs / 20),
    rmsDbfs: INITIAL_DEMO_FRAME.rmsDbfs,
    peak: Math.pow(10, INITIAL_DEMO_FRAME.peakDbfs / 20),
    peakDbfs: INITIAL_DEMO_FRAME.peakDbfs,
    crestFactorDb: INITIAL_DEMO_FRAME.crestFactorDb,
    clippedSamples: INITIAL_DEMO_FRAME.clippedSamples,
    isFrameClipping: INITIAL_DEMO_FRAME.isFrameClipping,
  },
);

const INITIAL_HISTORY: HistoryEntry[] = [
  {
    index: 1,
    timestampMs: 0,
    rmsDbfs: INITIAL_DEMO_FRAME.rmsDbfs,
    peakDbfs: INITIAL_DEMO_FRAME.peakDbfs,
    splDb: dbfsToEstimatedSpl(INITIAL_DEMO_FRAME.rmsDbfs, DEFAULT_CALIBRATION_OFFSET_DB),
    health: classifySignalHealth(
      INITIAL_DEMO_FRAME.rmsDbfs,
      INITIAL_DEMO_FRAME.peakDbfs,
      INITIAL_DEMO_FRAME.isFrameClipping,
    ),
    clipped: INITIAL_DEMO_FRAME.isFrameClipping,
  },
];

function formatDbfs(lang: AppProps['lang'], value: number, digits = 1): string {
  const safe = Number.isFinite(value) ? value : MIN_DBFS;
  const absText = formatNumber(lang, Math.abs(safe), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return safe < -0.05 ? `\u2212${absText}` : absText;
}

function formatPlainNumber(lang: AppProps['lang'], value: number, digits = 1): string {
  return formatNumber(lang, Number.isFinite(value) ? value : 0, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
}

function replaceToken(template: string, token: string, replacement: string): string {
  return template.replace(token, replacement);
}

function getHealthLabel(health: SignalHealthId, ui: Record<string, string>): string {
  if (health === 'clipping') return ui.healthClipping;
  if (health === 'hot') return ui.healthHot;
  if (health === 'ideal-voice') return ui.healthIdealVoice;
  if (health === 'quiet') return ui.healthQuiet;
  return ui.healthNoSignal;
}

function getHealthColor(health: SignalHealthId): string {
  if (health === 'clipping') return '#dc2626';
  if (health === 'hot') return '#d97706';
  if (health === 'ideal-voice') return '#16a34a';
  if (health === 'quiet') return '#0284c7';
  return '#64748b';
}

function getZoneColor(zone: MeterZone): string {
  if (zone === 'danger') return '#dc2626';
  if (zone === 'caution') return '#d97706';
  if (zone === 'moderate') return '#0284c7';
  return '#16a34a';
}

function getZoneLabel(zone: MeterZone, ui: Record<string, string>): string {
  if (zone === 'danger') return ui.zoneDanger;
  if (zone === 'caution') return ui.zoneCaution;
  if (zone === 'moderate') return ui.zoneModerate;
  return ui.zoneSafe;
}

function getReferenceName(id: ReferenceLevelRow['id'], ui: Record<string, string>): string {
  if (id === 'whisper') return ui.refWhisper;
  if (id === 'library') return ui.refLibrary;
  if (id === 'conversation') return ui.refConversation;
  if (id === 'vacuum') return ui.refVacuum;
  if (id === 'traffic') return ui.refTraffic;
  return ui.refConcert;
}

function getScenarioLabel(id: DemoScenarioId, ui: Record<string, string>): string {
  if (id === 'quiet-room') return ui.scenarioQuiet;
  if (id === 'hot-clip') return ui.scenarioHot;
  return ui.scenarioVoice;
}

function getDiagnosticTitle(id: DiagnosticId, ui: Record<string, string>): string {
  if (id === 'permission') return ui.diagPermission;
  if (id === 'sample-rate') return ui.diagSampleRate;
  if (id === 'channels') return ui.diagChannels;
  if (id === 'signal') return ui.diagSignal;
  if (id === 'noise-floor') return ui.diagNoiseFloor;
  return ui.diagClipping;
}

function getDiagnosticStatusLabel(status: DiagnosticStatus, ui: Record<string, string>): string {
  if (status === 'pass') return ui.diagStatusPass;
  if (status === 'warn') return ui.diagStatusWarn;
  if (status === 'fail') return ui.diagStatusFail;
  return ui.diagStatusPending;
}

function getDiagnosticColor(status: DiagnosticStatus): string {
  if (status === 'pass') return '#16a34a';
  if (status === 'warn') return '#d97706';
  if (status === 'fail') return '#dc2626';
  return '#64748b';
}

function DiagnosticIcon({ status }: { status: DiagnosticStatus }) {
  const color = getDiagnosticColor(status);
  if (status === 'pass') return <IconCircleCheck size={18} color={color} aria-hidden />;
  if (status === 'warn') return <IconInfoCircle size={18} color={color} aria-hidden />;
  if (status === 'fail') return <IconAlertTriangle size={18} color={color} aria-hidden />;
  return <IconClock size={18} color={color} aria-hidden />;
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;

  const [sourceMode, setSourceMode] = useState<SourceMode>('demo');
  const [demoScenario, setDemoScenario] = useState<DemoScenarioId>('voice-check');
  const [isDemoPlaying, setIsDemoPlaying] = useState(false);
  const [isMicActive, setIsMicActive] = useState(false);
  const [hasMicPermission, setHasMicPermission] = useState(false);

  const [devices, setDevices] = useState<MicDeviceOption[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [echoCancellation, setEchoCancellation] = useState(false);
  const [noiseSuppression, setNoiseSuppression] = useState(false);
  const [autoGainControl, setAutoGainControl] = useState(false);

  const [calibrationOffsetDb, setCalibrationOffsetDb] = useState(DEFAULT_CALIBRATION_OFFSET_DB);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [sampleRateHz, setSampleRateHz] = useState<number | null>(null);
  const [channelCount, setChannelCount] = useState<number | null>(null);

  const [currentRmsDbfs, setCurrentRmsDbfs] = useState(INITIAL_DEMO_FRAME.rmsDbfs);
  const [currentPeakDbfs, setCurrentPeakDbfs] = useState(INITIAL_DEMO_FRAME.peakDbfs);
  const [currentCrestDb, setCurrentCrestDb] = useState(INITIAL_DEMO_FRAME.crestFactorDb);
  const [isFrameClipping, setIsFrameClipping] = useState(INITIAL_DEMO_FRAME.isFrameClipping);
  const [stats, setStats] = useState<SessionStats>(INITIAL_STATS);
  const [history, setHistory] = useState<HistoryEntry[]>(INITIAL_HISTORY);
  const [spectrumBins, setSpectrumBins] = useState<number[]>(INITIAL_DEMO_FRAME.spectrumBins);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const lastSampleTsRef = useRef<number>(0);
  const demoPhaseRef = useRef<number>(0);
  const historySeqRef = useRef<number>(1);
  const sessionStartRef = useRef<number>(0);
  const calibrationRef = useRef<number>(DEFAULT_CALIBRATION_OFFSET_DB);

  useEffect(() => {
    calibrationRef.current = calibrationOffsetDb;
  }, [calibrationOffsetDb]);

  const stopRaf = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const teardownAudio = useCallback(() => {
    stopRaf();
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // already disconnected
      }
      sourceNodeRef.current = null;
    }
    if (analyserRef.current) {
      try {
        analyserRef.current.disconnect();
      } catch {
        // already disconnected
      }
      analyserRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      const ctx = audioContextRef.current;
      audioContextRef.current = null;
      if (ctx.state !== 'closed') {
        void ctx.close().catch(() => {
          // ignore close error
        });
      }
    }
  }, [stopRaf]);

  useEffect(() => {
    return () => {
      teardownAudio();
    };
  }, [teardownAudio]);

  // Draw crisp DPR-scaled FFT spectrum bars onto canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
    const cssWidth = canvas.clientWidth || 560;
    const cssHeight = 132;
    if (canvas.width !== Math.round(cssWidth * dpr) || canvas.height !== Math.round(cssHeight * dpr)) {
      canvas.width = Math.round(cssWidth * dpr);
      canvas.height = Math.round(cssHeight * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssWidth, cssHeight);

    const padX = 10;
    const padY = 12;
    const innerW = Math.max(10, cssWidth - padX * 2);
    const innerH = Math.max(10, cssHeight - padY * 2);

    // Subtle horizontal guide lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    for (const frac of [0.25, 0.5, 0.75, 1]) {
      const y = padY + innerH * (1 - frac);
      ctx.beginPath();
      ctx.moveTo(padX, y);
      ctx.lineTo(padX + innerW, y);
      ctx.stroke();
    }

    const bins = spectrumBins.length > 0 ? spectrumBins : Array.from({ length: DEMO_SPECTRUM_BINS }, () => 0.04);
    const gap = Math.max(2, Math.floor(innerW / (bins.length * 4)));
    const barW = Math.max(2, (innerW - gap * (bins.length - 1)) / bins.length);

    for (let i = 0; i < bins.length; i++) {
      const val = Math.max(0.02, Math.min(1, bins[i]));
      const barH = Math.max(3, val * innerH);
      const x = padX + i * (barW + gap);
      const y = padY + innerH - barH;

      let fill = '#0284c7';
      if (val >= 0.92) fill = '#dc2626';
      else if (val >= 0.75) fill = '#d97706';
      else if (val >= 0.35) fill = '#16a34a';

      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, [3, 3, 0, 0]);
      ctx.fill();
    }
  }, [spectrumBins]);

  const applyDemoStaticFrame = useCallback((scenario: DemoScenarioId) => {
    const frame = evaluateDemoFrame(scenario, 0);
    const rmsLin = Math.pow(10, frame.rmsDbfs / 20);
    const peakLin = Math.pow(10, frame.peakDbfs / 20);
    const metrics = {
      rms: rmsLin,
      rmsDbfs: frame.rmsDbfs,
      peak: peakLin,
      peakDbfs: frame.peakDbfs,
      crestFactorDb: frame.crestFactorDb,
      clippedSamples: frame.clippedSamples,
      isFrameClipping: frame.isFrameClipping,
    };
    demoPhaseRef.current = 0;
    historySeqRef.current = 1;
    sessionStartRef.current = 0;
    setCurrentRmsDbfs(frame.rmsDbfs);
    setCurrentPeakDbfs(frame.peakDbfs);
    setCurrentCrestDb(frame.crestFactorDb);
    setIsFrameClipping(frame.isFrameClipping);
    setSpectrumBins(frame.spectrumBins);
    setStats(updateSessionStats(createEmptySessionStats(), metrics));
    setHistory([
      {
        index: 1,
        timestampMs: 0,
        rmsDbfs: frame.rmsDbfs,
        peakDbfs: frame.peakDbfs,
        splDb: dbfsToEstimatedSpl(frame.rmsDbfs, calibrationRef.current),
        health: classifySignalHealth(frame.rmsDbfs, frame.peakDbfs, frame.isFrameClipping),
        clipped: frame.isFrameClipping,
      },
    ]);
  }, []);

  const refreshDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const inputs = list
        .filter((d) => d.kind === 'audioinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || replaceToken(ui.deviceFallback, '{n}', formatInt(lang, idx + 1)),
        }));
      setDevices(inputs);
    } catch {
      // keep existing devices list
    }
  }, [lang, ui.deviceFallback]);

  const stopAll = useCallback(() => {
    teardownAudio();
    setIsMicActive(false);
    setIsDemoPlaying(false);
  }, [teardownAudio]);

  const startDemoLoop = useCallback(() => {
    teardownAudio();
    setErrorMsg(null);
    setIsMicActive(false);
    setSourceMode('demo');
    setIsDemoPlaying(true);
    sessionStartRef.current = performance.now();
    lastSampleTsRef.current = 0;

    const tick = (nowMs: number) => {
      if (nowMs - lastSampleTsRef.current >= 85) {
        lastSampleTsRef.current = nowMs;
        demoPhaseRef.current += 0.085;
        const frame = evaluateDemoFrame(demoScenario, demoPhaseRef.current);
        const rmsLin = Math.pow(10, frame.rmsDbfs / 20);
        const peakLin = Math.pow(10, frame.peakDbfs / 20);
        const metrics = {
          rms: rmsLin,
          rmsDbfs: frame.rmsDbfs,
          peak: peakLin,
          peakDbfs: frame.peakDbfs,
          crestFactorDb: frame.crestFactorDb,
          clippedSamples: frame.clippedSamples,
          isFrameClipping: frame.isFrameClipping,
        };
        const health = classifySignalHealth(frame.rmsDbfs, frame.peakDbfs, frame.isFrameClipping);
        const splDb = dbfsToEstimatedSpl(frame.rmsDbfs, calibrationRef.current);
        const nextIdx = historySeqRef.current + 1;
        historySeqRef.current = nextIdx;

        setCurrentRmsDbfs(frame.rmsDbfs);
        setCurrentPeakDbfs(frame.peakDbfs);
        setCurrentCrestDb(frame.crestFactorDb);
        setIsFrameClipping(frame.isFrameClipping);
        setSpectrumBins(frame.spectrumBins);
        setStats((prev) => updateSessionStats(prev, metrics));
        setHistory((prev) =>
          appendHistoryEntry(
            prev,
            {
              index: nextIdx,
              timestampMs: Math.max(0, nowMs - sessionStartRef.current),
              rmsDbfs: frame.rmsDbfs,
              peakDbfs: frame.peakDbfs,
              splDb,
              health,
              clipped: frame.isFrameClipping,
            },
            HISTORY_CAPACITY,
          ),
        );
      }
      rafIdRef.current = requestAnimationFrame(tick);
    };

    rafIdRef.current = requestAnimationFrame(tick);
  }, [demoScenario, teardownAudio]);

  // Restart demo loop cleanly if scenario changes while playing
  const handleScenarioChange = (scenario: DemoScenarioId) => {
    setDemoScenario(scenario);
    setErrorMsg(null);
    if (isDemoPlaying) {
      stopRaf();
      demoPhaseRef.current = 0;
      lastSampleTsRef.current = 0;
      sessionStartRef.current = performance.now();
      historySeqRef.current = 1;
      applyDemoStaticFrame(scenario);
      const tick = (nowMs: number) => {
        if (nowMs - lastSampleTsRef.current >= 85) {
          lastSampleTsRef.current = nowMs;
          demoPhaseRef.current += 0.085;
          const frame = evaluateDemoFrame(scenario, demoPhaseRef.current);
          const rmsLin = Math.pow(10, frame.rmsDbfs / 20);
          const peakLin = Math.pow(10, frame.peakDbfs / 20);
          const metrics = {
            rms: rmsLin,
            rmsDbfs: frame.rmsDbfs,
            peak: peakLin,
            peakDbfs: frame.peakDbfs,
            crestFactorDb: frame.crestFactorDb,
            clippedSamples: frame.clippedSamples,
            isFrameClipping: frame.isFrameClipping,
          };
          const health = classifySignalHealth(frame.rmsDbfs, frame.peakDbfs, frame.isFrameClipping);
          const splDb = dbfsToEstimatedSpl(frame.rmsDbfs, calibrationRef.current);
          const nextIdx = historySeqRef.current + 1;
          historySeqRef.current = nextIdx;

          setCurrentRmsDbfs(frame.rmsDbfs);
          setCurrentPeakDbfs(frame.peakDbfs);
          setCurrentCrestDb(frame.crestFactorDb);
          setIsFrameClipping(frame.isFrameClipping);
          setSpectrumBins(frame.spectrumBins);
          setStats((prev) => updateSessionStats(prev, metrics));
          setHistory((prev) =>
            appendHistoryEntry(
              prev,
              {
                index: nextIdx,
                timestampMs: Math.max(0, nowMs - sessionStartRef.current),
                rmsDbfs: frame.rmsDbfs,
                peakDbfs: frame.peakDbfs,
                splDb,
                health,
                clipped: frame.isFrameClipping,
              },
              HISTORY_CAPACITY,
            ),
          );
        }
        rafIdRef.current = requestAnimationFrame(tick);
      };
      rafIdRef.current = requestAnimationFrame(tick);
    } else if (sourceMode === 'demo') {
      applyDemoStaticFrame(scenario);
    }
  };

  const startLiveMic = useCallback(async () => {
    teardownAudio();
    setErrorMsg(null);
    setIsDemoPlaying(false);
    setSourceMode('live');

    if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setErrorMsg(ui.errorMicUnsupported);
      return;
    }

    const audioWin = window as AudioWindow;
    const AudioCtx = audioWin.AudioContext || audioWin.webkitAudioContext;
    if (!AudioCtx) {
      setErrorMsg(ui.errorMicUnsupported);
      return;
    }

    try {
      const constraints: MediaTrackConstraints = {
        echoCancellation,
        noiseSuppression,
        autoGainControl,
        ...(selectedDeviceId ? { deviceId: { exact: selectedDeviceId } } : {}),
      };
      const stream = await navigator.mediaDevices.getUserMedia({ audio: constraints, video: false });
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);

      const track = stream.getAudioTracks()[0];
      const settings = track?.getSettings?.();

      mediaStreamRef.current = stream;
      audioContextRef.current = ctx;
      sourceNodeRef.current = source;
      analyserRef.current = analyser;

      setHasMicPermission(true);
      setIsMicActive(true);
      setSampleRateHz(settings?.sampleRate ?? ctx.sampleRate ?? null);
      setChannelCount(settings?.channelCount ?? source.channelCount ?? 1);
      setStats(createEmptySessionStats());
      setHistory([]);
      historySeqRef.current = 0;
      sessionStartRef.current = performance.now();
      lastSampleTsRef.current = 0;

      void refreshDevices();

      const timeData = new Float32Array(analyser.fftSize);
      const freqData = new Uint8Array(analyser.frequencyBinCount);

      const tick = (nowMs: number) => {
        const activeAnalyser = analyserRef.current;
        if (!activeAnalyser) return;

        if (nowMs - lastSampleTsRef.current >= 70) {
          lastSampleTsRef.current = nowMs;
          activeAnalyser.getFloatTimeDomainData(timeData);
          activeAnalyser.getByteFrequencyData(freqData);

          const metrics = analyzeTimeDomainBuffer(timeData, CLIP_THRESHOLD_DBFS);
          const health = classifySignalHealth(metrics.rmsDbfs, metrics.peakDbfs, metrics.isFrameClipping);
          const splDb = dbfsToEstimatedSpl(metrics.rmsDbfs, calibrationRef.current);

          // Bucket FFT bins into DEMO_SPECTRUM_BINS logarithmic-ish bands
          const grouped: number[] = [];
          const usableBins = Math.min(freqData.length, 320);
          for (let b = 0; b < DEMO_SPECTRUM_BINS; b++) {
            const start = Math.floor(Math.pow(b / DEMO_SPECTRUM_BINS, 1.5) * usableBins);
            const end = Math.max(
              start + 1,
              Math.floor(Math.pow((b + 1) / DEMO_SPECTRUM_BINS, 1.5) * usableBins),
            );
            let peakBin = 0;
            for (let k = start; k < Math.min(end, freqData.length); k++) {
              if (freqData[k] > peakBin) peakBin = freqData[k];
            }
            grouped.push(Math.max(0.02, peakBin / 255));
          }

          const nextIdx = historySeqRef.current + 1;
          historySeqRef.current = nextIdx;

          setCurrentRmsDbfs(metrics.rmsDbfs);
          setCurrentPeakDbfs(metrics.peakDbfs);
          setCurrentCrestDb(metrics.crestFactorDb);
          setIsFrameClipping(metrics.isFrameClipping);
          setSpectrumBins(grouped);
          setStats((prev) => updateSessionStats(prev, metrics));
          setHistory((prev) =>
            appendHistoryEntry(
              prev,
              {
                index: nextIdx,
                timestampMs: Math.max(0, nowMs - sessionStartRef.current),
                rmsDbfs: metrics.rmsDbfs,
                peakDbfs: metrics.peakDbfs,
                splDb,
                health,
                clipped: metrics.isFrameClipping,
              },
              HISTORY_CAPACITY,
            ),
          );
        }

        rafIdRef.current = requestAnimationFrame(tick);
      };

      rafIdRef.current = requestAnimationFrame(tick);
    } catch (err) {
      teardownAudio();
      setIsMicActive(false);
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'NotFoundError' || name === 'PermissionDeniedError') {
        setErrorMsg(ui.errorMicDenied);
      } else {
        setErrorMsg(ui.errorMicFailed);
      }
    }
  }, [
    autoGainControl,
    echoCancellation,
    noiseSuppression,
    refreshDevices,
    selectedDeviceId,
    teardownAudio,
    ui.errorMicDenied,
    ui.errorMicFailed,
    ui.errorMicUnsupported,
  ]);

  const handleModeSwitch = (nextMode: SourceMode) => {
    if (nextMode === sourceMode) return;
    stopAll();
    setErrorMsg(null);
    setSourceMode(nextMode);
    if (nextMode === 'demo') {
      applyDemoStaticFrame(demoScenario);
    }
  };

  const handleCalibrationChange = (value: number) => {
    const check = validateCalibrationOffset(value);
    if (!check.ok) {
      setErrorMsg(ui.errorCalibration);
      return;
    }
    setErrorMsg(null);
    setCalibrationOffsetDb(check.calibrationOffsetDb);
  };

  const handleResetPeak = () => {
    setStats((prev) => resetPeakHold(prev));
  };

  const handleResetSession = () => {
    if (sourceMode === 'demo' && !isDemoPlaying) {
      applyDemoStaticFrame(demoScenario);
      return;
    }
    setStats(createEmptySessionStats());
    setHistory([]);
    historySeqRef.current = 0;
    sessionStartRef.current = typeof performance !== 'undefined' ? performance.now() : 0;
  };

  const activeHealth = classifySignalHealth(currentRmsDbfs, currentPeakDbfs, isFrameClipping);
  const activeHealthLabel = getHealthLabel(activeHealth, ui);
  const activeHealthColor = getHealthColor(activeHealth);
  const estSplDb = dbfsToEstimatedSpl(currentRmsDbfs, calibrationOffsetDb);

  const diagnostics = useMemo(
    () =>
      buildDiagnostics({
        hasMicPermission,
        isDemoMode: sourceMode === 'demo',
        sampleRateHz: sourceMode === 'live' ? sampleRateHz : null,
        channelCount: sourceMode === 'live' ? channelCount : null,
        stats,
        latestRmsDbfs: currentRmsDbfs,
      }),
    [channelCount, currentRmsDbfs, hasMicPermission, sampleRateHz, sourceMode, stats],
  );

  const csvText = useMemo(
    () => buildCsvLog(history, calibrationOffsetDb),
    [calibrationOffsetDb, history],
  );

  const reportText = useMemo(
    () =>
      buildDiagnosticReportText(
        {
          title: ui.reportTitle,
          mode: ui.reportMode,
          rms: ui.statRmsLabel,
          peakHold: ui.statPeakHoldLabel,
          min: ui.readoutMinLabel,
          max: ui.readoutMaxLabel,
          avg: ui.readoutAvgLabel,
          noiseFloor: ui.readoutFloorLabel,
          crestFactor: ui.readoutCrestLabel,
          clips: ui.readoutClipsLabel,
          estSpl: ui.statEstSplLabel,
          calibration: ui.calibrationLabel,
          health: ui.statHealthLabel,
          sampleRate: ui.diagSampleRate,
          channels: ui.diagChannels,
          notAvailable: ui.noValue,
          note: ui.reportNote,
        },
        {
          modeLabel: sourceMode === 'live' ? ui.modeLive : `${ui.modeDemo} (${getScenarioLabel(demoScenario, ui)})`,
          rmsDbfs: currentRmsDbfs,
          peakHoldDbfs: stats.peakHoldDbfs,
          minDbfs: stats.minDbfs,
          maxDbfs: stats.maxDbfs,
          avgDbfs: stats.avgDbfs,
          noiseFloorDbfs: stats.noiseFloorDbfs,
          crestFactorDb: currentCrestDb,
          clipEvents: stats.clipEvents,
          estimatedSplDb: estSplDb,
          calibrationOffsetDb,
          healthLabel: activeHealthLabel,
          sampleRateHz: sourceMode === 'live' ? sampleRateHz : null,
          channelCount: sourceMode === 'live' ? channelCount : null,
        },
      ),
    [
      activeHealthLabel,
      calibrationOffsetDb,
      channelCount,
      currentCrestDb,
      currentRmsDbfs,
      demoScenario,
      estSplDb,
      sampleRateHz,
      sourceMode,
      stats,
      ui,
    ],
  );

  // VU SVG geometry
  const vuInnerW = VU_WIDTH - VU_PAD_X * 2;
  const xForDb = (db: number) => VU_PAD_X + (dbfsToPercent(db, MIN_DBFS, MAX_DBFS) / 100) * vuInnerW;
  const rmsBarW = Math.max(0, xForDb(currentRmsDbfs) - VU_PAD_X);
  const peakHoldX = xForDb(stats.peakHoldDbfs);
  const voiceStartX = xForDb(VOICE_MIN_DBFS);
  const voiceEndX = xForDb(VOICE_MAX_DBFS);
  const clipStartX = xForDb(CLIP_THRESHOLD_DBFS);

  // History SVG geometry
  const histInnerW = HIST_WIDTH - HIST_PAD_X - 12;
  const histInnerH = HIST_HEIGHT - HIST_PAD_Y * 2;
  const histMappedPoints = useMemo(() => {
    const vals = history.map((h) => h.rmsDbfs);
    if (vals.length === 0) return '';
    const yForDb = (db: number) =>
      HIST_PAD_Y + (1 - dbfsToPercent(db, MIN_DBFS, MAX_DBFS) / 100) * histInnerH;
    if (vals.length === 1) {
      const y = yForDb(vals[0]);
      return `${HIST_PAD_X.toFixed(1)},${y.toFixed(1)} ${(HIST_PAD_X + histInnerW).toFixed(1)},${y.toFixed(1)}`;
    }
    return vals
      .map((val, idx) => {
        const x = HIST_PAD_X + (idx / (vals.length - 1)) * histInnerW;
        const y = yForDb(val);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [histInnerH, histInnerW, history]);
  const histYForDb = (db: number) =>
    HIST_PAD_Y + (1 - dbfsToPercent(db, MIN_DBFS, MAX_DBFS) / 100) * histInnerH;

  const statusBadgeText = isMicActive
    ? ui.statusListening
    : isDemoPlaying
      ? ui.statusDemoPlaying
      : sourceMode === 'demo'
        ? ui.statusDemoStatic
        : ui.statusIdle;

  const getDiagDetail = (id: DiagnosticId): string => {
    if (id === 'permission') {
      if (hasMicPermission) return ui.diagDetailMicGranted;
      return sourceMode === 'demo' ? ui.diagDetailDemoMode : ui.diagDetailAwaiting;
    }
    if (id === 'sample-rate') {
      if (sourceMode === 'live' && sampleRateHz !== null) {
        return `${formatInt(lang, sampleRateHz)} ${ui.unitHz}`;
      }
      return ui.noValue;
    }
    if (id === 'channels') {
      if (sourceMode === 'live' && channelCount !== null) {
        const n = formatInt(lang, channelCount);
        if (channelCount === 1) return replaceToken(ui.diagDetailMono, '{n}', n);
        if (channelCount === 2) return replaceToken(ui.diagDetailStereo, '{n}', n);
        return replaceToken(ui.diagDetailMulti, '{n}', n);
      }
      return ui.noValue;
    }
    if (id === 'signal') {
      if (stats.samplesCount === 0) return ui.diagDetailAwaiting;
      return currentRmsDbfs >= -72 ? ui.diagDetailSignalOk : ui.diagDetailSignalLow;
    }
    if (id === 'noise-floor') {
      if (stats.samplesCount === 0) return ui.diagDetailAwaiting;
      return `${formatDbfs(lang, stats.noiseFloorDbfs)} ${ui.unitDbfs}`;
    }
    if (stats.samplesCount === 0) return ui.diagDetailAwaiting;
    if (stats.clipEvents === 0) return ui.diagDetailClipsZero;
    return replaceToken(ui.diagDetailClipsCount, '{n}', formatInt(lang, stats.clipEvents));
  };

  return (
    <div className="stack" dir={dir}>
      {/* Privacy banner */}
      <div
        className="panel row"
        style={{
          gap: '0.65rem',
          alignItems: 'center',
          justifyContent: 'flex-start',
          padding: '0.75rem 1rem',
        }}
      >
        <IconShieldCheck size={20} color="#16a34a" style={{ flexShrink: 0 }} aria-hidden />
        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyBanner}
        </p>
      </div>

      {/* Top KPI summary strip */}
      <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        <div className="stat">
          <span>{ui.statRmsLabel}</span>
          <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatDbfs(lang, currentRmsDbfs)} <small>{ui.unitDbfs}</small>
          </strong>
        </div>
        <div className="stat">
          <span>{ui.statPeakHoldLabel}</span>
          <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatDbfs(lang, stats.peakHoldDbfs)} <small>{ui.unitDbfs}</small>
          </strong>
        </div>
        <div className="stat">
          <span>{ui.statEstSplLabel}</span>
          <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatPlainNumber(lang, estSplDb)} <small>{ui.unitSpl}</small>
          </strong>
          <span className="meta">{ui.statSplNote}</span>
        </div>
        <div className="stat">
          <span>{ui.statHealthLabel}</span>
          <strong style={{ color: activeHealthColor, fontSize: '1rem' }}>
            {activeHealthLabel}
          </strong>
          <span className="meta">{statusBadgeText}</span>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="panel row"
          style={{
            gap: '0.6rem',
            justifyContent: 'flex-start',
            borderColor: '#dc2626',
            color: '#dc2626',
            padding: '0.75rem 1rem',
          }}
        >
          <IconAlertTriangle size={18} style={{ flexShrink: 0 }} aria-hidden />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main split workspace */}
      <div className="split">
        {/* Left: Controls */}
        <section className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconHeadphones size={20} aria-hidden />
              {ui.modeHeading}
            </h2>
          </div>

          <div className="actions" role="group" aria-label={ui.modeHeading}>
            <button
              type="button"
              className={sourceMode === 'live' ? 'btn primary' : 'btn'}
              onClick={() => handleModeSwitch('live')}
              aria-pressed={sourceMode === 'live'}
            >
              <IconVolume size={18} aria-hidden />
              {ui.modeLive}
            </button>
            <button
              type="button"
              className={sourceMode === 'demo' ? 'btn primary' : 'btn'}
              onClick={() => handleModeSwitch('demo')}
              aria-pressed={sourceMode === 'demo'}
            >
              <IconWaveSine size={18} aria-hidden />
              {ui.modeDemo}
            </button>
          </div>

          {sourceMode === 'live' ? (
            <div className="stack">
              <div className="actions">
                <button
                  type="button"
                  className={isMicActive ? 'btn' : 'btn primary'}
                  onClick={() => (isMicActive ? stopAll() : void startLiveMic())}
                >
                  {isMicActive ? <IconPlayerStop size={18} aria-hidden /> : <IconPlayerPlay size={18} aria-hidden />}
                  {isMicActive ? ui.stopMic : ui.startMic}
                </button>
                <button type="button" className="btn" onClick={handleResetPeak}>
                  <IconRefresh size={18} aria-hidden />
                  {ui.resetPeak}
                </button>
              </div>

              <label className="stack" style={{ gap: '0.3rem' }}>
                <span>{ui.deviceLabel}</span>
                <select
                  value={selectedDeviceId}
                  onChange={(e) => setSelectedDeviceId(e.target.value)}
                  aria-label={ui.deviceLabel}
                >
                  <option value="">{ui.deviceDefault}</option>
                  {devices.map((dev) => (
                    <option key={dev.deviceId} value={dev.deviceId}>
                      {dev.label}
                    </option>
                  ))}
                </select>
              </label>

              <fieldset className="stack" style={{ border: '1px solid currentColor', borderRadius: '0.5rem', padding: '0.65rem 0.85rem', opacity: 0.9, gap: '0.45rem' }}>
                <legend className="meta" style={{ padding: '0 0.35rem' }}>
                  {ui.processingHeading}
                </legend>
                <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={echoCancellation}
                    onChange={(e) => setEchoCancellation(e.target.checked)}
                  />
                  <span>{ui.echoCancellationLabel}</span>
                </label>
                <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={noiseSuppression}
                    onChange={(e) => setNoiseSuppression(e.target.checked)}
                  />
                  <span>{ui.noiseSuppressionLabel}</span>
                </label>
                <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={autoGainControl}
                    onChange={(e) => setAutoGainControl(e.target.checked)}
                  />
                  <span>{ui.autoGainControlLabel}</span>
                </label>
                <p className="meta" style={{ margin: '0.2rem 0 0' }}>
                  {ui.processingNote}
                </p>
              </fieldset>
            </div>
          ) : (
            <div className="stack">
              <div className="actions">
                <button
                  type="button"
                  className={isDemoPlaying ? 'btn' : 'btn primary'}
                  onClick={() => (isDemoPlaying ? stopAll() : startDemoLoop())}
                >
                  {isDemoPlaying ? <IconPlayerStop size={18} aria-hidden /> : <IconPlayerPlay size={18} aria-hidden />}
                  {isDemoPlaying ? ui.stopDemo : ui.playDemo}
                </button>
                <button type="button" className="btn" onClick={handleResetPeak}>
                  <IconRefresh size={18} aria-hidden />
                  {ui.resetPeak}
                </button>
              </div>

              <label className="stack" style={{ gap: '0.3rem' }}>
                <span>{ui.scenarioLabel}</span>
                <select
                  value={demoScenario}
                  onChange={(e) => handleScenarioChange(e.target.value as DemoScenarioId)}
                  aria-label={ui.scenarioLabel}
                >
                  {DEMO_SCENARIO_IDS.map((id) => (
                    <option key={id} value={id}>
                      {getScenarioLabel(id, ui)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <div className="stack" style={{ gap: '0.35rem' }}>
            <Range
              label={ui.calibrationLabel}
              value={calibrationOffsetDb}
              min={MIN_CALIBRATION_OFFSET_DB}
              max={MAX_CALIBRATION_OFFSET_DB}
              step={0.5}
              unit={` ${ui.unitDb}`}
              onChange={handleCalibrationChange}
            />
            <p className="meta" style={{ margin: 0 }}>
              {ui.calibrationNote}
            </p>
          </div>

          <div className="actions">
            <button type="button" className="btn" onClick={handleResetSession}>
              <IconRefresh size={18} aria-hidden />
              {ui.resetSession}
            </button>
            <Copy text={reportText} common={common}>
              {ui.copyReport}
            </Copy>
            <Download
              common={common}
              text={csvText}
              name={ui.csvFilename}
              type="text/csv"
            />
          </div>
        </section>

        {/* Right: VU Meter, Precision Readouts, Scrolling History, Spectrum */}
        <section className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <div>
              <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconActivity size={20} aria-hidden />
                {ui.meterHeading}
              </h2>
              <p className="meta" style={{ margin: '0.2rem 0 0' }}>
                {ui.meterSubtext}
              </p>
            </div>
            {stats.clipEvents > 0 && (
              <span
                className="meta"
                style={{
                  color: '#ffffff',
                  backgroundColor: '#dc2626',
                  padding: '0.2rem 0.6rem',
                  borderRadius: '999px',
                  fontWeight: 600,
                }}
              >
                {ui.clipAlertBadge}
              </span>
            )}
          </div>

          {/* Horizontal dBFS VU Meter SVG */}
          <svg
            viewBox={`0 0 ${VU_WIDTH} ${VU_HEIGHT}`}
            role="img"
            aria-label={ui.meterAria}
            style={{ width: '100%', height: 'auto', display: 'block' }}
          >
            {/* Ideal voice target band highlight behind meter */}
            <rect
              x={voiceStartX}
              y={VU_BAR_Y - 12}
              width={Math.max(2, voiceEndX - voiceStartX)}
              height={VU_BAR_H + 24}
              rx={4}
              fill="#16a34a"
              fillOpacity={0.14}
              stroke="#16a34a"
              strokeOpacity={0.45}
              strokeWidth={1}
              strokeDasharray="3 2"
            />

            {/* Meter track background */}
            <rect
              x={VU_PAD_X}
              y={VU_BAR_Y}
              width={vuInnerW}
              height={VU_BAR_H}
              rx={6}
              fill="currentColor"
              fillOpacity={0.12}
            />

            {/* Zone background tint */}
            <rect
              x={voiceEndX}
              y={VU_BAR_Y}
              width={Math.max(1, clipStartX - voiceEndX)}
              height={VU_BAR_H}
              fill="#d97706"
              fillOpacity={0.18}
            />
            <rect
              x={clipStartX}
              y={VU_BAR_Y}
              width={Math.max(2, VU_PAD_X + vuInnerW - clipStartX)}
              height={VU_BAR_H}
              rx={2}
              fill="#dc2626"
              fillOpacity={0.28}
            />

            {/* Live RMS bar */}
            <rect
              x={VU_PAD_X}
              y={VU_BAR_Y}
              width={rmsBarW}
              height={VU_BAR_H}
              rx={6}
              fill={activeHealthColor}
            />

            {/* Peak hold vertical marker */}
            <line
              x1={peakHoldX}
              y1={VU_BAR_Y - 5}
              x2={peakHoldX}
              y2={VU_BAR_Y + VU_BAR_H + 5}
              stroke={stats.peakHoldDbfs >= CLIP_THRESHOLD_DBFS ? '#dc2626' : '#0f172a'}
              strokeWidth={3}
              strokeLinecap="round"
            />
            <line
              x1={peakHoldX}
              y1={VU_BAR_Y - 5}
              x2={peakHoldX}
              y2={VU_BAR_Y + VU_BAR_H + 5}
              stroke={stats.peakHoldDbfs >= CLIP_THRESHOLD_DBFS ? '#fecaca' : '#f8fafc'}
              strokeWidth={1.2}
              strokeLinecap="round"
            />

            {/* Reference scale ticks and labels */}
            {VU_TICKS.map((tick) => {
              const x = xForDb(tick);
              const showLabel = tick !== -0.5;
              const labelText = tick < 0 ? `\u2212${Math.abs(tick)}` : '0';
              return (
                <g key={`vu-${tick}`}>
                  <line
                    x1={x}
                    y1={VU_BAR_Y + VU_BAR_H}
                    x2={x}
                    y2={VU_BAR_Y + VU_BAR_H + (tick === VOICE_MIN_DBFS || tick === VOICE_MAX_DBFS ? 9 : 6)}
                    stroke="currentColor"
                    strokeOpacity={0.45}
                    strokeWidth={1}
                  />
                  {showLabel && (
                    <text
                      x={x}
                      y={VU_BAR_Y + VU_BAR_H + 24}
                      textAnchor={tick === -96 ? 'start' : tick === 0 ? 'end' : 'middle'}
                      fontSize={12}
                      fill="currentColor"
                      fillOpacity={0.8}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {labelText}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Compact legend */}
          <div className="row" style={{ gap: '0.85rem', flexWrap: 'wrap', justifyContent: 'flex-start' }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: '#0284c7', display: 'inline-block' }} />
              {ui.legendQuiet}
            </span>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: '#16a34a', display: 'inline-block' }} />
              {ui.legendVoice}
            </span>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: '#d97706', display: 'inline-block' }} />
              {ui.legendHot}
            </span>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: '#dc2626', display: 'inline-block' }} />
              {ui.legendClip}
            </span>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 3, height: 11, background: 'currentColor', display: 'inline-block' }} />
              {ui.legendPeakTick}
            </span>
          </div>

          {/* Precision acoustic readouts grid */}
          <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))' }}>
            <div className="stat">
              <span>{ui.readoutMinLabel}</span>
              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.05rem' }}>
                {formatDbfs(lang, stats.minDbfs)} {ui.unitDbfs}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.readoutMaxLabel}</span>
              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.05rem' }}>
                {formatDbfs(lang, stats.maxDbfs)} {ui.unitDbfs}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.readoutAvgLabel}</span>
              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.05rem' }}>
                {formatDbfs(lang, stats.avgDbfs)} {ui.unitDbfs}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.readoutFloorLabel}</span>
              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.05rem' }}>
                {formatDbfs(lang, stats.noiseFloorDbfs)} {ui.unitDbfs}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.readoutCrestLabel}</span>
              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.05rem' }}>
                {formatPlainNumber(lang, currentCrestDb)} {ui.unitDb}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.readoutClipsLabel}</span>
              <strong
                dir="ltr"
                style={{
                  fontVariantNumeric: 'tabular-nums',
                  fontSize: '1.05rem',
                  color: stats.clipEvents > 0 ? '#dc2626' : undefined,
                }}
              >
                {formatInt(lang, stats.clipEvents)}
              </strong>
              <span className="meta">
                {replaceToken(ui.readoutClippedSamples, '{count}', formatInt(lang, stats.clippedSamplesTotal))}
              </span>
            </div>
          </div>

          {/* Scrolling History SVG */}
          <div className="stack" style={{ gap: '0.25rem' }}>
            <h3 style={{ margin: 0 }}>{ui.historyHeading}</h3>
            <p className="meta" style={{ margin: 0 }}>{ui.historySubtext}</p>
            <svg
              viewBox={`0 0 ${HIST_WIDTH} ${HIST_HEIGHT}`}
              role="img"
              aria-label={ui.historyAria}
              style={{ width: '100%', height: 'auto', display: 'block' }}
            >
              {/* Shaded ideal voice band */}
              <rect
                x={HIST_PAD_X}
                y={histYForDb(VOICE_MAX_DBFS)}
                width={histInnerW}
                height={Math.max(2, histYForDb(VOICE_MIN_DBFS) - histYForDb(VOICE_MAX_DBFS))}
                fill="#16a34a"
                fillOpacity={0.14}
              />

              {/* Horizontal gridlines */}
              {HIST_GRID_DBS.map((db) => {
                const y = histYForDb(db);
                return (
                  <g key={`h-${db}`}>
                    <line
                      x1={HIST_PAD_X}
                      y1={y}
                      x2={HIST_PAD_X + histInnerW}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity={0.18}
                      strokeWidth={1}
                      strokeDasharray="4 3"
                    />
                    <text
                      x={HIST_PAD_X - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize={11}
                      fill="currentColor"
                      fillOpacity={0.75}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {`\u2212${Math.abs(db)}`}
                    </text>
                  </g>
                );
              })}

              {/* Border */}
              <rect
                x={HIST_PAD_X}
                y={HIST_PAD_Y}
                width={histInnerW}
                height={histInnerH}
                fill="none"
                stroke="currentColor"
                strokeOpacity={0.22}
                strokeWidth={1}
                rx={4}
              />

              {/* History polyline */}
              {histMappedPoints && (
                <polyline
                  points={histMappedPoints}
                  fill="none"
                  stroke={activeHealthColor}
                  strokeWidth={2.4}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}
            </svg>
          </div>

          {/* Live FFT Frequency Spectrum Canvas */}
          <div className="stack" style={{ gap: '0.25rem' }}>
            <h3 style={{ margin: 0 }}>{ui.spectrumHeading}</h3>
            <p className="meta" style={{ margin: 0 }}>{ui.spectrumSubtext}</p>
            <canvas
              ref={canvasRef}
              role="img"
              aria-label={ui.spectrumAria}
              style={{ width: '100%', height: '132px', display: 'block', borderRadius: '0.5rem' }}
            />
          </div>
        </section>
      </div>

      {/* Bottom Split: Diagnostic Checklist & Reference Table */}
      <div className="split">
        <section className="panel stack">
          <div>
            <h2 style={{ margin: 0 }}>{ui.diagnosticsHeading}</h2>
            <p className="meta" style={{ margin: '0.2rem 0 0' }}>{ui.diagnosticsSubtext}</p>
          </div>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '0.55rem' }}>
            {diagnostics.map((check) => (
              <li
                key={check.id}
                className="row"
                style={{
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.5rem 0.7rem',
                  border: '1px solid rgba(148, 163, 184, 0.28)',
                  borderRadius: '0.5rem',
                }}
              >
                <span className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start', alignItems: 'center' }}>
                  <DiagnosticIcon status={check.status} />
                  <span>{getDiagnosticTitle(check.id, ui)}</span>
                </span>
                <span className="row" style={{ gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {getDiagDetail(check.id)}
                  </span>
                  <strong
                    style={{
                      color: getDiagnosticColor(check.status),
                      fontSize: '0.85rem',
                    }}
                  >
                    {getDiagnosticStatusLabel(check.status, ui)}
                  </strong>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel stack">
          <div>
            <h2 style={{ margin: 0 }}>{ui.referenceHeading}</h2>
            <p className="meta" style={{ margin: '0.2rem 0 0' }}>{ui.referenceSubtext}</p>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colEnvironment}</th>
                  <th>{ui.colSpl}</th>
                  <th>{ui.colDbfs}</th>
                  <th>{ui.colZone}</th>
                </tr>
              </thead>
              <tbody>
                {REFERENCE_LEVELS.map((row) => (
                  <tr key={row.id}>
                    <td>{getReferenceName(row.id, ui)}</td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatInt(lang, row.splDb)} {ui.unitDb}
                    </td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatDbfs(lang, row.typicalDbfs, row.typicalDbfs % 1 === 0 ? 0 : 1)} {ui.unitDbfs}
                    </td>
                    <td>
                      <strong style={{ color: getZoneColor(row.zone) }}>
                        {getZoneLabel(row.zone, ui)}
                      </strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
