import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconClock,
  IconDownload,
  IconPlayerPlay,
  IconPlayerStop,
  IconWaveSine,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_DRIFT_PCT,
  DEFAULT_HIGH_PASS_HZ,
  DEFAULT_LOW_PASS_HZ,
  DEFAULT_MIX_WEIGHTS,
  DEFAULT_SAMPLE_RATE,
  DEFAULT_STEREO_WIDTH_PCT,
  DEFAULT_VOLUME_PCT,
  DEFAULT_WAV_DURATION_SEC,
  HIGH_VOLUME_WARNING_PCT,
  MAX_DRIFT_PCT,
  MAX_HIGH_PASS_HZ,
  MAX_LEVEL_PCT,
  MAX_LOW_PASS_HZ,
  MAX_STEREO_WIDTH_PCT,
  MAX_VOLUME_PCT,
  MIN_DRIFT_PCT,
  MIN_HIGH_PASS_HZ,
  MIN_LEVEL_PCT,
  MIN_LOW_PASS_HZ,
  MIN_STEREO_WIDTH_PCT,
  MIN_VOLUME_PCT,
  NOISE_COLORS,
  SOUNDSCAPE_PRESETS,
  SPECTRUM_MAX_HZ,
  SPECTRUM_MIN_HZ,
  TIMER_OPTIONS_MIN,
  WAV_DURATION_OPTIONS_SEC,
  applySeamlessLoopCrossfade,
  buildNoiseColorTable,
  buildNoiseWav,
  buildSpectrumChartPoints,
  clampDriftPct,
  clampFilterPair,
  clampLevelPct,
  clampStereoWidthPct,
  clampVolumePct,
  computeEffectiveMixWeights,
  computeEffectiveSlopeLabelValue,
  computeFadeOutGain,
  computeStereoWavByteLength,
  formatNoiseWavFilename,
  formatTimerClock,
  freqToLogX,
  generateNoiseChannel,
  pointsToSvgPath,
  type MixWeights,
  type NoiseColor,
  type NoiseMode,
  type PresetId,
  type SoundscapePreset,
  type TimerOptionMin,
  type WavDurationSec,
} from './noise';

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

type AudioEngine = {
  ctx: AudioContext;
  sources: AudioBufferSourceNode[];
  layerGains: Record<NoiseColor, GainNode>;
  widthMixLeftFromR: GainNode;
  widthMixRightFromL: GainNode;
  widthDirectLeft: GainNode;
  widthDirectRight: GainNode;
  highPass: BiquadFilterNode;
  lowPass: BiquadFilterNode;
  panner: StereoPannerNode | null;
  lfoOsc: OscillatorNode | null;
  lfoGain: GainNode | null;
  limiter: DynamicsCompressorNode;
  masterGain: GainNode;
  timerGain: GainNode;
};

const START_FADE_SEC = 0.08;
const STOP_FADE_SEC = 0.09;
const RAMP_TC_SEC = 0.04;
const LOOP_BUFFER_SEC = 4;

const CHART_W = 540;
const CHART_H = 228;
const CHART_PAD_L = 46;
const CHART_PAD_R = 16;
const CHART_PAD_T = 18;
const CHART_PAD_B = 30;
const CHART_MIN_DB = -28;
const CHART_MAX_DB = 28;
const CHART_DB_TICKS: readonly number[] = [24, 12, 0, -12, -24];
const CHART_HZ_TICKS: readonly number[] = [20, 100, 250, 1000, 4000, 20000];

const COLOR_UI_KEY: Record<NoiseColor, string> = {
  white: 'colorWhite',
  pink: 'colorPink',
  brown: 'colorBrown',
  blue: 'colorBlue',
  violet: 'colorViolet',
};

const PRESET_UI_KEY: Record<PresetId, string> = {
  deepFocusBrown: 'presetDeepFocusBrown',
  rainLikePink: 'presetRainLikePink',
  crispMaskingWhite: 'presetCrispMaskingWhite',
  warmCabinMix: 'presetWarmCabinMix',
};

function computeLayerTargets(
  mode: NoiseMode,
  color: NoiseColor,
  mix: MixWeights,
): Record<NoiseColor, number> {
  const targets: Record<NoiseColor, number> = {
    white: 0,
    pink: 0,
    brown: 0,
    blue: 0,
    violet: 0,
  };
  if (mode === 'single') {
    targets[color] = 1;
    return targets;
  }
  const w = clampLevelPct(mix.white) / 100;
  const p = clampLevelPct(mix.pink) / 100;
  const b = clampLevelPct(mix.brown) / 100;
  const norm = Math.sqrt(w * w + p * p + b * b);
  if (norm < 1e-6) return targets;
  targets.white = w / norm;
  targets.pink = p / norm;
  targets.brown = b / norm;
  return targets;
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<NoiseMode>('single');
  const [color, setColor] = useState<NoiseColor>('brown');
  const [mix, setMix] = useState<MixWeights>({ ...DEFAULT_MIX_WEIGHTS });
  const [lowPassHz, setLowPassHz] = useState<number>(DEFAULT_LOW_PASS_HZ);
  const [highPassHz, setHighPassHz] = useState<number>(DEFAULT_HIGH_PASS_HZ);
  const [stereoWidthPct, setStereoWidthPct] = useState<number>(DEFAULT_STEREO_WIDTH_PCT);
  const [driftPct, setDriftPct] = useState<number>(DEFAULT_DRIFT_PCT);
  const [volumePct, setVolumePct] = useState<number>(DEFAULT_VOLUME_PCT);
  const [timerMin, setTimerMin] = useState<TimerOptionMin>(0);
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioFallback, setAudioFallback] = useState<boolean>(false);
  const [wavDurationSec, setWavDurationSec] = useState<WavDurationSec>(DEFAULT_WAV_DURATION_SEC);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportError, setExportError] = useState<boolean>(false);
  const [lastExportBytes, setLastExportBytes] = useState<number | null>(null);
  const [activePreset, setActivePreset] = useState<PresetId | null>(null);

  const engineRef = useRef<AudioEngine | null>(null);
  const stopTimerRef = useRef<number | null>(null);
  const exportTimerRef = useRef<number | null>(null);
  const timerEndMsRef = useRef<number | null>(null);
  const timerTotalSecRef = useRef<number>(0);

  const clearStopTimer = useCallback(() => {
    if (stopTimerRef.current !== null) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
  }, []);

  const destroyEngineNow = useCallback(() => {
    clearStopTimer();
    const engine = engineRef.current;
    if (!engine) return;
    engineRef.current = null;
    for (const src of engine.sources) {
      try {
        src.stop();
      } catch {
        // Source may already be stopped
      }
      try {
        src.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    if (engine.lfoOsc) {
      try {
        engine.lfoOsc.stop();
      } catch {
        // LFO may already be stopped
      }
      try {
        engine.lfoOsc.disconnect();
      } catch {
        // Ignore
      }
    }
    try {
      engine.lfoGain?.disconnect();
      engine.panner?.disconnect();
      engine.widthDirectLeft.disconnect();
      engine.widthDirectRight.disconnect();
      engine.widthMixLeftFromR.disconnect();
      engine.widthMixRightFromL.disconnect();
      for (const c of NOISE_COLORS) {
        engine.layerGains[c].disconnect();
      }
      engine.highPass.disconnect();
      engine.lowPass.disconnect();
      engine.limiter.disconnect();
      engine.timerGain.disconnect();
      engine.masterGain.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    engine.ctx.close().catch(() => {});
  }, [clearStopTimer]);

  const stopPlayback = useCallback(() => {
    clearStopTimer();
    timerEndMsRef.current = null;
    setRemainingSec(0);
    setIsPlaying(false);

    const engine = engineRef.current;
    if (!engine) return;
    engineRef.current = null;

    const now = engine.ctx.currentTime;
    try {
      engine.masterGain.gain.cancelScheduledValues(now);
      engine.masterGain.gain.setValueAtTime(Math.max(0.0001, engine.masterGain.gain.value), now);
      engine.masterGain.gain.linearRampToValueAtTime(0.0001, now + STOP_FADE_SEC);
      for (const src of engine.sources) {
        src.stop(now + STOP_FADE_SEC + 0.02);
      }
      engine.lfoOsc?.stop(now + STOP_FADE_SEC + 0.02);
    } catch {
      for (const src of engine.sources) {
        try {
          src.stop();
        } catch {
          // Ignore
        }
      }
    }

    stopTimerRef.current = window.setTimeout(() => {
      stopTimerRef.current = null;
      for (const src of engine.sources) {
        try {
          src.disconnect();
        } catch {
          // Ignore
        }
      }
      try {
        engine.lfoOsc?.disconnect();
        engine.lfoGain?.disconnect();
        engine.panner?.disconnect();
        engine.widthDirectLeft.disconnect();
        engine.widthDirectRight.disconnect();
        engine.widthMixLeftFromR.disconnect();
        engine.widthMixRightFromL.disconnect();
        for (const c of NOISE_COLORS) {
          engine.layerGains[c].disconnect();
        }
        engine.highPass.disconnect();
        engine.lowPass.disconnect();
        engine.limiter.disconnect();
        engine.timerGain.disconnect();
        engine.masterGain.disconnect();
      } catch {
        // Ignore
      }
      engine.ctx.close().catch(() => {});
    }, Math.round((STOP_FADE_SEC + 0.1) * 1000));
  }, [clearStopTimer]);

  const startPlayback = useCallback((): boolean => {
    destroyEngineNow();
    if (typeof window === 'undefined') {
      setAudioFallback(true);
      setIsPlaying(false);
      return false;
    }

    const AudioCtx = window.AudioContext || (window as AudioWindow).webkitAudioContext;
    if (!AudioCtx) {
      setAudioFallback(true);
      setIsPlaying(false);
      return false;
    }

    let ctx: AudioContext;
    try {
      ctx = new AudioCtx();
    } catch {
      setAudioFallback(true);
      setIsPlaying(false);
      return false;
    }

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    try {
      const now = ctx.currentTime;
      const sampleRate = ctx.sampleRate || DEFAULT_SAMPLE_RATE;
      const loopFrames = Math.round(sampleRate * LOOP_BUFFER_SEC);
      const fadeFrames = Math.round(sampleRate * 0.35);

      const highPass = ctx.createBiquadFilter();
      highPass.type = 'highpass';
      highPass.frequency.setValueAtTime(highPassHz, now);
      highPass.Q.setValueAtTime(Math.SQRT1_2, now);

      const lowPass = ctx.createBiquadFilter();
      lowPass.type = 'lowpass';
      lowPass.frequency.setValueAtTime(lowPassHz, now);
      lowPass.Q.setValueAtTime(Math.SQRT1_2, now);

      // Stereo width matrix: direct L->L, R->R plus crossfeed R->L, L->R
      const splitter = ctx.createChannelSplitter(2);
      const merger = ctx.createChannelMerger(2);
      const widthDirectLeft = ctx.createGain();
      const widthDirectRight = ctx.createGain();
      const widthMixLeftFromR = ctx.createGain();
      const widthMixRightFromL = ctx.createGain();

      const w = clampStereoWidthPct(stereoWidthPct) / 100;
      const directGain = 0.5 + 0.5 * w;
      const crossGain = 0.5 - 0.5 * w;
      widthDirectLeft.gain.setValueAtTime(directGain, now);
      widthDirectRight.gain.setValueAtTime(directGain, now);
      widthMixLeftFromR.gain.setValueAtTime(crossGain, now);
      widthMixRightFromL.gain.setValueAtTime(crossGain, now);

      splitter.connect(widthDirectLeft, 0);
      splitter.connect(widthMixRightFromL, 0);
      splitter.connect(widthDirectRight, 1);
      splitter.connect(widthMixLeftFromR, 1);

      widthDirectLeft.connect(merger, 0, 0);
      widthMixLeftFromR.connect(merger, 0, 0);
      widthDirectRight.connect(merger, 0, 1);
      widthMixRightFromL.connect(merger, 0, 1);

      let panner: StereoPannerNode | null = null;
      let lfoOsc: OscillatorNode | null = null;
      let lfoGain: GainNode | null = null;

      if (typeof ctx.createStereoPanner === 'function') {
        panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(0, now);
        lfoOsc = ctx.createOscillator();
        lfoOsc.type = 'sine';
        const d = clampDriftPct(driftPct) / 100;
        const lfoHz = d > 0 ? 0.04 + d * 0.14 : 0.06;
        lfoOsc.frequency.setValueAtTime(lfoHz, now);
        lfoGain = ctx.createGain();
        lfoGain.gain.setValueAtTime(d * 0.45, now);
        lfoOsc.connect(lfoGain);
        lfoGain.connect(panner.pan);
        lfoOsc.start(now);
      }

      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.setValueAtTime(-3, now);
      limiter.knee.setValueAtTime(12, now);
      limiter.ratio.setValueAtTime(8, now);
      limiter.attack.setValueAtTime(0.005, now);
      limiter.release.setValueAtTime(0.15, now);

      const timerGain = ctx.createGain();
      timerGain.gain.setValueAtTime(1, now);

      const masterGain = ctx.createGain();
      const targetAmp = Math.max(0.0001, clampVolumePct(volumePct) / 100);
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.gain.linearRampToValueAtTime(targetAmp, now + START_FADE_SEC);

      highPass.connect(lowPass);
      lowPass.connect(splitter);
      if (panner) {
        merger.connect(panner);
        panner.connect(limiter);
      } else {
        merger.connect(limiter);
      }
      limiter.connect(timerGain);
      timerGain.connect(masterGain);
      masterGain.connect(ctx.destination);

      const sources: AudioBufferSourceNode[] = [];
      const layerGains = {} as Record<NoiseColor, GainNode>;
      const layerTargets = computeLayerTargets(mode, color, mix);

      NOISE_COLORS.forEach((noiseColor, idx) => {
        const gainNode = ctx.createGain();
        gainNode.gain.setValueAtTime(layerTargets[noiseColor], now);
        gainNode.connect(highPass);
        layerGains[noiseColor] = gainNode;

        const buffer = ctx.createBuffer(2, loopFrames, sampleRate);
        const rawL = generateNoiseChannel(noiseColor, loopFrames + fadeFrames, 1200 + idx * 131);
        const rawR = generateNoiseChannel(noiseColor, loopFrames + fadeFrames, 7200 + idx * 257);
        buffer.getChannelData(0).set(applySeamlessLoopCrossfade(rawL, fadeFrames));
        buffer.getChannelData(1).set(applySeamlessLoopCrossfade(rawR, fadeFrames));

        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        src.connect(gainNode);
        src.start(now);
        sources.push(src);
      });

      engineRef.current = {
        ctx,
        sources,
        layerGains,
        widthMixLeftFromR,
        widthMixRightFromL,
        widthDirectLeft,
        widthDirectRight,
        highPass,
        lowPass,
        panner,
        lfoOsc,
        lfoGain,
        limiter,
        masterGain,
        timerGain,
      };

      if (timerMin > 0) {
        const totalSec = timerMin * 60;
        timerTotalSecRef.current = totalSec;
        timerEndMsRef.current = Date.now() + totalSec * 1000;
        setRemainingSec(totalSec);
      } else {
        timerTotalSecRef.current = 0;
        timerEndMsRef.current = null;
        setRemainingSec(0);
      }

      setAudioFallback(false);
      setIsPlaying(true);
      return true;
    } catch {
      ctx.close().catch(() => {});
      setAudioFallback(true);
      setIsPlaying(false);
      return false;
    }
  }, [color, destroyEngineNow, driftPct, highPassHz, lowPassHz, mix, mode, stereoWidthPct, timerMin, volumePct]);

  const togglePlayback = useCallback(() => {
    if (isPlaying) {
      stopPlayback();
    } else {
      startPlayback();
    }
  }, [isPlaying, startPlayback, stopPlayback]);

  // Live update mixer / single-color gains
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const now = engine.ctx.currentTime;
    const targets = computeLayerTargets(mode, color, mix);
    for (const c of NOISE_COLORS) {
      engine.layerGains[c].gain.cancelScheduledValues(now);
      engine.layerGains[c].gain.setTargetAtTime(targets[c], now, RAMP_TC_SEC);
    }
  }, [color, mix, mode]);

  // Live update filter cutoffs
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const now = engine.ctx.currentTime;
    engine.highPass.frequency.setTargetAtTime(highPassHz, now, RAMP_TC_SEC);
    engine.lowPass.frequency.setTargetAtTime(lowPassHz, now, RAMP_TC_SEC);
  }, [highPassHz, lowPassHz]);

  // Live update stereo width
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const now = engine.ctx.currentTime;
    const w = clampStereoWidthPct(stereoWidthPct) / 100;
    engine.widthDirectLeft.gain.setTargetAtTime(0.5 + 0.5 * w, now, RAMP_TC_SEC);
    engine.widthDirectRight.gain.setTargetAtTime(0.5 + 0.5 * w, now, RAMP_TC_SEC);
    engine.widthMixLeftFromR.gain.setTargetAtTime(0.5 - 0.5 * w, now, RAMP_TC_SEC);
    engine.widthMixRightFromL.gain.setTargetAtTime(0.5 - 0.5 * w, now, RAMP_TC_SEC);
  }, [stereoWidthPct]);

  // Live update stereo drift LFO
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !engine.lfoOsc || !engine.lfoGain) return;
    const now = engine.ctx.currentTime;
    const d = clampDriftPct(driftPct) / 100;
    const lfoHz = d > 0 ? 0.04 + d * 0.14 : 0.06;
    engine.lfoOsc.frequency.setTargetAtTime(lfoHz, now, RAMP_TC_SEC);
    engine.lfoGain.gain.setTargetAtTime(d * 0.45, now, RAMP_TC_SEC);
  }, [driftPct]);

  // Live update master volume
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const now = engine.ctx.currentTime;
    const targetAmp = Math.max(0.0001, clampVolumePct(volumePct) / 100);
    engine.masterGain.gain.cancelScheduledValues(now);
    engine.masterGain.gain.setTargetAtTime(targetAmp, now, RAMP_TC_SEC);
  }, [volumePct]);

  // Sleep timer countdown & smooth raised-cosine fade-out
  useEffect(() => {
    if (!isPlaying) return;
    if (timerMin === 0) {
      timerEndMsRef.current = null;
      setRemainingSec(0);
      if (engineRef.current) {
        engineRef.current.timerGain.gain.setTargetAtTime(1, engineRef.current.ctx.currentTime, 0.08);
      }
      return;
    }

    const totalSec = timerMin * 60;
    if (timerEndMsRef.current === null || timerTotalSecRef.current !== totalSec) {
      timerTotalSecRef.current = totalSec;
      timerEndMsRef.current = Date.now() + totalSec * 1000;
      setRemainingSec(totalSec);
    }

    const intervalId = window.setInterval(() => {
      const endMs = timerEndMsRef.current;
      if (endMs === null) return;
      const rem = (endMs - Date.now()) / 1000;
      if (rem <= 0) {
        stopPlayback();
        return;
      }
      setRemainingSec(rem);
      const fadeWindow = Math.min(30, timerTotalSecRef.current * 0.15);
      const fadeMult = computeFadeOutGain(rem, fadeWindow);
      const engine = engineRef.current;
      if (engine) {
        engine.timerGain.gain.setTargetAtTime(Math.max(0.0001, fadeMult), engine.ctx.currentTime, 0.1);
      }
    }, 250);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isPlaying, stopPlayback, timerMin]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (exportTimerRef.current !== null) {
        window.clearTimeout(exportTimerRef.current);
      }
      destroyEngineNow();
    };
  }, [destroyEngineNow]);

  const applyPreset = (preset: SoundscapePreset) => {
    const safeFilters = clampFilterPair(preset.highPassHz, preset.lowPassHz);
    setMode(preset.mode);
    setColor(preset.color);
    setMix({ ...preset.mix });
    setHighPassHz(safeFilters.highPassHz);
    setLowPassHz(safeFilters.lowPassHz);
    setStereoWidthPct(clampStereoWidthPct(preset.stereoWidthPct));
    setDriftPct(clampDriftPct(preset.driftPct));
    setActivePreset(preset.id);
    setExportError(false);
    setLastExportBytes(null);
  };

  const handleLowPassChange = (next: number) => {
    const safe = clampFilterPair(highPassHz, next);
    setHighPassHz(safe.highPassHz);
    setLowPassHz(safe.lowPassHz);
    setActivePreset(null);
  };

  const handleHighPassChange = (next: number) => {
    const safe = clampFilterPair(next, lowPassHz);
    setHighPassHz(safe.highPassHz);
    setLowPassHz(safe.lowPassHz);
    setActivePreset(null);
  };

  const handleMixChange = (layer: keyof MixWeights, value: number) => {
    setMix((prev) => ({ ...prev, [layer]: clampLevelPct(value) }));
    setActivePreset(null);
  };

  const handleDownloadWav = () => {
    if (isExporting) return;
    setIsExporting(true);
    setExportError(false);

    exportTimerRef.current = window.setTimeout(() => {
      exportTimerRef.current = null;
      const res = buildNoiseWav({
        mode,
        color,
        mix,
        sampleRate: DEFAULT_SAMPLE_RATE,
        durationSec: wavDurationSec,
        volumePct: Math.max(10, volumePct),
        highPassHz,
        lowPassHz,
        stereoWidthPct,
        driftPct,
        seed: 2026,
      });

      if (!res.ok) {
        setExportError(true);
        setIsExporting(false);
        return;
      }

      const copy = new Uint8Array(res.data.bytes.byteLength);
      copy.set(res.data.bytes);
      const blob = new Blob([copy], { type: 'audio/wav' });
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = formatNoiseWavFilename(mode, color, wavDurationSec);
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);

      setLastExportBytes(res.data.byteLength);
      setIsExporting(false);
    }, 20);
  };

  const effectiveMixState = useMemo(
    () => computeEffectiveMixWeights(mode, color, mix),
    [color, mix, mode],
  );

  const chartPoints = useMemo(
    () =>
      buildSpectrumChartPoints({
        mode,
        color,
        mix,
        highPassHz,
        lowPassHz,
        width: CHART_W,
        height: CHART_H,
        padLeft: CHART_PAD_L,
        padRight: CHART_PAD_R,
        padTop: CHART_PAD_T,
        padBottom: CHART_PAD_B,
        minHz: SPECTRUM_MIN_HZ,
        maxHz: SPECTRUM_MAX_HZ,
        minDb: CHART_MIN_DB,
        maxDb: CHART_MAX_DB,
        pointCount: 100,
      }),
    [color, highPassHz, lowPassHz, mix, mode],
  );

  const rawPath = useMemo(
    () => pointsToSvgPath(chartPoints.map((pt) => ({ x: pt.x, y: pt.yRaw }))),
    [chartPoints],
  );
  const filteredPath = useMemo(
    () => pointsToSvgPath(chartPoints.map((pt) => ({ x: pt.x, y: pt.yFiltered }))),
    [chartPoints],
  );

  const plotW = CHART_W - CHART_PAD_L - CHART_PAD_R;
  const plotH = CHART_H - CHART_PAD_T - CHART_PAD_B;
  const hpX = freqToLogX(highPassHz, CHART_PAD_L, plotW, SPECTRUM_MIN_HZ, SPECTRUM_MAX_HZ);
  const lpX = freqToLogX(lowPassHz, CHART_PAD_L, plotW, SPECTRUM_MIN_HZ, SPECTRUM_MAX_HZ);

  const dbToY = (db: number): number =>
    CHART_PAD_T + ((CHART_MAX_DB - db) / (CHART_MAX_DB - CHART_MIN_DB)) * plotH;

  const colorTableRows = useMemo(() => buildNoiseColorTable(), []);
  const effectiveSlope = useMemo(
    () => computeEffectiveSlopeLabelValue(mode, color, mix),
    [color, mix, mode],
  );

  const expectedWavBytes = useMemo(
    () => computeStereoWavByteLength(DEFAULT_SAMPLE_RATE * wavDurationSec),
    [wavDurationSec],
  );

  const fmtHz = useCallback(
    (hz: number): string => {
      if (hz >= 1000) {
        const khz = hz / 1000;
        const decimals = Number.isInteger(khz) ? 0 : 1;
        return `${formatNumber(lang, khz, { minimumFractionDigits: decimals, maximumFractionDigits: 1 })} ${ui.unitKHz}`;
      }
      return `${formatNumber(lang, hz, { maximumFractionDigits: 0 })} ${ui.unitHz}`;
    },
    [lang, ui.unitHz, ui.unitKHz],
  );

  const fmtDb = useCallback(
    (value: number, signed = true): string => {
      const rounded = Math.abs(value) < 0.05 ? 0 : value;
      const sign = signed && rounded > 0 ? '+' : rounded < 0 ? '−' : '';
      return `${sign}${formatNumber(lang, Math.abs(rounded), {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })} ${ui.unitDb}`;
    },
    [lang, ui.unitDb],
  );

  const fmtSlope = useCallback(
    (value: number): string => {
      const rounded = Math.abs(value) < 0.05 ? 0 : value;
      const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
      return `${sign}${formatNumber(lang, Math.abs(rounded), {
        minimumFractionDigits: Number.isInteger(Math.round(rounded * 10) / 10) && Math.abs(rounded - Math.round(rounded)) < 0.05 ? 0 : 1,
        maximumFractionDigits: 1,
      })} ${ui.unitDbOct}`;
    },
    [lang, ui.unitDbOct],
  );

  const isFading =
    isPlaying &&
    timerMin > 0 &&
    remainingSec > 0 &&
    remainingSec <= Math.min(30, timerMin * 60 * 0.15);

  const statusText = isFading
    ? ui.statusFading
    : isPlaying
      ? ui.statusPlaying
      : ui.statusIdle;

  const profileText =
    mode === 'mix' ? ui.mixActiveLabel : ui[COLOR_UI_KEY[color]];

  const timerDisplay =
    timerMin === 0
      ? ui.timerOffShort
      : isPlaying
        ? formatTimerClock(remainingSec)
        : `${formatNumber(lang, timerMin)} ${ui.unitMin}`;

  const recipeSummary = useMemo(() => {
    const srcPart =
      mode === 'single'
        ? ui[COLOR_UI_KEY[color]]
        : `${ui.mixActiveLabel} (W:${mix.white}% P:${mix.pink}% B:${mix.brown}%)`;
    return `${ui.summaryPrefix}: ${srcPart} | HPF ${fmtHz(highPassHz)} | LPF ${fmtHz(lowPassHz)} | W:${stereoWidthPct}% | D:${driftPct}% | Vol:${volumePct}%`;
  }, [color, driftPct, fmtHz, highPassHz, lowPassHz, mix, mode, stereoWidthPct, ui, volumePct]);

  return (
    <div className="stack">
      <p className="meta" role="note">
        <strong>{ui.safetyTitle}</strong> {ui.safetyBody}
      </p>

      <div className="panel row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div className="stat">
          <strong>{statusText}</strong>
          <span>{ui.statStatus}</span>
        </div>
        <div className="stat">
          <strong>{profileText}</strong>
          <span>{ui.statProfile}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">{fmtSlope(effectiveSlope)}</strong>
          <span>{ui.statSlope}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">{timerDisplay}</strong>
          <span>{ui.statTimer}</span>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <div className="panel stack">
            <div>
              <h2>{ui.modeHeading}</h2>
              <p className="meta">{ui.modeHint}</p>
            </div>

            <div className="actions">
              <button
                type="button"
                className={isPlaying ? 'btn' : 'btn primary'}
                aria-pressed={isPlaying}
                onClick={togglePlayback}
                style={{ minHeight: '2.75rem' }}
              >
                {isPlaying ? (
                  <IconPlayerStop size={18} aria-hidden />
                ) : (
                  <IconPlayerPlay size={18} aria-hidden />
                )}
                {isPlaying ? ui.stopButton : ui.playButton}
              </button>

              <button
                type="button"
                className={mode === 'single' ? 'btn primary' : 'btn'}
                aria-pressed={mode === 'single'}
                onClick={() => {
                  setMode('single');
                  setActivePreset(null);
                }}
              >
                {ui.modeSingle}
              </button>

              <button
                type="button"
                className={mode === 'mix' ? 'btn primary' : 'btn'}
                aria-pressed={mode === 'mix'}
                onClick={() => {
                  setMode('mix');
                  setActivePreset(null);
                }}
              >
                {ui.modeMix}
              </button>
            </div>

            <div className="stack">
              <span className="meta">{ui.presetsLabel}</span>
              <div className="pair">
                {SOUNDSCAPE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={activePreset === preset.id ? 'btn primary' : 'btn'}
                    aria-pressed={activePreset === preset.id}
                    onClick={() => applyPreset(preset)}
                  >
                    {ui[PRESET_UI_KEY[preset.id]]}
                  </button>
                ))}
              </div>
            </div>

            {mode === 'single' ? (
              <div className="stack">
                <span className="meta">{ui.colorLabel}</span>
                <div className="actions">
                  {NOISE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={color === c ? 'btn primary' : 'btn'}
                      aria-pressed={color === c}
                      onClick={() => {
                        setColor(c);
                        setActivePreset(null);
                      }}
                    >
                      {ui[COLOR_UI_KEY[c]]}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="stack">
                <div>
                  <h3>{ui.mixHeading}</h3>
                  <p className="meta">{ui.mixHint}</p>
                </div>

                <label className="range">
                  <span className="row">
                    {ui.mixWhite}
                    <strong dir="ltr">{formatPercent(lang, mix.white / 100)}</strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.mixWhite}
                    min={MIN_LEVEL_PCT}
                    max={MAX_LEVEL_PCT}
                    step={1}
                    value={mix.white}
                    onChange={(e) => handleMixChange('white', Number(e.target.value))}
                  />
                </label>

                <label className="range">
                  <span className="row">
                    {ui.mixPink}
                    <strong dir="ltr">{formatPercent(lang, mix.pink / 100)}</strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.mixPink}
                    min={MIN_LEVEL_PCT}
                    max={MAX_LEVEL_PCT}
                    step={1}
                    value={mix.pink}
                    onChange={(e) => handleMixChange('pink', Number(e.target.value))}
                  />
                </label>

                <label className="range">
                  <span className="row">
                    {ui.mixBrown}
                    <strong dir="ltr">{formatPercent(lang, mix.brown / 100)}</strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.mixBrown}
                    min={MIN_LEVEL_PCT}
                    max={MAX_LEVEL_PCT}
                    step={1}
                    value={mix.brown}
                    onChange={(e) => handleMixChange('brown', Number(e.target.value))}
                  />
                </label>

                {!effectiveMixState.hasSignal && (
                  <p role="alert">{ui.mixZeroWarning}</p>
                )}
              </div>
            )}

            {audioFallback && (
              <p className="meta" role="note">
                {ui.audioFallbackNote}
              </p>
            )}
          </div>

          <div className="panel stack">
            <div>
              <h2>
                <IconAdjustments
                  size={18}
                  aria-hidden
                  style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.4rem' }}
                />
                {ui.shapingHeading}
              </h2>
              <p className="meta">{ui.shapingHint}</p>
            </div>

            <label className="range">
              <span className="row">
                {ui.lowPassLabel}
                <strong dir="ltr">{fmtHz(lowPassHz)}</strong>
              </span>
              <input
                type="range"
                aria-label={ui.lowPassLabel}
                min={MIN_LOW_PASS_HZ}
                max={MAX_LOW_PASS_HZ}
                step={20}
                value={lowPassHz}
                onChange={(e) => handleLowPassChange(Number(e.target.value))}
              />
            </label>

            <label className="range">
              <span className="row">
                {ui.highPassLabel}
                <strong dir="ltr">{fmtHz(highPassHz)}</strong>
              </span>
              <input
                type="range"
                aria-label={ui.highPassLabel}
                min={MIN_HIGH_PASS_HZ}
                max={MAX_HIGH_PASS_HZ}
                step={5}
                value={highPassHz}
                onChange={(e) => handleHighPassChange(Number(e.target.value))}
              />
            </label>

            <label className="range">
              <span className="row">
                {ui.stereoWidthLabel}
                <strong dir="ltr">{formatPercent(lang, stereoWidthPct / 100)}</strong>
              </span>
              <input
                type="range"
                aria-label={ui.stereoWidthLabel}
                min={MIN_STEREO_WIDTH_PCT}
                max={MAX_STEREO_WIDTH_PCT}
                step={1}
                value={stereoWidthPct}
                onChange={(e) => {
                  setStereoWidthPct(clampStereoWidthPct(Number(e.target.value)));
                  setActivePreset(null);
                }}
              />
            </label>

            <label className="range">
              <span className="row">
                {ui.driftLabel}
                <strong dir="ltr">{formatPercent(lang, driftPct / 100)}</strong>
              </span>
              <input
                type="range"
                aria-label={ui.driftLabel}
                min={MIN_DRIFT_PCT}
                max={MAX_DRIFT_PCT}
                step={1}
                value={driftPct}
                onChange={(e) => {
                  setDriftPct(clampDriftPct(Number(e.target.value)));
                  setActivePreset(null);
                }}
              />
            </label>

            <label className="range">
              <span className="row">
                {ui.volumeLabel}
                <strong dir="ltr">{formatPercent(lang, volumePct / 100)}</strong>
              </span>
              <input
                type="range"
                aria-label={ui.volumeLabel}
                min={MIN_VOLUME_PCT}
                max={MAX_VOLUME_PCT}
                step={1}
                value={volumePct}
                onChange={(e) => setVolumePct(clampVolumePct(Number(e.target.value)))}
              />
            </label>

            {volumePct > HIGH_VOLUME_WARNING_PCT && (
              <p role="alert">{ui.highVolumeWarning}</p>
            )}
          </div>

          <div className="panel stack">
            <div>
              <h2>
                <IconClock
                  size={18}
                  aria-hidden
                  style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.4rem' }}
                />
                {ui.timerHeading}
              </h2>
              <p className="meta">{ui.timerHint}</p>
            </div>

            <div className="actions">
              {TIMER_OPTIONS_MIN.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={timerMin === opt ? 'btn primary' : 'btn'}
                  aria-pressed={timerMin === opt}
                  onClick={() => {
                    setTimerMin(opt);
                    if (opt === 0) {
                      timerEndMsRef.current = null;
                      timerTotalSecRef.current = 0;
                      setRemainingSec(0);
                    } else if (isPlaying) {
                      timerTotalSecRef.current = opt * 60;
                      timerEndMsRef.current = Date.now() + opt * 60 * 1000;
                      setRemainingSec(opt * 60);
                    }
                  }}
                >
                  {opt === 0 ? ui.timerOff : `${formatNumber(lang, opt)} ${ui.unitMin}`}
                </button>
              ))}
            </div>

            {isPlaying && timerMin > 0 && (
              <p className="meta" aria-live="polite">
                {ui.timerRemaining}: <strong dir="ltr">{formatTimerClock(remainingSec)}</strong>
              </p>
            )}
          </div>
        </div>

        <div className="stack">
          <div className="panel stack">
            <div>
              <h2>
                <IconWaveSine
                  size={18}
                  aria-hidden
                  style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.4rem' }}
                />
                {ui.chartHeading}
              </h2>
              <p className="meta">{ui.chartHint}</p>
            </div>

            <div style={{ width: '100%', overflow: 'hidden' }}>
              <svg
                viewBox={`0 0 ${CHART_W} ${CHART_H}`}
                width="100%"
                role="img"
                aria-label={ui.chartAria}
                style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
              >
                {/* Plot frame */}
                <rect
                  x={CHART_PAD_L}
                  y={CHART_PAD_T}
                  width={plotW}
                  height={plotH}
                  rx={6}
                  fill="var(--surface-2, rgba(127,127,127,0.06))"
                  stroke="var(--border, rgba(127,127,127,0.28))"
                />

                {/* Horizontal dB grid lines */}
                {CHART_DB_TICKS.map((db) => {
                  const y = dbToY(db);
                  const isZero = db === 0;
                  return (
                    <g key={db}>
                      <line
                        x1={CHART_PAD_L}
                        y1={y}
                        x2={CHART_PAD_L + plotW}
                        y2={y}
                        stroke="var(--border, rgba(127,127,127,0.28))"
                        strokeDasharray={isZero ? undefined : '4 4'}
                        strokeWidth={isZero ? 1.2 : 0.8}
                      />
                      <text
                        x={CHART_PAD_L - 8}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="11"
                        fill="var(--muted, #6b7280)"
                      >
                        {db > 0 ? `+${db}` : String(db)}
                      </text>
                    </g>
                  );
                })}

                {/* Vertical frequency ticks */}
                {CHART_HZ_TICKS.map((hz) => {
                  const x = freqToLogX(hz, CHART_PAD_L, plotW, SPECTRUM_MIN_HZ, SPECTRUM_MAX_HZ);
                  const label = hz >= 1000 ? `${hz / 1000}k` : String(hz);
                  return (
                    <g key={hz}>
                      <line
                        x1={x}
                        y1={CHART_PAD_T}
                        x2={x}
                        y2={CHART_PAD_T + plotH}
                        stroke="var(--border, rgba(127,127,127,0.2))"
                        strokeDasharray="3 4"
                        strokeWidth={0.8}
                      />
                      <text
                        x={x}
                        y={CHART_PAD_T + plotH + 17}
                        textAnchor="middle"
                        fontSize="11"
                        fill="var(--muted, #6b7280)"
                      >
                        {label}
                      </text>
                    </g>
                  );
                })}

                {/* Active HPF / LPF cutoff indicators */}
                {highPassHz > MIN_HIGH_PASS_HZ && (
                  <line
                    x1={hpX}
                    y1={CHART_PAD_T}
                    x2={hpX}
                    y2={CHART_PAD_T + plotH}
                    stroke="#f59e0b"
                    strokeDasharray="5 3"
                    strokeWidth={1.6}
                  />
                )}
                {lowPassHz < MAX_LOW_PASS_HZ && (
                  <line
                    x1={lpX}
                    y1={CHART_PAD_T}
                    x2={lpX}
                    y2={CHART_PAD_T + plotH}
                    stroke="#f59e0b"
                    strokeDasharray="5 3"
                    strokeWidth={1.6}
                  />
                )}

                {/* Theoretical raw slope */}
                <path
                  d={rawPath}
                  fill="none"
                  stroke="var(--muted, #6b7280)"
                  strokeWidth={1.6}
                  strokeDasharray="5 4"
                  opacity={0.75}
                />

                {/* Filtered response curve */}
                <path
                  d={filteredPath}
                  fill="none"
                  stroke="var(--accent, #2563eb)"
                  strokeWidth={2.8}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            <div className="actions" style={{ gap: '1rem', flexWrap: 'wrap' }}>
              <span className="meta">
                <strong style={{ color: 'var(--accent, #2563eb)' }}>━</strong> {ui.legendFiltered}
              </span>
              <span className="meta">
                <strong>┅</strong> {ui.legendRaw}
              </span>
              <span className="meta">
                <strong style={{ color: '#f59e0b' }}>┆</strong> {ui.legendCutoff}:{' '}
                <span dir="ltr">
                  {fmtHz(highPassHz)} – {fmtHz(lowPassHz)}
                </span>
              </span>
            </div>
          </div>

          <div className="panel stack">
            <div>
              <h2>{ui.tableHeading}</h2>
              <p className="meta">{ui.tableHint}</p>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colColor}</th>
                    <th>{ui.colSlope}</th>
                    <th>{ui.col250}</th>
                    <th>{ui.col1k}</th>
                    <th>{ui.col4k}</th>
                  </tr>
                </thead>
                <tbody>
                  {colorTableRows.map((row) => {
                    const selected = mode === 'single' && color === row.color;
                    return (
                      <tr
                        key={row.color}
                        onClick={() => {
                          setMode('single');
                          setColor(row.color);
                          setActivePreset(null);
                        }}
                        style={{
                          cursor: 'pointer',
                          fontWeight: selected ? 600 : 400,
                        }}
                      >
                        <td>{ui[COLOR_UI_KEY[row.color]]}</td>
                        <td dir="ltr">{fmtSlope(row.slopeDbPerOct)}</td>
                        <td dir="ltr">{fmtDb(row.dbAt250Hz)}</td>
                        <td dir="ltr">{fmtDb(row.dbAt1kHz, false)}</td>
                        <td dir="ltr">{fmtDb(row.dbAt4kHz)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel stack">
            <div>
              <h2>{ui.exportHeading}</h2>
              <p className="meta">{ui.exportHint}</p>
            </div>

            <div className="stack">
              <span className="meta">{ui.exportDurationLabel}</span>
              <div className="actions">
                {WAV_DURATION_OPTIONS_SEC.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    className={wavDurationSec === sec ? 'btn primary' : 'btn'}
                    aria-pressed={wavDurationSec === sec}
                    onClick={() => {
                      setWavDurationSec(sec);
                      setLastExportBytes(null);
                    }}
                  >
                    <span dir="ltr">
                      {formatNumber(lang, sec)} {ui.unitSec}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <p className="meta" dir="ltr">
              {ui.exportMetaPrefix} · {formatNumber(lang, wavDurationSec)} {ui.unitSec} ·{' '}
              {formatNumber(lang, expectedWavBytes)} {ui.unitBytes} (
              {formatNumber(lang, expectedWavBytes / (1024 * 1024), {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{' '}
              {ui.unitMib})
            </p>

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={isExporting || (mode === 'mix' && !effectiveMixState.hasSignal)}
                onClick={handleDownloadWav}
              >
                <IconDownload size={18} aria-hidden />
                {isExporting ? ui.exportGenerating : ui.exportButton}
              </button>

              <Copy text={recipeSummary} common={common}>
                {ui.copySummaryButton}
              </Copy>
            </div>

            {lastExportBytes !== null && (
              <p className="meta" aria-live="polite">
                {ui.exportReadyNote}{' '}
                <code className="output" dir="ltr">
                  {formatNoiseWavFilename(mode, color, wavDurationSec)} (
                  {formatNumber(lang, lastExportBytes)} {ui.unitBytes})
                </code>
              </p>
            )}

            {exportError && <p role="alert">{ui.exportError}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
