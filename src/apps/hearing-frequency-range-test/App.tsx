import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconFlag,
  IconHeadphones,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconShieldCheck,
  IconVolume,
  IconWaveSine,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  AGE_BENCHMARKS,
  CHANNELS,
  DEFAULT_SWEEP_DURATION_SEC,
  DEFAULT_VOLUME_PCT,
  MANUAL_FREQUENCIES_HZ,
  MAX_FREQ_HZ,
  MAX_SAFE_VOLUME_PCT,
  MIN_FREQ_HZ,
  MIN_SWEEP_DURATION_SEC,
  MAX_SWEEP_DURATION_SEC,
  MIN_VOLUME_PCT,
  MOSQUITO_FREQ_HZ,
  MUSIC_MAX_HZ,
  MUSIC_MIN_HZ,
  SPECTRUM_AXIS_TICKS,
  SPECTRUM_ZONES,
  SPEECH_MAX_HZ,
  SPEECH_MIN_HZ,
  applyManualBandStatus,
  applyThresholdMark,
  buildCsvReport,
  buildSummaryReport,
  clampFrequency,
  clampSweepDuration,
  clampVolumePct,
  compareToAgeBenchmark,
  countManualBands,
  createInitialManualMap,
  createInitialThresholds,
  estimateAgeBand,
  formatFreqWithUnit,
  formatShortFreq,
  freqToLogRatio,
  freqToSweepProgress,
  getAgeBenchmarkById,
  getBestLowerLimit,
  getBestUpperLimit,
  getChannelPan,
  getEarAsymmetryHz,
  getEffectiveThresholds,
  getVolumeSafetyLevel,
  octaveSpan,
  roundDisplayFreq,
  sweepProgressToFreq,
  validateSettings,
  volumePctToSafeGain,
  type AgeBandId,
  type BandStatus,
  type BoundType,
  type ChannelMode,
  type ComparisonStatus,
  type ManualBandMap,
  type ResultsByChannel,
  type SweepDirection,
  type TestMode,
  type ValidationErrorCode,
} from './hearing';

type AudioWindow = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

type AudioEngineNodes = {
  ctx: AudioContext;
  osc: OscillatorNode;
  envGain: GainNode;
  panner: StereoPannerNode | null;
  compressor: DynamicsCompressorNode;
  masterGain: GainNode;
};

const FADE_IN_SEC = 0.035;
const FADE_OUT_SEC = 0.04;

const SPECTRUM_W = 680;
const SPECTRUM_H = 224;
const SPECTRUM_LEFT = 32;
const SPECTRUM_RIGHT = 652;
const SPECTRUM_INNER_W = SPECTRUM_RIGHT - SPECTRUM_LEFT;
const SPECTRUM_BAR_Y = 74;
const SPECTRUM_BAR_H = 74;

const AGE_CHART_W = 640;
const AGE_CHART_H = 248;
const AGE_LABEL_W = 66;
const AGE_PLOT_X = 76;
const AGE_PLOT_RIGHT = 610;
const AGE_PLOT_W = AGE_PLOT_RIGHT - AGE_PLOT_X;
const AGE_MIN_KHZ = 6;
const AGE_MAX_KHZ = 20;

const AGE_TICKS_KHZ: readonly number[] = [6, 8, 10, 12, 14, 16, 18, 20];

const CHANNEL_COLOR: Record<ChannelMode, string> = {
  both: '#6366f1',
  left: '#0ea5e9',
  right: '#ec4899',
};

function fmtFixed(lang: AppProps['lang'], value: number, digits = 2): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtHzDisplay(lang: AppProps['lang'], freqHz: number): string {
  if (freqHz >= 1000) {
    const khz = freqHz / 1000;
    const digits = Math.abs(khz - Math.round(khz)) < 0.005 ? 0 : 2;
    return `${formatNumber(lang, khz, {
      minimumFractionDigits: 0,
      maximumFractionDigits: digits,
    })} kHz`;
  }
  const rounded = freqHz < 100 ? Math.round(freqHz * 10) / 10 : Math.round(freqHz);
  return `${formatNumber(lang, rounded, {
    minimumFractionDigits: 0,
    maximumFractionDigits: rounded < 100 && !Number.isInteger(rounded) ? 1 : 0,
  })} Hz`;
}

function spectrumX(freqHz: number): number {
  return SPECTRUM_LEFT + freqToLogRatio(freqHz) * SPECTRUM_INNER_W;
}

function ageChartX(freqHz: number): number {
  const khz = Math.min(AGE_MAX_KHZ, Math.max(AGE_MIN_KHZ, freqHz / 1000));
  return AGE_PLOT_X + ((khz - AGE_MIN_KHZ) / (AGE_MAX_KHZ - AGE_MIN_KHZ)) * AGE_PLOT_W;
}

function getComparisonLabel(status: ComparisonStatus, ui: Record<string, string>): string {
  if (status === 'above') return ui.statusAbove;
  if (status === 'within') return ui.statusWithin;
  if (status === 'below') return ui.statusBelow;
  return ui.statusUnknown;
}

function getValidationText(code: ValidationErrorCode, ui: Record<string, string>): string {
  if (code === 'invalid_volume') return ui.invalidVolumeError;
  if (code === 'invalid_duration') return ui.invalidDurationError;
  return ui.invalidFrequencyError;
}

export default function App({ lang, ui, common }: AppProps) {
  const isRtl = getLocale(lang).dir === 'rtl';

  const [mode, setMode] = useState<TestMode>('sweep');
  const [channel, setChannel] = useState<ChannelMode>('both');
  const [volumePct, setVolumePct] = useState<number>(DEFAULT_VOLUME_PCT);
  const [ageBandId, setAgeBandId] = useState<AgeBandId>('20s');
  const [sweepDirection, setSweepDirection] = useState<SweepDirection>('up');
  const [sweepDurationSec, setSweepDurationSec] = useState<number>(DEFAULT_SWEEP_DURATION_SEC);
  const [durationInput, setDurationInput] = useState<string>(String(DEFAULT_SWEEP_DURATION_SEC));

  const [activeFreqHz, setActiveFreqHz] = useState<number>(1000);
  const [customFreqInput, setCustomFreqInput] = useState<string>('1000');
  const [sweepProgress, setSweepProgress] = useState<number>(0);
  const [sweepState, setSweepState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [manualPlaying, setManualPlaying] = useState<boolean>(false);
  const [audioUnavailable, setAudioUnavailable] = useState<boolean>(false);
  const [errorCode, setErrorCode] = useState<ValidationErrorCode | null>(null);

  const [thresholds, setThresholds] = useState<ResultsByChannel>(() => createInitialThresholds());
  const [manualMap, setManualMap] = useState<ManualBandMap>(() => createInitialManualMap());

  const audioRef = useRef<AudioEngineNodes | null>(null);
  const rafRef = useRef<number | null>(null);
  const sweepStartTimeRef = useRef<number>(0);
  const sweepStartProgressRef = useRef<number>(0);
  const stopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const effectiveThresholds = useMemo(
    () => getEffectiveThresholds(thresholds, manualMap),
    [thresholds, manualMap],
  );
  const bestUpperHz = useMemo(() => getBestUpperLimit(effectiveThresholds), [effectiveThresholds]);
  const bestLowerHz = useMemo(() => getBestLowerLimit(effectiveThresholds), [effectiveThresholds]);
  const estimatedBand = useMemo(() => estimateAgeBand(bestUpperHz), [bestUpperHz]);
  const selectedBenchmark = useMemo(() => getAgeBenchmarkById(ageBandId), [ageBandId]);
  const earAsymmetryHz = useMemo(() => getEarAsymmetryHz(effectiveThresholds), [effectiveThresholds]);
  const manualCounts = useMemo(() => countManualBands(manualMap[channel]), [manualMap, channel]);
  const safetyLevel = getVolumeSafetyLevel(volumePct);

  const isAudioActive = sweepState === 'playing' || manualPlaying;

  const cancelRaf = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const clearStopTimeout = useCallback(() => {
    if (stopTimeoutRef.current !== null) {
      clearTimeout(stopTimeoutRef.current);
      stopTimeoutRef.current = null;
    }
  }, []);

  const teardownAudioImmediate = useCallback(() => {
    clearStopTimeout();
    const nodes = audioRef.current;
    audioRef.current = null;
    if (!nodes) return;
    try {
      nodes.osc.stop();
    } catch {
      // Oscillator may already be stopped
    }
    try {
      nodes.osc.disconnect();
      nodes.envGain.disconnect();
      nodes.panner?.disconnect();
      nodes.compressor.disconnect();
      nodes.masterGain.disconnect();
    } catch {
      // Ignore disconnect errors during teardown
    }
    try {
      void nodes.ctx.close();
    } catch {
      // Ignore close errors
    }
  }, [clearStopTimeout]);

  const stopToneSoftly = useCallback(() => {
    clearStopTimeout();
    const nodes = audioRef.current;
    if (!nodes) return;
    try {
      const now = nodes.ctx.currentTime;
      nodes.envGain.gain.cancelScheduledValues(now);
      nodes.envGain.gain.setValueAtTime(nodes.envGain.gain.value, now);
      nodes.envGain.gain.linearRampToValueAtTime(0.0001, now + FADE_OUT_SEC);
      stopTimeoutRef.current = setTimeout(() => {
        teardownAudioImmediate();
      }, Math.ceil((FADE_OUT_SEC + 0.03) * 1000));
    } catch {
      teardownAudioImmediate();
    }
  }, [clearStopTimeout, teardownAudioImmediate]);

  const startOrUpdateTone = useCallback(
    (freqHz: number, targetChannel: ChannelMode, targetVolumePct: number) => {
      const clampedFreq = clampFrequency(freqHz);
      const gainValue = volumePctToSafeGain(targetVolumePct);
      const panValue = getChannelPan(targetChannel);

      if (audioRef.current) {
        const nodes = audioRef.current;
        try {
          const now = nodes.ctx.currentTime;
          nodes.osc.frequency.setValueAtTime(clampedFreq, now);
          nodes.masterGain.gain.setValueAtTime(gainValue, now);
          nodes.panner?.pan.setValueAtTime(panValue, now);
          nodes.envGain.gain.cancelScheduledValues(now);
          nodes.envGain.gain.setValueAtTime(Math.max(0.0001, nodes.envGain.gain.value), now);
          nodes.envGain.gain.linearRampToValueAtTime(1, now + 0.02);
        } catch {
          // Keep visual fallback running
        }
        return;
      }

      clearStopTimeout();
      const win = typeof window !== 'undefined' ? (window as AudioWindow) : null;
      const AudioCtor = win ? win.AudioContext || win.webkitAudioContext : undefined;
      if (!AudioCtor) {
        setAudioUnavailable(true);
        return;
      }

      try {
        const ctx = new AudioCtor();
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(clampedFreq, ctx.currentTime);

        const envGain = ctx.createGain();
        envGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        envGain.gain.linearRampToValueAtTime(1, ctx.currentTime + FADE_IN_SEC);

        const panner =
          typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
        if (panner) {
          panner.pan.setValueAtTime(panValue, ctx.currentTime);
        }

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-18, ctx.currentTime);
        compressor.knee.setValueAtTime(18, ctx.currentTime);
        compressor.ratio.setValueAtTime(6, ctx.currentTime);
        compressor.attack.setValueAtTime(0.005, ctx.currentTime);
        compressor.release.setValueAtTime(0.1, ctx.currentTime);

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(gainValue, ctx.currentTime);

        osc.connect(envGain);
        if (panner) {
          envGain.connect(panner);
          panner.connect(compressor);
        } else {
          envGain.connect(compressor);
        }
        compressor.connect(masterGain);
        masterGain.connect(ctx.destination);

        osc.start(ctx.currentTime);
        audioRef.current = { ctx, osc, envGain, panner, compressor, masterGain };
        setAudioUnavailable(false);
      } catch {
        setAudioUnavailable(true);
      }
    },
    [clearStopTimeout],
  );

  // Sync live volume and channel changes cleanly while playing
  useEffect(() => {
    const nodes = audioRef.current;
    if (!nodes) return;
    try {
      const now = nodes.ctx.currentTime;
      nodes.masterGain.gain.setTargetAtTime(volumePctToSafeGain(volumePct), now, 0.015);
      nodes.panner?.pan.setTargetAtTime(getChannelPan(channel), now, 0.015);
    } catch {
      // Ignore audio param race
    }
  }, [volumePct, channel]);

  // Tear down audio and animation frame cleanly on unmount
  useEffect(() => {
    return () => {
      cancelRaf();
      teardownAudioImmediate();
    };
  }, [cancelRaf, teardownAudioImmediate]);

  // Drive smooth logarithmic sweep animation + oscillator updates
  useEffect(() => {
    if (sweepState !== 'playing') {
      cancelRaf();
      return;
    }

    const durationMs = sweepDurationSec * 1000;
    const step = (now: number) => {
      const elapsed = now - sweepStartTimeRef.current;
      const nextProgress = Math.min(1, sweepStartProgressRef.current + elapsed / durationMs);
      const nextFreq = sweepProgressToFreq(nextProgress, sweepDirection);

      setSweepProgress(nextProgress);
      setActiveFreqHz(nextFreq);

      const nodes = audioRef.current;
      if (nodes) {
        try {
          nodes.osc.frequency.setValueAtTime(nextFreq, nodes.ctx.currentTime);
        } catch {
          // Ignore scheduling error
        }
      }

      if (nextProgress >= 1) {
        cancelRaf();
        setSweepState('idle');
        stopToneSoftly();
        return;
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => cancelRaf();
  }, [sweepState, sweepDurationSec, sweepDirection, cancelRaf, stopToneSoftly]);

  const stopAllPlayback = useCallback(() => {
    cancelRaf();
    setSweepState('idle');
    setManualPlaying(false);
    stopToneSoftly();
  }, [cancelRaf, stopToneSoftly]);

  const handleModeChange = (nextMode: TestMode) => {
    if (nextMode === mode) return;
    stopAllPlayback();
    setErrorCode(null);
    setMode(nextMode);
    if (nextMode === 'sweep') {
      const initFreq = sweepProgressToFreq(0, sweepDirection);
      setSweepProgress(0);
      setActiveFreqHz(initFreq);
    } else {
      setCustomFreqInput(String(Math.round(activeFreqHz)));
    }
  };

  const handleDirectionChange = (nextDir: SweepDirection) => {
    stopAllPlayback();
    setSweepDirection(nextDir);
    setSweepProgress(0);
    setActiveFreqHz(sweepProgressToFreq(0, nextDir));
  };

  const handleStartOrResumeSweep = () => {
    const check = validateSettings({ volumePct, sweepDurationSec });
    if (!check.ok) {
      setErrorCode(check.code);
      return;
    }
    setErrorCode(null);
    setManualPlaying(false);

    const startProgress = sweepState === 'paused' && sweepProgress < 1 ? sweepProgress : 0;
    const startFreq = sweepProgressToFreq(startProgress, sweepDirection);
    sweepStartProgressRef.current = startProgress;
    sweepStartTimeRef.current = performance.now();
    setSweepProgress(startProgress);
    setActiveFreqHz(startFreq);
    setSweepState('playing');
    startOrUpdateTone(startFreq, channel, volumePct);
  };

  const handlePauseSweep = () => {
    cancelRaf();
    setSweepState('paused');
    stopToneSoftly();
  };

  const handleStopSweep = () => {
    cancelRaf();
    setSweepState('idle');
    setSweepProgress(0);
    setActiveFreqHz(sweepProgressToFreq(0, sweepDirection));
    stopToneSoftly();
  };

  const handleSeekSweep = (nextProgress: number) => {
    const clampedProgress = Math.min(1, Math.max(0, nextProgress));
    const nextFreq = sweepProgressToFreq(clampedProgress, sweepDirection);
    setSweepProgress(clampedProgress);
    setActiveFreqHz(nextFreq);
    sweepStartProgressRef.current = clampedProgress;
    sweepStartTimeRef.current = performance.now();
    const nodes = audioRef.current;
    if (nodes && sweepState === 'playing') {
      try {
        nodes.osc.frequency.setValueAtTime(nextFreq, nodes.ctx.currentTime);
      } catch {
        // Ignore error
      }
    }
  };

  const handleMarkThreshold = (boundType: BoundType) => {
    setThresholds((prev) => applyThresholdMark(prev, channel, activeFreqHz, boundType));
  };

  const handleSelectManualFreq = (freqHz: number, autoPlay: boolean) => {
    setErrorCode(null);
    setActiveFreqHz(freqHz);
    setCustomFreqInput(String(freqHz));
    setSweepProgress(freqToSweepProgress(freqHz, sweepDirection));
    if (autoPlay) {
      setManualPlaying(true);
      startOrUpdateTone(freqHz, channel, volumePct);
    } else if (manualPlaying) {
      startOrUpdateTone(freqHz, channel, volumePct);
    }
  };

  const handleToggleManualPlay = () => {
    if (manualPlaying) {
      setManualPlaying(false);
      stopToneSoftly();
      return;
    }
    const parsed = Number(customFreqInput);
    const check = validateSettings({ volumePct, sweepDurationSec, customFreqHz: parsed });
    if (!check.ok) {
      setErrorCode(check.code);
      return;
    }
    setErrorCode(null);
    setActiveFreqHz(parsed);
    setManualPlaying(true);
    startOrUpdateTone(parsed, channel, volumePct);
  };

  const handleMarkManualBand = (status: BandStatus) => {
    const matched = MANUAL_FREQUENCIES_HZ.find((f) => Math.abs(f - activeFreqHz) < 0.5);
    if (matched !== undefined) {
      setManualMap((prev) => applyManualBandStatus(prev, channel, matched, status));
      return;
    }
    if (status === 'heard') {
      const current = effectiveThresholds[channel];
      const nextBound: BoundType =
        current.highHz === null || activeFreqHz >= current.highHz ? 'high' : 'low';
      setThresholds((prev) => applyThresholdMark(prev, channel, activeFreqHz, nextBound));
    }
  };

  const handleResetResults = () => {
    stopAllPlayback();
    setErrorCode(null);
    setThresholds(createInitialThresholds());
    setManualMap(createInitialManualMap());
  };

  const handleDurationInputChange = (raw: string) => {
    setDurationInput(raw);
    const parsed = Number(raw);
    if (!raw.trim() || !Number.isFinite(parsed) || parsed < MIN_SWEEP_DURATION_SEC || parsed > MAX_SWEEP_DURATION_SEC) {
      setErrorCode('invalid_duration');
      return;
    }
    setErrorCode(null);
    setSweepDurationSec(clampSweepDuration(parsed));
  };

  const handleCustomFreqInputChange = (raw: string) => {
    setCustomFreqInput(raw);
    const parsed = Number(raw);
    if (!raw.trim() || !Number.isFinite(parsed) || parsed < MIN_FREQ_HZ || parsed > MAX_FREQ_HZ) {
      setErrorCode('invalid_frequency');
      return;
    }
    setErrorCode(null);
    setActiveFreqHz(parsed);
    if (manualPlaying) {
      startOrUpdateTone(parsed, channel, volumePct);
    }
  };

  const channelLabels: Record<ChannelMode, string> = useMemo(
    () => ({
      both: ui.channelBoth,
      left: ui.channelLeft,
      right: ui.channelRight,
    }),
    [ui.channelBoth, ui.channelLeft, ui.channelRight],
  );

  const channelShortLabels: Record<ChannelMode, string> = useMemo(
    () => ({
      both: ui.channelShortBoth,
      left: ui.channelShortLeft,
      right: ui.channelShortRight,
    }),
    [ui.channelShortBoth, ui.channelShortLeft, ui.channelShortRight],
  );

  const statusLabels: Record<ComparisonStatus, string> = useMemo(
    () => ({
      above: ui.statusAbove,
      within: ui.statusWithin,
      below: ui.statusBelow,
      unknown: ui.statusUnknown,
    }),
    [ui.statusAbove, ui.statusWithin, ui.statusBelow, ui.statusUnknown],
  );

  const summaryText = useMemo(
    () =>
      buildSummaryReport({
        thresholds,
        manualMap,
        selectedAgeBand: ageBandId,
        volumePct,
        labels: {
          title: ui.reportTitle,
          disclaimer: ui.reportDisclaimer,
          volumeLabel: ui.volumeLabel,
          ageBandLabel: ui.ageBandLabel,
          typicalLabel: ui.reportTypical,
          channelLabels,
          notRecorded: ui.reportNotRecorded,
          octavesUnit: ui.octavesUnit,
          asymmetryLabel: ui.asymmetryLabel,
          estimatedBandLabel: ui.statEstimatedBand,
          statusLabels,
        },
      }),
    [
      thresholds,
      manualMap,
      ageBandId,
      volumePct,
      ui.reportTitle,
      ui.reportDisclaimer,
      ui.volumeLabel,
      ui.ageBandLabel,
      ui.reportTypical,
      ui.reportNotRecorded,
      ui.octavesUnit,
      ui.asymmetryLabel,
      ui.statEstimatedBand,
      channelLabels,
      statusLabels,
    ],
  );

  const csvText = useMemo(
    () =>
      buildCsvReport({
        thresholds,
        manualMap,
        selectedAgeBand: ageBandId,
        volumePct,
      }),
    [thresholds, manualMap, ageBandId, volumePct],
  );

  const activeSafetyText =
    safetyLevel === 'safe'
      ? ui.volumeLevelSafe
      : safetyLevel === 'moderate'
        ? ui.volumeLevelModerate
        : ui.volumeLevelCaution;

  const activeSafetyColor =
    safetyLevel === 'safe'
      ? '#16a34a'
      : safetyLevel === 'moderate'
        ? '#d97706'
        : '#dc2626';

  const activeManualMatch = MANUAL_FREQUENCIES_HZ.find((f) => Math.abs(f - activeFreqHz) < 0.5);
  const currentManualStatus: BandStatus =
    activeManualMatch !== undefined ? (manualMap[channel][activeManualMatch] ?? 'untested') : 'untested';

  const channelMarkerRows: { ch: ChannelMode; highHz: number | null; lowHz: number | null; yOffset: number }[] = [
    { ch: 'both', highHz: effectiveThresholds.both.highHz, lowHz: effectiveThresholds.both.lowHz, yOffset: -20 },
    { ch: 'left', highHz: effectiveThresholds.left.highHz, lowHz: effectiveThresholds.left.lowHz, yOffset: -6 },
    { ch: 'right', highHz: effectiveThresholds.right.highHz, lowHz: effectiveThresholds.right.lowHz, yOffset: 8 },
  ];

  const activeChannelLabel = channelLabels[channel];

  return (
    <div className="stack" style={{ direction: isRtl ? 'rtl' : 'ltr' }}>
      {/* Safety-first medical disclaimer banner */}
      <div
        className="panel"
        role="note"
        style={{
          borderInlineStart: '4px solid #d97706',
          background: 'rgba(245, 158, 11, 0.08)',
        }}
      >
        <div className="row" style={{ alignItems: 'flex-start', gap: '0.65rem', flexWrap: 'nowrap' }}>
          <IconAlertTriangle size={20} style={{ color: '#d97706', flexShrink: 0, marginTop: '0.1rem' }} aria-hidden />
          <div className="stack" style={{ gap: '0.25rem' }}>
            <strong style={{ fontSize: '0.95rem' }}>{ui.safetyHeading}</strong>
            <p className="meta" style={{ margin: 0, lineHeight: 1.5 }}>
              {ui.safetyBody}
            </p>
          </div>
        </div>
      </div>

      {audioUnavailable && (
        <div
          className="panel"
          role="status"
          style={{
            borderInlineStart: '4px solid #6366f1',
            paddingBlock: '0.65rem',
          }}
        >
          <p className="meta" style={{ margin: 0 }}>
            {ui.audioFallbackNote}
          </p>
        </div>
      )}

      {errorCode && (
        <div
          className="panel"
          role="alert"
          style={{
            borderInlineStart: '4px solid #dc2626',
            background: 'rgba(220, 38, 38, 0.08)',
            paddingBlock: '0.65rem',
          }}
        >
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#b91c1c', fontWeight: 600 }}>
            {getValidationText(errorCode, ui)}
          </p>
        </div>
      )}

      {/* Live readout KPI strip */}
      <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        <div className="panel stat">
          <span className="meta">{ui.statCurrentFreq}</span>
          <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.35rem' }}>
            {fmtHzDisplay(lang, roundDisplayFreq(activeFreqHz))}
          </strong>
        </div>
        <div className="panel stat">
          <span className="meta">{ui.statChannel}</span>
          <strong style={{ fontSize: '1.05rem' }}>{activeChannelLabel}</strong>
        </div>
        <div className="panel stat">
          <span className="meta">{ui.statRecordedSpan}</span>
          <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.05rem' }}>
            {bestLowerHz !== null && bestUpperHz !== null
              ? `${formatFreqWithUnit(bestLowerHz)}–${formatFreqWithUnit(bestUpperHz)}`
              : bestUpperHz !== null
                ? `≤ ${formatFreqWithUnit(bestUpperHz)}`
                : ui.statNoResult}
          </strong>
        </div>
        <div className="panel stat">
          <span className="meta">{ui.statEstimatedBand}</span>
          <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.15rem' }}>
            {estimatedBand ? estimatedBand.bandLabel : ui.statNoResult}
          </strong>
        </div>
      </div>

      {/* Main split layout */}
      <div className="split">
        {/* Left column: Controls & interactive test */}
        <section className="panel stack" aria-labelledby="controls-heading">
          <div className="row" style={{ gap: '0.5rem', alignItems: 'center' }}>
            <IconWaveSine size={20} aria-hidden />
            <h2 id="controls-heading" style={{ margin: 0, fontSize: '1.1rem' }}>
              {ui.controlsHeading}
            </h2>
          </div>

          {/* Mode tabs */}
          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.modeLabel}</span>
            <div className="actions" role="tablist" aria-label={ui.modeLabel}>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'sweep'}
                className={mode === 'sweep' ? 'btn primary' : 'btn'}
                onClick={() => handleModeChange('sweep')}
              >
                <IconWaveSine size={17} aria-hidden />
                {ui.modeSweep}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'manual'}
                className={mode === 'manual' ? 'btn primary' : 'btn'}
                onClick={() => handleModeChange('manual')}
              >
                <IconHeadphones size={17} aria-hidden />
                {ui.modeManual}
              </button>
            </div>
          </div>

          {/* Stereo ear panning selector */}
          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.channelLabel}</span>
            <div className="actions" role="group" aria-label={ui.channelLabel}>
              {CHANNELS.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  aria-pressed={channel === ch}
                  className={channel === ch ? 'btn primary' : 'btn'}
                  onClick={() => setChannel(ch)}
                  style={{ flex: '1 1 0', minWidth: '5.5rem', justifyContent: 'center' }}
                >
                  <IconHeadphones size={16} aria-hidden />
                  {channelShortLabels[ch]}
                </button>
              ))}
            </div>
          </div>

          {/* Safe volume control (hard-capped at 50%) */}
          <div className="stack" style={{ gap: '0.25rem' }}>
            <Range
              label={ui.volumeLabel}
              value={volumePct}
              min={MIN_VOLUME_PCT}
              max={MAX_SAFE_VOLUME_PCT}
              step={1}
              unit={ui.pctUnit}
              onChange={(val) => setVolumePct(clampVolumePct(val))}
            />
            <div className="row" style={{ gap: '0.35rem', alignItems: 'center' }}>
              <IconShieldCheck size={15} style={{ color: activeSafetyColor, flexShrink: 0 }} aria-hidden />
              <span className="meta" style={{ color: activeSafetyColor, fontWeight: 600 }}>
                {activeSafetyText}
              </span>
            </div>
          </div>

          {/* Age reference band selector */}
          <label className="stack" style={{ gap: '0.3rem' }}>
            <span className="meta">{ui.ageBandLabel}</span>
            <select
              value={ageBandId}
              onChange={(e) => setAgeBandId(e.target.value as AgeBandId)}
              style={{ width: '100%' }}
            >
              {AGE_BENCHMARKS.map((band) => (
                <option key={band.id} value={band.id}>
                  {`${band.bandLabel} (${formatFreqWithUnit(band.rangeLowHz)}–${formatFreqWithUnit(band.rangeHighHz)})`}
                </option>
              ))}
            </select>
            <span className="meta" style={{ fontSize: '0.8rem' }}>
              {ui.ageBandHint}
            </span>
          </label>

          {/* Sweep Mode UI */}
          {mode === 'sweep' ? (
            <div className="stack" style={{ gap: '0.85rem', borderTop: '1px solid var(--border)', paddingTop: '0.85rem' }}>
              <label className="stack" style={{ gap: '0.3rem' }}>
                <span className="meta">{ui.directionLabel}</span>
                <select
                  value={sweepDirection}
                  onChange={(e) => handleDirectionChange(e.target.value as SweepDirection)}
                >
                  <option value="up">{ui.directionUp}</option>
                  <option value="down">{ui.directionDown}</option>
                </select>
              </label>

              <div className="pair" style={{ alignItems: 'end' }}>
                <Range
                  label={ui.durationLabel}
                  value={sweepDurationSec}
                  min={MIN_SWEEP_DURATION_SEC}
                  max={MAX_SWEEP_DURATION_SEC}
                  step={5}
                  unit={` ${ui.secUnit}`}
                  onChange={(val) => {
                    const clamped = clampSweepDuration(val);
                    setSweepDurationSec(clamped);
                    setDurationInput(String(clamped));
                    setErrorCode(null);
                  }}
                />
                <label className="stack" style={{ gap: '0.25rem' }}>
                  <span className="meta">{ui.durationInputLabel}</span>
                  <input
                    type="number"
                    min={MIN_SWEEP_DURATION_SEC}
                    max={MAX_SWEEP_DURATION_SEC}
                    value={durationInput}
                    onChange={(e) => handleDurationInputChange(e.target.value)}
                    dir="ltr"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  />
                </label>
              </div>

              {/* Progress / interactive log scrub */}
              <div className="stack" style={{ gap: '0.25rem' }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="meta">{ui.sweepProgressLabel}</span>
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatPercent(lang, sweepProgress)}
                  </strong>
                </div>
                <input
                  type="range"
                  aria-label={ui.sweepProgressLabel}
                  min={0}
                  max={1000}
                  step={1}
                  value={Math.round(sweepProgress * 1000)}
                  onChange={(e) => handleSeekSweep(Number(e.target.value) / 1000)}
                />
              </div>

              {/* Transport controls */}
              <div className="actions">
                {sweepState === 'playing' ? (
                  <button type="button" className="btn primary" onClick={handlePauseSweep}>
                    <IconPlayerPause size={18} aria-hidden />
                    {ui.pauseSweep}
                  </button>
                ) : (
                  <button type="button" className="btn primary" onClick={handleStartOrResumeSweep}>
                    <IconPlayerPlay size={18} aria-hidden />
                    {sweepState === 'paused' ? ui.resumeSweep : ui.playSweep}
                  </button>
                )}
                <button
                  type="button"
                  className="btn"
                  disabled={sweepState === 'idle' && sweepProgress === 0}
                  onClick={handleStopSweep}
                >
                  <IconPlayerStop size={18} aria-hidden />
                  {ui.stopSweep}
                </button>
              </div>

              {/* Big Threshold Marking buttons */}
              <div className="stack" style={{ gap: '0.45rem' }}>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => handleMarkThreshold('high')}
                  style={{
                    width: '100%',
                    justifyContent: 'center',
                    paddingBlock: '0.8rem',
                    fontSize: '0.96rem',
                    fontWeight: 700,
                  }}
                >
                  <IconFlag size={19} aria-hidden />
                  {ui.markHighButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleMarkThreshold('low')}
                  style={{
                    width: '100%',
                    justifyContent: 'center',
                    paddingBlock: '0.68rem',
                  }}
                >
                  <IconVolume size={18} aria-hidden />
                  {ui.markLowButton}
                </button>
                <p className="meta" style={{ margin: 0, fontSize: '0.82rem' }}>
                  {ui.markHint}
                </p>
              </div>
            </div>
          ) : (
            /* Manual Band Check Mode UI */
            <div className="stack" style={{ gap: '0.85rem', borderTop: '1px solid var(--border)', paddingTop: '0.85rem' }}>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.95rem' }}>{ui.manualHeading}</strong>
                <span
                  className="meta"
                  aria-label={ui.manualCountSummary}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {`${manualCounts.heard} ${ui.manualCountHeard} · ${manualCounts.notHeard} ${ui.manualCountNotHeard} · ${manualCounts.untested} ${ui.manualCountUntested}`}
                </span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(66px, 1fr))',
                  gap: '0.4rem',
                }}
              >
                {MANUAL_FREQUENCIES_HZ.map((freq) => {
                  const status = manualMap[channel][freq] ?? 'untested';
                  const isSelected = Math.abs(activeFreqHz - freq) < 0.5;
                  let borderColor = 'var(--border)';
                  let bg = 'transparent';
                  if (status === 'heard') {
                    borderColor = '#16a34a';
                    bg = 'rgba(22, 163, 74, 0.14)';
                  } else if (status === 'not-heard') {
                    borderColor = '#dc2626';
                    bg = 'rgba(220, 38, 38, 0.12)';
                  }
                  const statusText =
                    status === 'heard'
                      ? ui.manualStatusHeard
                      : status === 'not-heard'
                        ? ui.manualStatusNotHeard
                        : ui.manualStatusUntested;
                  return (
                    <button
                      key={freq}
                      type="button"
                      className="btn"
                      aria-pressed={isSelected}
                      aria-label={`${formatFreqWithUnit(freq)} — ${statusText}`}
                      onClick={() => handleSelectManualFreq(freq, true)}
                      dir="ltr"
                      style={{
                        justifyContent: 'center',
                        paddingInline: '0.35rem',
                        paddingBlock: '0.45rem',
                        fontSize: '0.85rem',
                        fontVariantNumeric: 'tabular-nums',
                        borderColor: isSelected ? '#6366f1' : borderColor,
                        borderWidth: isSelected ? '2px' : '1px',
                        background: bg,
                        fontWeight: isSelected ? 700 : 500,
                      }}
                    >
                      {formatShortFreq(freq)}
                    </button>
                  );
                })}
              </div>

              <div className="pair" style={{ alignItems: 'end' }}>
                <label className="stack" style={{ gap: '0.25rem' }}>
                  <span className="meta">{ui.manualCustomFreqLabel}</span>
                  <input
                    type="number"
                    min={MIN_FREQ_HZ}
                    max={MAX_FREQ_HZ}
                    value={customFreqInput}
                    onChange={(e) => handleCustomFreqInputChange(e.target.value)}
                    dir="ltr"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  />
                </label>
                <button
                  type="button"
                  className={manualPlaying ? 'btn' : 'btn primary'}
                  onClick={handleToggleManualPlay}
                  style={{ justifyContent: 'center' }}
                >
                  {manualPlaying ? <IconPlayerStop size={18} aria-hidden /> : <IconPlayerPlay size={18} aria-hidden />}
                  {manualPlaying ? ui.manualStopSelected : ui.manualPlaySelected}
                </button>
              </div>

              <div className="actions">
                <button
                  type="button"
                  className={currentManualStatus === 'heard' ? 'btn primary' : 'btn'}
                  onClick={() => handleMarkManualBand('heard')}
                  style={{
                    flex: '1 1 0',
                    justifyContent: 'center',
                    borderColor: '#16a34a',
                  }}
                >
                  <IconCheck size={17} aria-hidden />
                  {ui.manualMarkHeard}
                </button>
                <button
                  type="button"
                  className={currentManualStatus === 'not-heard' ? 'btn primary' : 'btn'}
                  onClick={() => handleMarkManualBand('not-heard')}
                  style={{
                    flex: '1 1 0',
                    justifyContent: 'center',
                    borderColor: '#dc2626',
                  }}
                >
                  <IconX size={17} aria-hidden />
                  {ui.manualMarkNotHeard}
                </button>
                {activeManualMatch !== undefined && currentManualStatus !== 'untested' && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => handleMarkManualBand('untested')}
                  >
                    {ui.manualClearBand}
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Right column: Dual SVG Visualizations + Threshold Table */}
        <div className="stack">
          {/* SVG 1: Logarithmic Human & Nature Hearing Spectrum */}
          <section className="panel stack" style={{ gap: '0.6rem' }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.spectrumHeading}</h2>
              <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {isAudioActive ? `● ${fmtHzDisplay(lang, roundDisplayFreq(activeFreqHz))}` : fmtHzDisplay(lang, roundDisplayFreq(activeFreqHz))}
              </span>
            </div>

            <div style={{ width: '100%', overflow: 'hidden' }}>
              <svg
                viewBox={`0 0 ${SPECTRUM_W} ${SPECTRUM_H}`}
                role="img"
                aria-label={ui.spectrumAria}
                style={{ width: '100%', height: 'auto', display: 'block' }}
              >
                {/* Background frame */}
                <rect
                  x={SPECTRUM_LEFT}
                  y={SPECTRUM_BAR_Y}
                  width={SPECTRUM_INNER_W}
                  height={SPECTRUM_BAR_H}
                  rx={8}
                  fill="rgba(148, 163, 184, 0.08)"
                  stroke="rgba(148, 163, 184, 0.35)"
                  strokeWidth={1}
                />

                {/* Frequency bands */}
                {SPECTRUM_ZONES.map((zone) => {
                  const x1 = spectrumX(zone.fromHz);
                  const x2 = spectrumX(zone.toHz);
                  return (
                    <rect
                      key={zone.id}
                      x={x1}
                      y={SPECTRUM_BAR_Y}
                      width={Math.max(1, x2 - x1)}
                      height={SPECTRUM_BAR_H}
                      fill={zone.fill}
                    />
                  );
                })}

                {/* Music core bracket (80 Hz – 8 kHz) */}
                <rect
                  x={spectrumX(MUSIC_MIN_HZ)}
                  y={SPECTRUM_BAR_Y + 8}
                  width={spectrumX(MUSIC_MAX_HZ) - spectrumX(MUSIC_MIN_HZ)}
                  height={16}
                  rx={4}
                  fill="rgba(59, 130, 246, 0.25)"
                  stroke="rgba(59, 130, 246, 0.55)"
                  strokeWidth={1}
                />
                <text
                  x={(spectrumX(MUSIC_MIN_HZ) + spectrumX(MUSIC_MAX_HZ)) / 2}
                  y={SPECTRUM_BAR_Y + 19}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight={600}
                  fill="currentColor"
                  style={{ opacity: 0.9 }}
                >
                  {ui.zoneMusic}
                </text>

                {/* Speech zone overlay (300 Hz – 3.4 kHz) */}
                <rect
                  x={spectrumX(SPEECH_MIN_HZ)}
                  y={SPECTRUM_BAR_Y + 34}
                  width={spectrumX(SPEECH_MAX_HZ) - spectrumX(SPEECH_MIN_HZ)}
                  height={22}
                  rx={4}
                  fill="rgba(16, 185, 129, 0.3)"
                  stroke="rgba(16, 185, 129, 0.75)"
                  strokeWidth={1.2}
                />
                <text
                  x={(spectrumX(SPEECH_MIN_HZ) + spectrumX(SPEECH_MAX_HZ)) / 2}
                  y={SPECTRUM_BAR_Y + 48}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight={600}
                  fill="currentColor"
                >
                  {ui.zoneSpeech}
                </text>

                {/* Top zone labels */}
                <text x={spectrumX(34)} y={SPECTRUM_BAR_Y - 12} textAnchor="middle" fontSize="9.5" fill="currentColor" style={{ opacity: 0.72 }}>
                  {ui.zoneSubBass}
                </text>
                <text x={spectrumX(125)} y={SPECTRUM_BAR_Y - 12} textAnchor="middle" fontSize="9.5" fill="currentColor" style={{ opacity: 0.72 }}>
                  {ui.zoneBass}
                </text>
                <text x={spectrumX(12500)} y={SPECTRUM_BAR_Y - 12} textAnchor="middle" fontSize="9.5" fill="currentColor" style={{ opacity: 0.72 }}>
                  {ui.zoneBrilliance}
                </text>
                <text x={spectrumX(18200)} y={SPECTRUM_BAR_Y - 12} textAnchor="middle" fontSize="9.5" fill="currentColor" style={{ opacity: 0.72 }}>
                  {ui.zoneUltra}
                </text>

                {/* Mosquito tone marker (17.4 kHz) */}
                <line
                  x1={spectrumX(MOSQUITO_FREQ_HZ)}
                  y1={SPECTRUM_BAR_Y - 6}
                  x2={spectrumX(MOSQUITO_FREQ_HZ)}
                  y2={SPECTRUM_BAR_Y + SPECTRUM_BAR_H + 6}
                  stroke="#ef4444"
                  strokeWidth={1.4}
                  strokeDasharray="3 3"
                />
                <text
                  x={spectrumX(MOSQUITO_FREQ_HZ) - 4}
                  y={SPECTRUM_BAR_Y - 29}
                  textAnchor="end"
                  fontSize="9.5"
                  fontWeight={600}
                  fill="#dc2626"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {ui.mosquitoLabel}
                </text>

                {/* Recorded channel ranges / limit markers */}
                {channelMarkerRows.map(({ ch, lowHz, highHz, yOffset }) => {
                  const yLine = SPECTRUM_BAR_Y + SPECTRUM_BAR_H + 40 + yOffset;
                  const color = CHANNEL_COLOR[ch];
                  return (
                    <g key={ch}>
                      {lowHz !== null && highHz !== null && (
                        <line
                          x1={spectrumX(lowHz)}
                          y1={yLine}
                          x2={spectrumX(highHz)}
                          y2={yLine}
                          stroke={color}
                          strokeWidth={3}
                          strokeLinecap="round"
                          style={{ opacity: 0.7 }}
                        />
                      )}
                      {lowHz !== null && (
                        <circle cx={spectrumX(lowHz)} cy={yLine} r={4} fill={color} />
                      )}
                      {highHz !== null && (
                        <polygon
                          points={`${spectrumX(highHz)},${yLine - 5} ${spectrumX(highHz) + 5},${yLine} ${spectrumX(highHz)},${yLine + 5} ${spectrumX(highHz) - 5},${yLine}`}
                          fill={color}
                        />
                      )}
                    </g>
                  );
                })}

                {/* Axis baseline & logarithmic ticks */}
                <line
                  x1={SPECTRUM_LEFT}
                  y1={SPECTRUM_BAR_Y + SPECTRUM_BAR_H}
                  x2={SPECTRUM_RIGHT}
                  y2={SPECTRUM_BAR_Y + SPECTRUM_BAR_H}
                  stroke="currentColor"
                  strokeWidth={1}
                  style={{ opacity: 0.35 }}
                />
                {SPECTRUM_AXIS_TICKS.map((tick) => {
                  const x = spectrumX(tick.freqHz);
                  return (
                    <g key={tick.freqHz}>
                      <line
                        x1={x}
                        y1={SPECTRUM_BAR_Y + SPECTRUM_BAR_H}
                        x2={x}
                        y2={SPECTRUM_BAR_Y + SPECTRUM_BAR_H + (tick.major ? 7 : 4)}
                        stroke="currentColor"
                        strokeWidth={tick.major ? 1.2 : 0.8}
                        style={{ opacity: tick.major ? 0.6 : 0.35 }}
                      />
                      <text
                        x={x}
                        y={SPECTRUM_BAR_Y + SPECTRUM_BAR_H + 18}
                        textAnchor="middle"
                        fontSize={tick.major ? '10' : '8.5'}
                        fill="currentColor"
                        style={{ opacity: tick.major ? 0.85 : 0.55, fontVariantNumeric: 'tabular-nums' }}
                      >
                        {tick.label}
                      </text>
                    </g>
                  );
                })}

                {/* Active playing tone needle */}
                <g>
                  <line
                    x1={spectrumX(activeFreqHz)}
                    y1={SPECTRUM_BAR_Y - 14}
                    x2={spectrumX(activeFreqHz)}
                    y2={SPECTRUM_BAR_Y + SPECTRUM_BAR_H + 8}
                    stroke={isAudioActive ? '#6366f1' : '#475569'}
                    strokeWidth={isAudioActive ? 2.6 : 1.8}
                  />
                  <circle
                    cx={spectrumX(activeFreqHz)}
                    cy={SPECTRUM_BAR_Y - 14}
                    r={isAudioActive ? 6 : 4.5}
                    fill={isAudioActive ? '#6366f1' : '#475569'}
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  />
                  <rect
                    x={Math.min(SPECTRUM_RIGHT - 64, Math.max(SPECTRUM_LEFT, spectrumX(activeFreqHz) - 32))}
                    y={10}
                    width={64}
                    height={20}
                    rx={5}
                    fill={isAudioActive ? '#6366f1' : '#334155'}
                  />
                  <text
                    x={Math.min(SPECTRUM_RIGHT - 32, Math.max(SPECTRUM_LEFT + 32, spectrumX(activeFreqHz)))}
                    y={23.5}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight={700}
                    fill="#ffffff"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatFreqWithUnit(roundDisplayFreq(activeFreqHz))}
                  </text>
                </g>
              </svg>
            </div>

            {/* Spectrum Legend */}
            <div className="row" style={{ gap: '0.85rem', flexWrap: 'wrap', fontSize: '0.8rem' }}>
              <span className="row" style={{ gap: '0.3rem', alignItems: 'center' }}>
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#475569', display: 'inline-block' }} />
                {ui.legendActive}
              </span>
              <span className="row" style={{ gap: '0.3rem', alignItems: 'center' }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: CHANNEL_COLOR.both, display: 'inline-block' }} />
                {ui.legendBoth}
              </span>
              <span className="row" style={{ gap: '0.3rem', alignItems: 'center' }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: CHANNEL_COLOR.left, display: 'inline-block' }} />
                {ui.legendLeft}
              </span>
              <span className="row" style={{ gap: '0.3rem', alignItems: 'center' }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: CHANNEL_COLOR.right, display: 'inline-block' }} />
                {ui.legendRight}
              </span>
            </div>
          </section>

          {/* SVG 2: Age Benchmark Comparison Bar Chart */}
          <section className="panel stack" style={{ gap: '0.6rem' }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.ageChartHeading}</h2>
              <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {`${selectedBenchmark.bandLabel}: ${formatFreqWithUnit(selectedBenchmark.typicalHighHz)}`}
              </span>
            </div>

            <div style={{ width: '100%', overflow: 'hidden' }}>
              <svg
                viewBox={`0 0 ${AGE_CHART_W} ${AGE_CHART_H}`}
                role="img"
                aria-label={ui.ageChartAria}
                style={{ width: '100%', height: 'auto', display: 'block' }}
              >
                {/* Vertical grid lines */}
                {AGE_TICKS_KHZ.map((khz) => {
                  const x = ageChartX(khz * 1000);
                  return (
                    <g key={khz}>
                      <line
                        x1={x}
                        y1={16}
                        x2={x}
                        y2={AGE_CHART_H - 36}
                        stroke="currentColor"
                        strokeWidth={1}
                        style={{ opacity: 0.12 }}
                      />
                      <text
                        x={x}
                        y={AGE_CHART_H - 20}
                        textAnchor="middle"
                        fontSize="10"
                        fill="currentColor"
                        style={{ opacity: 0.72, fontVariantNumeric: 'tabular-nums' }}
                      >
                        {`${khz}k`}
                      </text>
                    </g>
                  );
                })}
                <text
                  x={(AGE_PLOT_X + AGE_PLOT_RIGHT) / 2}
                  y={AGE_CHART_H - 4}
                  textAnchor="middle"
                  fontSize="10"
                  fill="currentColor"
                  style={{ opacity: 0.65 }}
                >
                  {ui.ageChartAxisUnit}
                </text>

                {/* Horizontal benchmark bars */}
                {AGE_BENCHMARKS.map((band, idx) => {
                  const rowY = 26 + idx * 30;
                  const isSelected = band.id === ageBandId;
                  const xLow = ageChartX(band.rangeLowHz);
                  const xHigh = ageChartX(band.rangeHighHz);
                  const xMid = ageChartX(band.typicalHighHz);

                  return (
                    <g key={band.id}>
                      <text
                        x={AGE_LABEL_W}
                        y={rowY + 12}
                        textAnchor="end"
                        fontSize="11"
                        fontWeight={isSelected ? 700 : 500}
                        fill="currentColor"
                        style={{ opacity: isSelected ? 1 : 0.78, fontVariantNumeric: 'tabular-nums' }}
                      >
                        {band.bandLabel}
                      </text>
                      {/* Full guide track */}
                      <rect
                        x={AGE_PLOT_X}
                        y={rowY + 1}
                        width={AGE_PLOT_W}
                        height={15}
                        rx={7}
                        fill="rgba(148, 163, 184, 0.1)"
                      />
                      {/* Typical range bar */}
                      <rect
                        x={xLow}
                        y={rowY + 1}
                        width={Math.max(4, xHigh - xLow)}
                        height={15}
                        rx={7}
                        fill={isSelected ? 'rgba(99, 102, 241, 0.55)' : 'rgba(99, 102, 241, 0.24)'}
                        stroke={isSelected ? '#6366f1' : 'rgba(99, 102, 241, 0.4)'}
                        strokeWidth={isSelected ? 1.5 : 1}
                      />
                      {/* Typical midpoint tick */}
                      <line
                        x1={xMid}
                        y1={rowY - 1}
                        x2={xMid}
                        y2={rowY + 18}
                        stroke={isSelected ? '#4338ca' : 'rgba(67, 56, 202, 0.65)'}
                        strokeWidth={2}
                      />
                      <text
                        x={Math.min(AGE_PLOT_RIGHT + 26, xHigh + 6)}
                        y={rowY + 12}
                        fontSize="9"
                        fill="currentColor"
                        style={{ opacity: 0.68, fontVariantNumeric: 'tabular-nums' }}
                      >
                        {`${Math.round(band.typicalHighHz / 100) / 10}k`}
                      </text>
                    </g>
                  );
                })}

                {/* Left/Right ear upper-limit markers when both recorded */}
                {effectiveThresholds.left.highHz !== null && (
                  <line
                    x1={ageChartX(effectiveThresholds.left.highHz)}
                    y1={16}
                    x2={ageChartX(effectiveThresholds.left.highHz)}
                    y2={AGE_CHART_H - 36}
                    stroke={CHANNEL_COLOR.left}
                    strokeWidth={1.6}
                    strokeDasharray="4 3"
                  />
                )}
                {effectiveThresholds.right.highHz !== null && (
                  <line
                    x1={ageChartX(effectiveThresholds.right.highHz)}
                    y1={16}
                    x2={ageChartX(effectiveThresholds.right.highHz)}
                    y2={AGE_CHART_H - 36}
                    stroke={CHANNEL_COLOR.right}
                    strokeWidth={1.6}
                    strokeDasharray="4 3"
                  />
                )}

                {/* User best upper limit marker */}
                {bestUpperHz !== null && (
                  <g>
                    <line
                      x1={ageChartX(bestUpperHz)}
                      y1={14}
                      x2={ageChartX(bestUpperHz)}
                      y2={AGE_CHART_H - 36}
                      stroke="#16a34a"
                      strokeWidth={2.4}
                    />
                    <rect
                      x={Math.min(AGE_PLOT_RIGHT - 56, Math.max(AGE_PLOT_X, ageChartX(bestUpperHz) - 28))}
                      y={0}
                      width={56}
                      height={15}
                      rx={4}
                      fill="#16a34a"
                    />
                    <text
                      x={Math.min(AGE_PLOT_RIGHT - 28, Math.max(AGE_PLOT_X + 28, ageChartX(bestUpperHz)))}
                      y={11}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight={700}
                      fill="#ffffff"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {formatFreqWithUnit(bestUpperHz)}
                    </text>
                  </g>
                )}
              </svg>
            </div>

            <div className="row" style={{ gap: '0.85rem', flexWrap: 'wrap', fontSize: '0.8rem' }}>
              <span className="row" style={{ gap: '0.3rem', alignItems: 'center' }}>
                <span style={{ width: 12, height: 8, borderRadius: 3, background: 'rgba(99, 102, 241, 0.35)', display: 'inline-block' }} />
                {ui.ageChartLegendRange}
              </span>
              <span className="row" style={{ gap: '0.3rem', alignItems: 'center' }}>
                <span style={{ width: 12, height: 8, borderRadius: 3, background: 'rgba(99, 102, 241, 0.7)', display: 'inline-block' }} />
                {ui.ageChartLegendSelected}
              </span>
              <span className="row" style={{ gap: '0.3rem', alignItems: 'center' }}>
                <span style={{ width: 2, height: 11, background: '#4338ca', display: 'inline-block' }} />
                {ui.ageChartTypicalMid}
              </span>
              <span className="row" style={{ gap: '0.3rem', alignItems: 'center' }}>
                <span style={{ width: 12, height: 3, background: '#16a34a', display: 'inline-block' }} />
                {ui.ageChartLegendUser}
              </span>
            </div>
          </section>
        </div>
      </div>

      {/* Recorded thresholds table & export actions */}
      <section className="panel stack" style={{ gap: '0.75rem' }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{ui.resultsHeading}</h2>
          {earAsymmetryHz !== null && (
            <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
              {earAsymmetryHz === 0
                ? ui.asymmetryEven
                : `${ui.asymmetryLabel}: ${earAsymmetryHz > 0 ? '+' : ''}${formatNumber(lang, earAsymmetryHz)} Hz (L − R)`}
            </span>
          )}
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colChannel}</th>
                <th>{ui.colLow}</th>
                <th>{ui.colHigh}</th>
                <th>{ui.colSpan}</th>
                <th>{ui.colComparison}</th>
              </tr>
            </thead>
            <tbody>
              {CHANNELS.map((ch) => {
                const bounds = effectiveThresholds[ch];
                const span =
                  bounds.lowHz !== null && bounds.highHz !== null
                    ? octaveSpan(bounds.lowHz, bounds.highHz)
                    : null;
                const cmp = compareToAgeBenchmark(bounds.highHz, ageBandId);
                return (
                  <tr key={ch}>
                    <td>
                      <span className="row" style={{ gap: '0.4rem', alignItems: 'center', flexWrap: 'nowrap' }}>
                        <span
                          style={{
                            width: 9,
                            height: 9,
                            borderRadius: '50%',
                            background: CHANNEL_COLOR[ch],
                            display: 'inline-block',
                            flexShrink: 0,
                          }}
                        />
                        {channelLabels[ch]}
                      </span>
                    </td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {bounds.lowHz !== null ? fmtHzDisplay(lang, bounds.lowHz) : '—'}
                    </td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {bounds.highHz !== null ? fmtHzDisplay(lang, bounds.highHz) : '—'}
                    </td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {span !== null ? `${fmtFixed(lang, span, 2)} ${ui.octavesUnit}` : '—'}
                    </td>
                    <td>{getComparisonLabel(cmp.status, ui)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <Copy text={summaryText} common={common}>
            {ui.copySummary}
          </Copy>
          <Download
            common={common}
            text={csvText}
            name="hearing-frequency-range-results.csv"
            type="text/csv"
          />
          <button type="button" className="btn" onClick={handleResetResults}>
            <IconRefresh size={17} aria-hidden />
            {ui.resetResults}
          </button>
        </div>
      </section>
    </div>
  );
}
