import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconClock,
  IconDownload,
  IconHeadphones,
  IconPlayerPlay,
  IconPlayerStop,
  IconVolume,
  IconWaveSine,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BEAT_MODES,
  BRAINWAVE_BANDS,
  DEFAULT_BEAT_HZ,
  DEFAULT_CARRIER_HZ,
  DEFAULT_ISOCHRONIC_DEPTH_PCT,
  DEFAULT_ISOCHRONIC_SHAPE,
  DEFAULT_MODE,
  DEFAULT_PINK_NOISE_PCT,
  DEFAULT_SAMPLE_RATE,
  DEFAULT_TIMER_MIN,
  DEFAULT_TONE_PCT,
  DEFAULT_VOLUME_PCT,
  DEFAULT_WAV_DURATION_SEC,
  HIGH_VOLUME_WARNING_PCT,
  ISOCHRONIC_SHAPES,
  MAX_BEAT_HZ,
  MAX_CARRIER_HZ,
  MAX_PCT,
  MIN_BEAT_HZ,
  MIN_CARRIER_HZ,
  MIN_PCT,
  TIMER_OPTIONS_MIN,
  WAV_DURATION_OPTIONS_SEC,
  applyLoopCrossfade,
  buildBeatWav,
  buildIsochronicCycleBuffer,
  buildWavePreviewData,
  clampBeatHz,
  clampCarrierHz,
  clampPct,
  classifyBrainwaveBand,
  computeBinauralFrequencies,
  computeFadeOutGain,
  computeLoopPlan,
  computeStereoWavByteLength,
  formatBeatWavFilename,
  formatTimerClock,
  generatePinkNoiseChannel,
  pointsToSvgPath,
  type BandId,
  type BeatMode,
  type BrainwaveBand,
  type IsochronicShape,
  type TimerOptionMin,
  type WavDurationSec,
} from './beats';

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

type AudioEngine = {
  ctx: AudioContext;
  leftOsc: OscillatorNode;
  rightOsc: OscillatorNode;
  isoCarrierOsc: OscillatorNode;
  isoAmpGain: GainNode;
  isoDepthGain: GainNode;
  isoLfoSrc: AudioBufferSourceNode;
  isoBuffers: Record<IsochronicShape, AudioBuffer>;
  binauralGain: GainNode;
  isoMixGain: GainNode;
  toneMasterGain: GainNode;
  pinkSrc: AudioBufferSourceNode;
  pinkGain: GainNode;
  limiter: DynamicsCompressorNode;
  timerGain: GainNode;
  masterGain: GainNode;
};

const START_FADE_SEC = 0.08;
const STOP_FADE_SEC = 0.09;
const RAMP_TC_SEC = 0.035;
const PINK_LOOP_SEC = 4;
const ISO_CYCLE_LEN = 2048;

const CHART_W = 540;
const CHART_H = 224;
const CHART_PAD_L = 40;
const CHART_PAD_R = 14;
const CHART_PAD_T = 18;
const CHART_PAD_B = 28;

const MODE_UI_KEY: Record<BeatMode, string> = {
  binaural: 'modeBinaural',
  isochronic: 'modeIsochronic',
  dual: 'modeDual',
};

const BAND_UI_KEY: Record<BandId, string> = {
  delta: 'bandDelta',
  theta: 'bandTheta',
  alpha: 'bandAlpha',
  beta: 'bandBeta',
  gamma: 'bandGamma',
};

const BAND_DESC_UI_KEY: Record<BandId, string> = {
  delta: 'bandDescDelta',
  theta: 'bandDescTheta',
  alpha: 'bandDescAlpha',
  beta: 'bandDescBeta',
  gamma: 'bandDescGamma',
};

const SHAPE_UI_KEY: Record<IsochronicShape, string> = {
  smoothPulse: 'isoShapeSmoothPulse',
  sine: 'isoShapeSine',
};

function fmtHzValue(lang: AppProps['lang'], value: number, unit: string): string {
  const decimals = Number.isInteger(value) ? 0 : 1;
  return `${formatNumber(lang, value, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: 1,
  })} ${unit}`;
}

function fmtHzFixed(lang: AppProps['lang'], value: number, unit: string): string {
  return `${formatNumber(lang, value, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} ${unit}`;
}

function fmtMs(lang: AppProps['lang'], value: number, unit: string): string {
  return `${formatNumber(lang, value, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} ${unit}`;
}

function computeModeGains(mode: BeatMode): { binaural: number; iso: number } {
  if (mode === 'binaural') return { binaural: 1, iso: 0 };
  if (mode === 'isochronic') return { binaural: 0, iso: 1 };
  return { binaural: Math.SQRT1_2, iso: Math.SQRT1_2 };
}

function createIsoAudioBuffer(ctx: AudioContext, shape: IsochronicShape): AudioBuffer {
  const data: Float32Array = buildIsochronicCycleBuffer(shape, ISO_CYCLE_LEN);
  const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate || DEFAULT_SAMPLE_RATE);
  buffer.getChannelData(0).set(data);
  return buffer;
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<BeatMode>(DEFAULT_MODE);
  const [carrierHz, setCarrierHz] = useState<number>(DEFAULT_CARRIER_HZ);
  const [beatHz, setBeatHz] = useState<number>(DEFAULT_BEAT_HZ);
  const [isoShape, setIsoShape] = useState<IsochronicShape>(DEFAULT_ISOCHRONIC_SHAPE);
  const [isoDepthPct, setIsoDepthPct] = useState<number>(DEFAULT_ISOCHRONIC_DEPTH_PCT);
  const [tonePct, setTonePct] = useState<number>(DEFAULT_TONE_PCT);
  const [pinkNoisePct, setPinkNoisePct] = useState<number>(DEFAULT_PINK_NOISE_PCT);
  const [volumePct, setVolumePct] = useState<number>(DEFAULT_VOLUME_PCT);
  const [timerMin, setTimerMin] = useState<TimerOptionMin>(DEFAULT_TIMER_MIN);
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioFallback, setAudioFallback] = useState<boolean>(false);
  const [wavDurationSec, setWavDurationSec] = useState<WavDurationSec>(DEFAULT_WAV_DURATION_SEC);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportError, setExportError] = useState<boolean>(false);
  const [lastExport, setLastExport] = useState<{ bytes: number; frames: number; cycles: number } | null>(null);

  const engineRef = useRef<AudioEngine | null>(null);
  const stopTimerRef = useRef<number | null>(null);
  const exportTimerRef = useRef<number | null>(null);
  const timerEndMsRef = useRef<number | null>(null);
  const timerTotalSecRef = useRef<number>(0);
  const activeShapeRef = useRef<IsochronicShape>(isoShape);

  const freqResult = useMemo(
    () => computeBinauralFrequencies(carrierHz, beatHz),
    [beatHz, carrierHz],
  );

  const activeBand: BandId = useMemo(() => classifyBrainwaveBand(beatHz), [beatHz]);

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

    const oscNodes: Array<OscillatorNode | AudioBufferSourceNode> = [
      engine.leftOsc,
      engine.rightOsc,
      engine.isoCarrierOsc,
      engine.isoLfoSrc,
      engine.pinkSrc,
    ];
    for (const node of oscNodes) {
      try {
        node.stop();
      } catch {
        // Already stopped
      }
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }

    const otherNodes: AudioNode[] = [
      engine.isoAmpGain,
      engine.isoDepthGain,
      engine.binauralGain,
      engine.isoMixGain,
      engine.toneMasterGain,
      engine.pinkGain,
      engine.limiter,
      engine.timerGain,
      engine.masterGain,
    ];
    for (const node of otherNodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore
      }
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
    const stopAt = now + STOP_FADE_SEC + 0.02;
    try {
      engine.masterGain.gain.cancelScheduledValues(now);
      engine.masterGain.gain.setValueAtTime(Math.max(0.0001, engine.masterGain.gain.value), now);
      engine.masterGain.gain.linearRampToValueAtTime(0.0001, now + STOP_FADE_SEC);
      engine.leftOsc.stop(stopAt);
      engine.rightOsc.stop(stopAt);
      engine.isoCarrierOsc.stop(stopAt);
      engine.isoLfoSrc.stop(stopAt);
      engine.pinkSrc.stop(stopAt);
    } catch {
      for (const node of [
        engine.leftOsc,
        engine.rightOsc,
        engine.isoCarrierOsc,
        engine.isoLfoSrc,
        engine.pinkSrc,
      ]) {
        try {
          node.stop();
        } catch {
          // Ignore
        }
      }
    }

    stopTimerRef.current = window.setTimeout(() => {
      stopTimerRef.current = null;
      for (const node of [
        engine.leftOsc,
        engine.rightOsc,
        engine.isoCarrierOsc,
        engine.isoLfoSrc,
        engine.pinkSrc,
        engine.isoAmpGain,
        engine.isoDepthGain,
        engine.binauralGain,
        engine.isoMixGain,
        engine.toneMasterGain,
        engine.pinkGain,
        engine.limiter,
        engine.timerGain,
        engine.masterGain,
      ]) {
        try {
          node.disconnect();
        } catch {
          // Ignore
        }
      }
      engine.ctx.close().catch(() => {});
    }, Math.round((STOP_FADE_SEC + 0.1) * 1000));
  }, [clearStopTimer]);

  const startPlayback = useCallback((): boolean => {
    if (!freqResult.ok) return false;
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
      const { leftHz, rightHz } = freqResult.data;

      // Binaural stereo path: separate oscillators routed strictly to Left (0) and Right (1)
      const leftOsc = ctx.createOscillator();
      leftOsc.type = 'sine';
      leftOsc.frequency.setValueAtTime(leftHz, now);

      const rightOsc = ctx.createOscillator();
      rightOsc.type = 'sine';
      rightOsc.frequency.setValueAtTime(rightHz, now);

      const merger = ctx.createChannelMerger(2);
      leftOsc.connect(merger, 0, 0);
      rightOsc.connect(merger, 0, 1);

      const modeGains = computeModeGains(mode);
      const binauralGain = ctx.createGain();
      binauralGain.gain.setValueAtTime(modeGains.binaural, now);
      merger.connect(binauralGain);

      // Isochronic path: sample-accurate looping 1-cycle envelope modulating gain in [0, 1]
      const isoCarrierOsc = ctx.createOscillator();
      isoCarrierOsc.type = 'sine';
      isoCarrierOsc.frequency.setValueAtTime(carrierHz, now);

      const depth = clampPct(isoDepthPct) / 100;
      const isoAmpGain = ctx.createGain();
      isoAmpGain.gain.setValueAtTime(1 - depth, now);

      const isoDepthGain = ctx.createGain();
      isoDepthGain.gain.setValueAtTime(depth, now);

      const isoBuffers: Record<IsochronicShape, AudioBuffer> = {
        smoothPulse: createIsoAudioBuffer(ctx, 'smoothPulse'),
        sine: createIsoAudioBuffer(ctx, 'sine'),
      };

      const isoLfoSrc = ctx.createBufferSource();
      isoLfoSrc.buffer = isoBuffers[isoShape];
      isoLfoSrc.loop = true;
      const lfoRate = Math.max(0.001, (beatHz * ISO_CYCLE_LEN) / sampleRate);
      isoLfoSrc.playbackRate.setValueAtTime(lfoRate, now);

      isoLfoSrc.connect(isoDepthGain);
      isoDepthGain.connect(isoAmpGain.gain);
      isoCarrierOsc.connect(isoAmpGain);

      const isoMixGain = ctx.createGain();
      isoMixGain.gain.setValueAtTime(modeGains.iso, now);
      isoAmpGain.connect(isoMixGain);

      const toneMasterGain = ctx.createGain();
      toneMasterGain.gain.setValueAtTime((clampPct(tonePct) / 100) * 0.45, now);
      binauralGain.connect(toneMasterGain);
      isoMixGain.connect(toneMasterGain);

      // Seamless pink noise bed path
      const loopFrames = Math.round(sampleRate * PINK_LOOP_SEC);
      const fadeFrames = Math.round(sampleRate * 0.35);
      const pinkBuf = ctx.createBuffer(2, loopFrames, sampleRate);
      const rawPinkL: Float32Array = generatePinkNoiseChannel(loopFrames + fadeFrames, 1409);
      const rawPinkR: Float32Array = generatePinkNoiseChannel(loopFrames + fadeFrames, 7919);
      pinkBuf.getChannelData(0).set(applyLoopCrossfade(rawPinkL, fadeFrames));
      pinkBuf.getChannelData(1).set(applyLoopCrossfade(rawPinkR, fadeFrames));

      const pinkSrc = ctx.createBufferSource();
      pinkSrc.buffer = pinkBuf;
      pinkSrc.loop = true;

      const pinkGain = ctx.createGain();
      pinkGain.gain.setValueAtTime(clampPct(pinkNoisePct) / 100, now);
      pinkSrc.connect(pinkGain);

      // Safety soft limiter + sleep timer fade + master volume
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.setValueAtTime(-3, now);
      limiter.knee.setValueAtTime(12, now);
      limiter.ratio.setValueAtTime(8, now);
      limiter.attack.setValueAtTime(0.005, now);
      limiter.release.setValueAtTime(0.15, now);

      const timerGain = ctx.createGain();
      timerGain.gain.setValueAtTime(1, now);

      const masterGain = ctx.createGain();
      const targetAmp = Math.max(0.0001, clampPct(volumePct) / 100);
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.gain.linearRampToValueAtTime(targetAmp, now + START_FADE_SEC);

      toneMasterGain.connect(limiter);
      pinkGain.connect(limiter);
      limiter.connect(timerGain);
      timerGain.connect(masterGain);
      masterGain.connect(ctx.destination);

      leftOsc.start(now);
      rightOsc.start(now);
      isoCarrierOsc.start(now);
      isoLfoSrc.start(now);
      pinkSrc.start(now);

      activeShapeRef.current = isoShape;
      engineRef.current = {
        ctx,
        leftOsc,
        rightOsc,
        isoCarrierOsc,
        isoAmpGain,
        isoDepthGain,
        isoLfoSrc,
        isoBuffers,
        binauralGain,
        isoMixGain,
        toneMasterGain,
        pinkSrc,
        pinkGain,
        limiter,
        timerGain,
        masterGain,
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
  }, [
    beatHz,
    carrierHz,
    destroyEngineNow,
    freqResult,
    isoDepthPct,
    isoShape,
    mode,
    pinkNoisePct,
    timerMin,
    tonePct,
    volumePct,
  ]);

  const togglePlayback = useCallback(() => {
    if (isPlaying) {
      stopPlayback();
    } else {
      startPlayback();
    }
  }, [isPlaying, startPlayback, stopPlayback]);

  // Live update oscillator & modulation frequencies via AudioParam
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !freqResult.ok) return;
    const now = engine.ctx.currentTime;
    const sampleRate = engine.ctx.sampleRate || DEFAULT_SAMPLE_RATE;
    engine.leftOsc.frequency.setTargetAtTime(freqResult.data.leftHz, now, RAMP_TC_SEC);
    engine.rightOsc.frequency.setTargetAtTime(freqResult.data.rightHz, now, RAMP_TC_SEC);
    engine.isoCarrierOsc.frequency.setTargetAtTime(carrierHz, now, RAMP_TC_SEC);
    const lfoRate = Math.max(0.001, (beatHz * ISO_CYCLE_LEN) / sampleRate);
    engine.isoLfoSrc.playbackRate.setTargetAtTime(lfoRate, now, RAMP_TC_SEC);
  }, [beatHz, carrierHz, freqResult]);

  // Live update synthesis mode blend
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const now = engine.ctx.currentTime;
    const gains = computeModeGains(mode);
    engine.binauralGain.gain.setTargetAtTime(gains.binaural, now, RAMP_TC_SEC);
    engine.isoMixGain.gain.setTargetAtTime(gains.iso, now, RAMP_TC_SEC);
  }, [mode]);

  // Live update isochronic depth
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const now = engine.ctx.currentTime;
    const depth = clampPct(isoDepthPct) / 100;
    engine.isoAmpGain.gain.setTargetAtTime(1 - depth, now, RAMP_TC_SEC);
    engine.isoDepthGain.gain.setTargetAtTime(depth, now, RAMP_TC_SEC);
  }, [isoDepthPct]);

  // Swap 1-cycle isochronic shape buffer live without restarting AudioContext
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || activeShapeRef.current === isoShape) return;
    const now = engine.ctx.currentTime;
    const sampleRate = engine.ctx.sampleRate || DEFAULT_SAMPLE_RATE;
    try {
      const oldSrc = engine.isoLfoSrc;
      const newSrc = engine.ctx.createBufferSource();
      newSrc.buffer = engine.isoBuffers[isoShape];
      newSrc.loop = true;
      const lfoRate = Math.max(0.001, (beatHz * ISO_CYCLE_LEN) / sampleRate);
      newSrc.playbackRate.setValueAtTime(lfoRate, now);
      newSrc.connect(engine.isoDepthGain);
      newSrc.start(now);
      oldSrc.stop(now + 0.01);
      oldSrc.disconnect();
      engine.isoLfoSrc = newSrc;
      activeShapeRef.current = isoShape;
    } catch {
      // Ignore swap errors
    }
  }, [beatHz, isoShape]);

  // Live update tone level, pink noise bed, and master volume
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const now = engine.ctx.currentTime;
    engine.toneMasterGain.gain.setTargetAtTime((clampPct(tonePct) / 100) * 0.45, now, RAMP_TC_SEC);
    engine.pinkGain.gain.setTargetAtTime(clampPct(pinkNoisePct) / 100, now, RAMP_TC_SEC);
    const targetAmp = Math.max(0.0001, clampPct(volumePct) / 100);
    engine.masterGain.gain.setTargetAtTime(targetAmp, now, RAMP_TC_SEC);
  }, [pinkNoisePct, tonePct, volumePct]);

  // Session / sleep timer with smooth raised-cosine fade-out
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

  useEffect(() => {
    return () => {
      if (exportTimerRef.current !== null) {
        window.clearTimeout(exportTimerRef.current);
      }
      destroyEngineNow();
    };
  }, [destroyEngineNow]);

  const applyBandPreset = (band: BrainwaveBand) => {
    setCarrierHz(clampCarrierHz(band.presetCarrierHz));
    setBeatHz(clampBeatHz(band.presetBeatHz));
    setPinkNoisePct(clampPct(band.presetPinkPct));
    setExportError(false);
    setLastExport(null);
  };

  const handleDownloadWav = () => {
    if (isExporting || !freqResult.ok) return;
    setIsExporting(true);
    setExportError(false);

    exportTimerRef.current = window.setTimeout(() => {
      exportTimerRef.current = null;
      const res = buildBeatWav({
        mode,
        carrierHz,
        beatHz,
        isochronicShape: isoShape,
        isochronicDepthPct: isoDepthPct,
        tonePct,
        pinkNoisePct,
        volumePct: Math.max(10, volumePct),
        durationSec: wavDurationSec,
        sampleRate: DEFAULT_SAMPLE_RATE,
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
      anchor.download = formatBeatWavFilename(mode, activeBand, beatHz, wavDurationSec);
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);

      setLastExport({
        bytes: res.data.byteLength,
        frames: res.data.frameCount,
        cycles: res.data.loopPlan.beatCycles,
      });
      setIsExporting(false);
    }, 20);
  };

  const loopPlanResult = useMemo(
    () => computeLoopPlan(carrierHz, beatHz, wavDurationSec, DEFAULT_SAMPLE_RATE),
    [beatHz, carrierHz, wavDurationSec],
  );

  const preview = useMemo(
    () =>
      buildWavePreviewData({
        mode,
        carrierHz,
        beatHz,
        isochronicShape: isoShape,
        isochronicDepthPct: isoDepthPct,
        width: CHART_W,
        height: CHART_H,
        padLeft: CHART_PAD_L,
        padRight: CHART_PAD_R,
        padTop: CHART_PAD_T,
        padBottom: CHART_PAD_B,
        pointCount: 360,
      }),
    [beatHz, carrierHz, isoDepthPct, isoShape, mode],
  );

  const leftPath = useMemo(
    () => pointsToSvgPath(preview.points.map((pt) => ({ x: pt.x, y: pt.yLeft }))),
    [preview.points],
  );
  const rightPath = useMemo(
    () => pointsToSvgPath(preview.points.map((pt) => ({ x: pt.x, y: pt.yRight }))),
    [preview.points],
  );
  const combinedPath = useMemo(
    () => pointsToSvgPath(preview.points.map((pt) => ({ x: pt.x, y: pt.yCombined }))),
    [preview.points],
  );
  const envPosPath = useMemo(
    () => pointsToSvgPath(preview.points.map((pt) => ({ x: pt.x, y: pt.yEnvPos }))),
    [preview.points],
  );
  const envNegPath = useMemo(
    () => pointsToSvgPath(preview.points.map((pt) => ({ x: pt.x, y: pt.yEnvNeg }))),
    [preview.points],
  );

  const plotW = CHART_W - CHART_PAD_L - CHART_PAD_R;
  const plotH = CHART_H - CHART_PAD_T - CHART_PAD_B;
  const midY = CHART_PAD_T + plotH * 0.5;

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

  const timerDisplay =
    timerMin === 0
      ? ui.timerOffShort
      : isPlaying
        ? formatTimerClock(remainingSec)
        : `${formatNumber(lang, timerMin)} ${ui.unitMin}`;

  const recipeSummary = useMemo(() => {
    const leftText = freqResult.ok ? freqResult.data.leftHz.toFixed(1) : '—';
    const rightText = freqResult.ok ? freqResult.data.rightHz.toFixed(1) : '—';
    return `${ui.summaryPrefix}: ${ui[MODE_UI_KEY[mode]]} | ${ui[BAND_UI_KEY[activeBand]]} (${beatHz} Hz) | L:${leftText} Hz / R:${rightText} Hz | Carrier:${carrierHz} Hz | Tone:${tonePct}% | Pink:${pinkNoisePct}% | Vol:${volumePct}%`;
  }, [activeBand, beatHz, carrierHz, freqResult, mode, pinkNoisePct, tonePct, ui, volumePct]);

  const showZeroSignalWarning = tonePct === 0 && pinkNoisePct === 0;
  const showHeadphoneGuidance = mode === 'binaural' || mode === 'dual';

  return (
    <div className="stack">
      <p className="meta" role="note">
        <strong>{ui.disclaimerTitle}</strong> {ui.disclaimerBody}
      </p>

      <div className="panel row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div className="stat">
          <strong>{statusText}</strong>
          <span>{ui.statStatus}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">
            {freqResult.ok ? fmtHzFixed(lang, freqResult.data.leftHz, ui.unitHz) : '—'}
          </strong>
          <span>{ui.statLeftEar}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">
            {freqResult.ok ? fmtHzFixed(lang, freqResult.data.rightHz, ui.unitHz) : '—'}
          </strong>
          <span>{ui.statRightEar}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">
            {fmtHzValue(lang, beatHz, ui.unitHz)} · {ui[BAND_UI_KEY[activeBand]]}
          </strong>
          <span>{ui.statBeatBand}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">{timerDisplay}</strong>
          <span>{ui.statTimer}</span>
        </div>
      </div>

      {!freqResult.ok && (
        <p className="meta" role="alert">
          {ui.invalidSettingsError}
        </p>
      )}

      {audioFallback && (
        <p className="meta" role="alert">
          {ui.audioFallbackNote}
        </p>
      )}

      <div className="split">
        <div className="stack">
          <section className="panel stack">
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
                  <IconWaveSine size={20} aria-hidden />
                  {ui.modeHeading}
                </h2>
                <p className="meta" style={{ margin: '0.25rem 0 0' }}>{ui.modeHint}</p>
              </div>
              <button
                type="button"
                className={isPlaying ? 'btn' : 'btn primary'}
                onClick={togglePlayback}
                disabled={!freqResult.ok}
              >
                {isPlaying ? <IconPlayerStop size={18} aria-hidden /> : <IconPlayerPlay size={18} aria-hidden />}
                {isPlaying ? ui.stopButton : ui.playButton}
              </button>
            </div>

            <div className="actions" role="group" aria-label={ui.modeHeading}>
              {BEAT_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={mode === m ? 'btn primary' : 'btn'}
                  aria-pressed={mode === m}
                  onClick={() => setMode(m)}
                >
                  {ui[MODE_UI_KEY[m]]}
                </button>
              ))}
            </div>

            <p className="meta" role="note" style={{ display: 'flex', alignItems: 'flex-start', gap: '0.4rem', margin: 0 }}>
              {showHeadphoneGuidance ? (
                <IconHeadphones size={18} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              ) : (
                <IconVolume size={18} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              )}
              <span>
                <strong>{showHeadphoneGuidance ? ui.headphoneNoteTitle : ui.speakerNoteTitle}</strong>{' '}
                {showHeadphoneGuidance ? ui.headphoneNoteBody : ui.speakerNoteBody}
              </span>
            </p>

            <div>
              <span className="meta" style={{ display: 'block', marginBottom: '0.4rem' }}>
                {ui.presetsLabel}
              </span>
              <div className="actions">
                {BRAINWAVE_BANDS.map((band) => {
                  const isActive =
                    activeBand === band.id && Math.abs(beatHz - band.presetBeatHz) < 0.01;
                  return (
                    <button
                      key={band.id}
                      type="button"
                      className={isActive ? 'btn primary' : 'btn'}
                      aria-pressed={isActive}
                      onClick={() => applyBandPreset(band)}
                    >
                      {ui[BAND_UI_KEY[band.id]]} ({fmtHzValue(lang, band.presetBeatHz, ui.unitHz)})
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="panel stack">
            <div>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
                <IconAdjustments size={20} aria-hidden />
                {ui.tuningHeading}
              </h2>
              <p className="meta" style={{ margin: '0.25rem 0 0' }}>{ui.tuningHint}</p>
            </div>

            <label className="range">
              <span className="row">
                {ui.carrierLabel}
                <strong dir="ltr">{fmtHzValue(lang, carrierHz, ui.unitHz)}</strong>
              </span>
              <input
                type="range"
                aria-label={ui.carrierLabel}
                min={MIN_CARRIER_HZ}
                max={MAX_CARRIER_HZ}
                step={1}
                value={carrierHz}
                onChange={(e) => setCarrierHz(clampCarrierHz(Number(e.target.value)))}
              />
            </label>

            <label className="range">
              <span className="row">
                {ui.beatLabel}
                <strong dir="ltr">
                  {fmtHzValue(lang, beatHz, ui.unitHz)} · {ui[BAND_UI_KEY[activeBand]]} ({ui[BAND_DESC_UI_KEY[activeBand]]})
                </strong>
              </span>
              <input
                type="range"
                aria-label={ui.beatLabel}
                min={MIN_BEAT_HZ}
                max={MAX_BEAT_HZ}
                step={0.5}
                value={beatHz}
                onChange={(e) => setBeatHz(clampBeatHz(Number(e.target.value)))}
              />
            </label>

            {mode !== 'binaural' && (
              <div className="stack" style={{ gap: '0.6rem' }}>
                <div>
                  <span className="meta" style={{ display: 'block', marginBottom: '0.35rem' }}>
                    {ui.isoShapeLabel}
                  </span>
                  <div className="actions">
                    {ISOCHRONIC_SHAPES.map((shape) => (
                      <button
                        key={shape}
                        type="button"
                        className={isoShape === shape ? 'btn primary' : 'btn'}
                        aria-pressed={isoShape === shape}
                        onClick={() => setIsoShape(shape)}
                      >
                        {ui[SHAPE_UI_KEY[shape]]}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="range">
                  <span className="row">
                    {ui.isoDepthLabel}
                    <strong dir="ltr">{formatNumber(lang, isoDepthPct)}{ui.unitPct}</strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.isoDepthLabel}
                    min={MIN_PCT}
                    max={MAX_PCT}
                    step={1}
                    value={isoDepthPct}
                    onChange={(e) => setIsoDepthPct(clampPct(Number(e.target.value)))}
                  />
                </label>
              </div>
            )}

            <div className="pair">
              <label className="range">
                <span className="row">
                  {ui.toneLevelLabel}
                  <strong dir="ltr">{formatNumber(lang, tonePct)}{ui.unitPct}</strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.toneLevelLabel}
                  min={MIN_PCT}
                  max={MAX_PCT}
                  step={1}
                  value={tonePct}
                  onChange={(e) => setTonePct(clampPct(Number(e.target.value)))}
                />
              </label>

              <label className="range">
                <span className="row">
                  {ui.pinkLevelLabel}
                  <strong dir="ltr">{formatNumber(lang, pinkNoisePct)}{ui.unitPct}</strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.pinkLevelLabel}
                  min={MIN_PCT}
                  max={MAX_PCT}
                  step={1}
                  value={pinkNoisePct}
                  onChange={(e) => setPinkNoisePct(clampPct(Number(e.target.value)))}
                />
              </label>
            </div>

            {showZeroSignalWarning && (
              <p className="meta" role="alert">
                {ui.mixZeroWarning}
              </p>
            )}

            <label className="range">
              <span className="row">
                {ui.volumeLabel}
                <strong dir="ltr">{formatNumber(lang, volumePct)}{ui.unitPct}</strong>
              </span>
              <input
                type="range"
                aria-label={ui.volumeLabel}
                min={MIN_PCT}
                max={MAX_PCT}
                step={1}
                value={volumePct}
                onChange={(e) => setVolumePct(clampPct(Number(e.target.value)))}
              />
            </label>

            {volumePct > HIGH_VOLUME_WARNING_PCT && (
              <p className="meta" role="alert">
                {ui.highVolumeWarning}
              </p>
            )}

            <div className="actions">
              <Copy text={recipeSummary} common={common}>
                {ui.copyRecipeButton}
              </Copy>
            </div>
          </section>

          <section className="panel stack">
            <div>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
                <IconClock size={20} aria-hidden />
                {ui.timerHeading}
              </h2>
              <p className="meta" style={{ margin: '0.25rem 0 0' }}>{ui.timerHint}</p>
            </div>
            <div className="actions" role="group" aria-label={ui.timerHeading}>
              {TIMER_OPTIONS_MIN.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  className={timerMin === mins ? 'btn primary' : 'btn'}
                  aria-pressed={timerMin === mins}
                  onClick={() => setTimerMin(mins)}
                >
                  {mins === 0 ? ui.timerOff : `${formatNumber(lang, mins)} ${ui.unitMin}`}
                </button>
              ))}
            </div>
            {isPlaying && timerMin > 0 && (
              <p className="meta" aria-live="polite" style={{ margin: 0 }}>
                {ui.timerRemaining}: <strong dir="ltr">{formatTimerClock(remainingSec)}</strong>
              </p>
            )}
          </section>
        </div>

        <div className="stack">
          <section className="panel stack">
            <div>
              <h2 style={{ margin: 0 }}>{ui.chartHeading}</h2>
              <p className="meta" style={{ margin: '0.25rem 0 0' }}>{ui.chartHint}</p>
            </div>

            <div style={{ width: '100%', overflowX: 'hidden' }}>
              <svg
                role="img"
                aria-label={ui.chartAria}
                viewBox={`0 0 ${CHART_W} ${CHART_H}`}
                width="100%"
                style={{ display: 'block', height: 'auto', maxWidth: '100%' }}
              >
                <rect
                  x={CHART_PAD_L}
                  y={CHART_PAD_T}
                  width={plotW}
                  height={plotH}
                  rx={6}
                  fill="currentColor"
                  fillOpacity={0.03}
                  stroke="currentColor"
                  strokeOpacity={0.14}
                />
                <line
                  x1={CHART_PAD_L}
                  y1={midY}
                  x2={CHART_PAD_L + plotW}
                  y2={midY}
                  stroke="currentColor"
                  strokeOpacity={0.2}
                  strokeDasharray="4 4"
                />
                <line
                  x1={CHART_PAD_L + plotW * 0.5}
                  y1={CHART_PAD_T}
                  x2={CHART_PAD_L + plotW * 0.5}
                  y2={CHART_PAD_T + plotH}
                  stroke="currentColor"
                  strokeOpacity={0.14}
                  strokeDasharray="3 4"
                />

                {mode !== 'isochronic' && (
                  <>
                    <path
                      d={leftPath}
                      fill="none"
                      stroke="#2563eb"
                      strokeOpacity={0.45}
                      strokeWidth={1.3}
                    />
                    <path
                      d={rightPath}
                      fill="none"
                      stroke="#e11d48"
                      strokeOpacity={0.45}
                      strokeWidth={1.3}
                    />
                  </>
                )}

                <path
                  d={combinedPath}
                  fill="none"
                  stroke="#0f766e"
                  strokeWidth={2}
                />

                <path
                  d={envPosPath}
                  fill="none"
                  stroke="#d97706"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                />
                <path
                  d={envNegPath}
                  fill="none"
                  stroke="#d97706"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                />

                <text
                  x={CHART_PAD_L - 6}
                  y={CHART_PAD_T + 10}
                  textAnchor="end"
                  fontSize="10"
                  fill="currentColor"
                  fillOpacity={0.65}
                >
                  +1
                </text>
                <text
                  x={CHART_PAD_L - 6}
                  y={midY + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="currentColor"
                  fillOpacity={0.65}
                >
                  0
                </text>
                <text
                  x={CHART_PAD_L - 6}
                  y={CHART_PAD_T + plotH - 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="currentColor"
                  fillOpacity={0.65}
                >
                  −1
                </text>

                <text
                  x={CHART_PAD_L}
                  y={CHART_H - 8}
                  textAnchor="start"
                  fontSize="10"
                  fill="currentColor"
                  fillOpacity={0.65}
                >
                  0 {ui.unitMs}
                </text>
                <text
                  x={CHART_PAD_L + plotW * 0.5}
                  y={CHART_H - 8}
                  textAnchor="middle"
                  fontSize="10"
                  fill="currentColor"
                  fillOpacity={0.65}
                >
                  {formatNumber(lang, preview.windowDurationMs * 0.5, { maximumFractionDigits: 1 })} {ui.unitMs}
                </text>
                <text
                  x={CHART_PAD_L + plotW}
                  y={CHART_H - 8}
                  textAnchor="end"
                  fontSize="10"
                  fill="currentColor"
                  fillOpacity={0.65}
                >
                  {formatNumber(lang, preview.windowDurationMs, { maximumFractionDigits: 1 })} {ui.unitMs}
                </text>
              </svg>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.85rem' }}>
              {mode !== 'isochronic' && (
                <>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <span style={{ width: 12, height: 2, background: '#2563eb', display: 'inline-block' }} />
                    {ui.legendLeft}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <span style={{ width: 12, height: 2, background: '#e11d48', display: 'inline-block' }} />
                    {ui.legendRight}
                  </span>
                </>
              )}
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{ width: 12, height: 3, background: '#0f766e', display: 'inline-block' }} />
                {ui.legendCombined}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{ width: 12, height: 2, borderTop: '2px dashed #d97706', display: 'inline-block' }} />
                {ui.legendEnvelope}
              </span>
            </div>

            <p className="meta" style={{ margin: 0 }}>
              {ui.chartWindowLabel}{' '}
              <strong dir="ltr">{fmtMs(lang, preview.windowDurationMs, ui.unitMs)}</strong>
              {preview.isVisuallyScaled ? ` · ${ui.chartRatioNote}` : ''}
            </p>
          </section>

          <section className="panel stack">
            <div>
              <h2 style={{ margin: 0 }}>{ui.exportHeading}</h2>
              <p className="meta" style={{ margin: '0.25rem 0 0' }}>{ui.exportHint}</p>
            </div>

            <div>
              <span className="meta" style={{ display: 'block', marginBottom: '0.35rem' }}>
                {ui.exportDurationLabel}
              </span>
              <div className="actions">
                {WAV_DURATION_OPTIONS_SEC.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    className={wavDurationSec === sec ? 'btn primary' : 'btn'}
                    aria-pressed={wavDurationSec === sec}
                    onClick={() => {
                      setWavDurationSec(sec);
                      setLastExport(null);
                      setExportError(false);
                    }}
                  >
                    {formatNumber(lang, sec)} {ui.unitSec}
                  </button>
                ))}
              </div>
            </div>

            {loopPlanResult.ok && (
              <div className="row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
                <div className="stat">
                  <strong dir="ltr">
                    {formatNumber(lang, loopPlanResult.data.beatCycles)} {ui.unitCycles}
                  </strong>
                  <span>{ui.exportPlanCycles}</span>
                </div>
                <div className="stat">
                  <strong dir="ltr">
                    {formatNumber(lang, loopPlanResult.data.exactDurationSec, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{' '}
                    {ui.unitSec}
                  </strong>
                  <span>{ui.exportPlanDuration}</span>
                </div>
                <div className="stat">
                  <strong dir="ltr">
                    {formatNumber(lang, computeStereoWavByteLength(loopPlanResult.data.frameCount) / (1024 * 1024), {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{' '}
                    {ui.unitMib}
                  </strong>
                  <span>{ui.exportPlanSize}</span>
                </div>
              </div>
            )}

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={isExporting || !freqResult.ok}
                onClick={handleDownloadWav}
              >
                <IconDownload size={18} aria-hidden />
                {isExporting ? ui.exportGenerating : ui.exportButton}
              </button>
            </div>

            <p className="meta" style={{ margin: 0 }}>
              {ui.exportMetaPrefix}
            </p>

            {exportError && (
              <p className="meta" role="alert">
                {ui.exportError}
              </p>
            )}

            {lastExport && (
              <p className="meta" aria-live="polite" style={{ margin: 0 }}>
                {ui.exportReadyNote}{' '}
                <code className="output" dir="ltr">
                  {formatNumber(lang, lastExport.bytes)} {ui.unitBytes} · {formatNumber(lang, lastExport.cycles)} {ui.unitCycles}
                </code>
              </p>
            )}
          </section>

          <section className="panel stack">
            <div>
              <h2 style={{ margin: 0 }}>{ui.tableHeading}</h2>
              <p className="meta" style={{ margin: '0.25rem 0 0' }}>{ui.tableHint}</p>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colBand}</th>
                    <th>{ui.colRange}</th>
                    <th>{ui.colPresetBeat}</th>
                    <th>{ui.colCarrier}</th>
                    <th>{ui.colContext}</th>
                  </tr>
                </thead>
                <tbody>
                  {BRAINWAVE_BANDS.map((band) => {
                    const isSelected = activeBand === band.id;
                    return (
                      <tr
                        key={band.id}
                        onClick={() => applyBandPreset(band)}
                        style={{
                          cursor: 'pointer',
                          fontWeight: isSelected ? 600 : undefined,
                        }}
                      >
                        <td>{ui[BAND_UI_KEY[band.id]]}</td>
                        <td dir="ltr">
                          {formatNumber(lang, band.minHz, { maximumFractionDigits: 1 })}–{formatNumber(lang, band.maxHz, { maximumFractionDigits: 1 })} {ui.unitHz}
                        </td>
                        <td dir="ltr">{fmtHzValue(lang, band.presetBeatHz, ui.unitHz)}</td>
                        <td dir="ltr">{fmtHzValue(lang, band.presetCarrierHz, ui.unitHz)}</td>
                        <td>{ui[BAND_DESC_UI_KEY[band.id]]}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
