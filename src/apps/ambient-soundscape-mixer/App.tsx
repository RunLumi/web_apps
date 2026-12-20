import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconMusic,
  IconPlayerPause,
  IconPlayerPlay,
  IconRestore,
  IconVolume,
  IconVolumeOff,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  CHANNELS,
  CHANNEL_IDS,
  FADE_OUT_WINDOW_SEC,
  MAX_VOLUME,
  MIN_VOLUME,
  SCENES,
  SCENE_IDS,
  SLEEP_TIMER_PRESETS,
  buildSpectrumPreviewBars,
  clampVolume,
  computeEffectiveChannelGain,
  computeMixSummary,
  computeSleepFadeFactor,
  createDefaultMixState,
  createSceneMixState,
  estimateChannelLevel,
  formatCountdown,
  getChannelSpec,
  parseMixCode,
  serializeMixCode,
  warmthToCutoffHz,
  generateChannelBuffer,
  type ChannelId,
  type ChannelSpec,
  type MixParseError,
  type MixState,
  type SceneId,
  type SleepTimerPreset,
} from './mixer';

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

type ChannelNodeBundle = {
  spec: ChannelSpec;
  gainNode: GainNode;
  modGainNode: GainNode;
  filterNode: BiquadFilterNode;
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
};

type AudioEngine = {
  ctx: AudioContext;
  masterGain: GainNode;
  warmthFilter: BiquadFilterNode;
  compressor: DynamicsCompressorNode;
  bundles: Map<ChannelId, ChannelNodeBundle>;
};

const SPECTRUM_BAR_COUNT = 24;
const SPECTRUM_WIDTH = 360;
const SPECTRUM_HEIGHT = 76;
const BUFFER_MAX_SAMPLES = 132300;
const RAMP_TC_SEC = 0.04;

function getParseErrorText(error: MixParseError, ui: Record<string, string>): string {
  if (error === 'empty') return ui.errorEmpty;
  if (error === 'invalid_json') return ui.errorInvalidJson;
  if (error === 'invalid_version') return ui.errorInvalidVersion;
  return ui.errorInvalidFormat;
}

function getChannelNameKey(id: ChannelId): string {
  return `channel_${id}_name`;
}

function getChannelDescKey(id: ChannelId): string {
  return `channel_${id}_desc`;
}

function getSceneNameKey(id: SceneId): string {
  return `scene_${id}`;
}

export default function App({ lang, ui, common }: AppProps) {
  const [mix, setMix] = useState<MixState>(() => createDefaultMixState());
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioFallback, setAudioFallback] = useState<boolean>(false);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [timerFinished, setTimerFinished] = useState<boolean>(false);
  const [elapsedSec, setElapsedSec] = useState<number>(0);

  const [importInput, setImportInput] = useState<string>('');
  const [importError, setImportError] = useState<MixParseError | null>(null);
  const [importSuccess, setImportSuccess] = useState<boolean>(false);

  const engineRef = useRef<AudioEngine | null>(null);
  const mixRef = useRef<MixState>(mix);
  const remainingRef = useRef<number | null>(remainingSec);
  const isPlayingRef = useRef<boolean>(isPlaying);

  useEffect(() => {
    mixRef.current = mix;
  }, [mix]);

  useEffect(() => {
    remainingRef.current = remainingSec;
  }, [remainingSec]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  const destroyAudioEngine = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engineRef.current = null;
    for (const bundle of engine.bundles.values()) {
      for (const src of bundle.sources) {
        try {
          src.stop();
        } catch {
          // Source may already be stopped
        }
        try {
          src.disconnect();
        } catch {
          // Ignore disconnect errors during teardown
        }
      }
      for (const node of bundle.nodes) {
        try {
          node.disconnect();
        } catch {
          // Ignore disconnect errors during teardown
        }
      }
    }
    try {
      engine.warmthFilter.disconnect();
      engine.masterGain.disconnect();
      engine.compressor.disconnect();
    } catch {
      // Ignore disconnect errors during teardown
    }
    engine.ctx.close().catch(() => {});
  }, []);

  const syncAudioParameters = useCallback((state: MixState, remSec: number | null) => {
    const engine = engineRef.current;
    if (!engine) return;
    const now = engine.ctx.currentTime;
    const fadeFactor = computeSleepFadeFactor(remSec, FADE_OUT_WINDOW_SEC);
    const cutoffHz = warmthToCutoffHz(state.warmth);

    engine.warmthFilter.frequency.setTargetAtTime(cutoffHz, now, RAMP_TC_SEC);
    engine.masterGain.gain.setTargetAtTime(fadeFactor, now, 0.06);

    for (const id of CHANNEL_IDS) {
      const bundle = engine.bundles.get(id);
      if (!bundle) continue;
      const gainValue = computeEffectiveChannelGain(
        bundle.spec,
        state.channels[id],
        state.masterVolume,
        1,
      );
      bundle.gainNode.gain.setTargetAtTime(gainValue, now, RAMP_TC_SEC);
    }
  }, []);

  const createAudioEngine = useCallback((): AudioEngine | null => {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as AudioWindow).webkitAudioContext;
    if (!AudioCtx) return null;

    let ctx: AudioContext;
    try {
      ctx = new AudioCtx();
    } catch {
      return null;
    }

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    try {
      const warmthFilter = ctx.createBiquadFilter();
      warmthFilter.type = 'lowpass';
      warmthFilter.Q.value = 0.65;
      warmthFilter.frequency.value = warmthToCutoffHz(mixRef.current.warmth);

      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.0001;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -10;
      compressor.knee.value = 18;
      compressor.ratio.value = 3;
      compressor.attack.value = 0.02;
      compressor.release.value = 0.2;

      warmthFilter.connect(masterGain);
      masterGain.connect(compressor);
      compressor.connect(ctx.destination);

      const bundles = new Map<ChannelId, ChannelNodeBundle>();
      const sampleCount = Math.min(Math.round(ctx.sampleRate * 3), BUFFER_MAX_SAMPLES);

      for (const spec of CHANNELS) {
        const filterNode = ctx.createBiquadFilter();
        filterNode.type = spec.filterType;
        filterNode.frequency.value = spec.filterFreqHz;
        filterNode.Q.value = spec.filterQ;

        const modGainNode = ctx.createGain();
        modGainNode.gain.value = 1;

        const gainNode = ctx.createGain();
        gainNode.gain.value = computeEffectiveChannelGain(
          spec,
          mixRef.current.channels[spec.id],
          mixRef.current.masterVolume,
          1,
        );

        const sources: AudioScheduledSourceNode[] = [];
        const nodes: AudioNode[] = [filterNode, modGainNode, gainNode];

        if (spec.noiseKind === 'drone') {
          const freqs = spec.droneFreqsHz ?? [110, 164.81, 220];
          const droneMix = ctx.createGain();
          droneMix.gain.value = 1 / Math.max(1, freqs.length);
          nodes.push(droneMix);
          freqs.forEach((hz, idx) => {
            const osc = ctx.createOscillator();
            osc.type = idx === 0 ? 'triangle' : 'sine';
            osc.frequency.value = hz;
            osc.detune.value = idx === 1 ? 2.5 : idx === 2 ? -2 : 0;
            osc.connect(droneMix);
            osc.start(ctx.currentTime);
            sources.push(osc);
          });
          droneMix.connect(filterNode);
        } else {
          const pcm = generateChannelBuffer(spec.noiseKind, sampleCount, spec.seed);
          const audioBuffer = ctx.createBuffer(1, pcm.length, ctx.sampleRate);
          audioBuffer.getChannelData(0).set(pcm);
          const bufferSource = ctx.createBufferSource();
          bufferSource.buffer = audioBuffer;
          bufferSource.loop = true;
          bufferSource.connect(filterNode);
          bufferSource.start(ctx.currentTime);
          sources.push(bufferSource);
        }

        if (spec.lfoRateHz > 0 && (spec.lfoDepthHz > 0 || spec.lfoGainDepth > 0)) {
          const lfo = ctx.createOscillator();
          lfo.type = 'sine';
          lfo.frequency.value = spec.lfoRateHz;
          sources.push(lfo);

          if (spec.lfoDepthHz > 0) {
            const lfoFreqGain = ctx.createGain();
            lfoFreqGain.gain.value = spec.lfoDepthHz;
            lfo.connect(lfoFreqGain);
            lfoFreqGain.connect(filterNode.frequency);
            nodes.push(lfoFreqGain);
          }

          if (spec.lfoGainDepth > 0) {
            const lfoAmpGain = ctx.createGain();
            lfoAmpGain.gain.value = spec.lfoGainDepth;
            lfo.connect(lfoAmpGain);
            lfoAmpGain.connect(modGainNode.gain);
            nodes.push(lfoAmpGain);
          }

          lfo.start(ctx.currentTime);
        }

        filterNode.connect(modGainNode);
        modGainNode.connect(gainNode);
        gainNode.connect(warmthFilter);

        bundles.set(spec.id, { spec, gainNode, modGainNode, filterNode, sources, nodes });
      }

      const now = ctx.currentTime;
      const fadeFactor = computeSleepFadeFactor(remainingRef.current, FADE_OUT_WINDOW_SEC);
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.gain.linearRampToValueAtTime(Math.max(0.0001, fadeFactor), now + 0.08);

      return { ctx, masterGain, warmthFilter, compressor, bundles };
    } catch {
      ctx.close().catch(() => {});
      return null;
    }
  }, []);

  const stopPlayback = useCallback(
    (finishedByTimer: boolean = false) => {
      const engine = engineRef.current;
      if (engine) {
        const now = engine.ctx.currentTime;
        try {
          engine.masterGain.gain.cancelScheduledValues(now);
          engine.masterGain.gain.setValueAtTime(Math.max(0.0001, engine.masterGain.gain.value), now);
          engine.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.06);
        } catch {
          // Ignore ramp failure during teardown
        }
        window.setTimeout(() => {
          if (!isPlayingRef.current) {
            destroyAudioEngine();
          }
        }, 120);
      }
      setIsPlaying(false);
      if (finishedByTimer) {
        setTimerFinished(true);
      }
    },
    [destroyAudioEngine],
  );

  const startPlayback = useCallback(() => {
    setTimerFinished(false);
    if (mixRef.current.sleepMinutes > 0 && (remainingRef.current === null || remainingRef.current <= 0)) {
      const nextSec = mixRef.current.sleepMinutes * 60;
      remainingRef.current = nextSec;
      setRemainingSec(nextSec);
    }

    let engine = engineRef.current;
    if (!engine) {
      engine = createAudioEngine();
      engineRef.current = engine;
    } else if (engine.ctx.state === 'suspended') {
      engine.ctx.resume().catch(() => {});
    }

    if (!engine) {
      setAudioFallback(true);
      setIsPlaying(true);
      return;
    }

    setAudioFallback(false);
    syncAudioParameters(mixRef.current, remainingRef.current);
    setIsPlaying(true);
  }, [createAudioEngine, syncAudioParameters]);

  const togglePlayback = () => {
    if (isPlaying) {
      stopPlayback(false);
    } else {
      startPlayback();
    }
  };

  useEffect(() => {
    if (isPlaying) {
      syncAudioParameters(mix, remainingSec);
    }
  }, [isPlaying, mix, remainingSec, syncAudioParameters]);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();
    let accum = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.25, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      accum += dt;
      if (accum >= 0.08) {
        const delta = accum;
        accum = 0;
        setElapsedSec((prev) => prev + delta);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isPlaying]);

  const hasActiveTimer = remainingSec !== null;

  useEffect(() => {
    if (!isPlaying || !hasActiveTimer) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev === null) return null;
        const next = Math.max(0, prev - 0.5);
        remainingRef.current = next;
        if (next <= 0) {
          stopPlayback(true);
          return 0;
        }
        return next;
      });
    }, 500);
    return () => {
      window.clearInterval(id);
    };
  }, [isPlaying, hasActiveTimer, stopPlayback]);

  useEffect(() => {
    return () => {
      destroyAudioEngine();
    };
  }, [destroyAudioEngine]);

  const updateChannelVolume = (id: ChannelId, volume: number) => {
    const clean = clampVolume(volume);
    setImportSuccess(false);
    setMix((prev) => ({
      ...prev,
      channels: {
        ...prev.channels,
        [id]: {
          ...prev.channels[id],
          volume: clean,
          muted: clean > 0 ? false : prev.channels[id].muted,
        },
      },
    }));
  };

  const toggleChannelMute = (id: ChannelId) => {
    setImportSuccess(false);
    setMix((prev) => ({
      ...prev,
      channels: {
        ...prev.channels,
        [id]: {
          ...prev.channels[id],
          muted: !prev.channels[id].muted,
        },
      },
    }));
  };

  const applyScene = (sceneId: SceneId) => {
    setImportSuccess(false);
    setImportError(null);
    setMix((prev) => createSceneMixState(sceneId, prev.masterVolume, prev.sleepMinutes));
    if (sceneId === 'silence' && isPlaying) {
      stopPlayback(false);
    }
  };

  const handleSleepPreset = (minutes: SleepTimerPreset) => {
    setTimerFinished(false);
    setImportSuccess(false);
    setMix((prev) => ({ ...prev, sleepMinutes: minutes }));
    if (minutes === 0) {
      remainingRef.current = null;
      setRemainingSec(null);
    } else {
      const nextSec = minutes * 60;
      remainingRef.current = nextSec;
      setRemainingSec(nextSec);
    }
  };

  const handleApplyMixCode = () => {
    const res = parseMixCode(importInput);
    if (!res.ok) {
      setImportError(res.error);
      setImportSuccess(false);
      return;
    }
    setImportError(null);
    setImportSuccess(true);
    setTimerFinished(false);
    setMix(res.state);
    if (res.state.sleepMinutes === 0) {
      remainingRef.current = null;
      setRemainingSec(null);
    } else {
      const nextSec = res.state.sleepMinutes * 60;
      remainingRef.current = nextSec;
      setRemainingSec(nextSec);
    }
  };

  const summary = useMemo(() => computeMixSummary(mix), [mix]);
  const mixCode = useMemo(() => serializeMixCode(mix), [mix]);
  const cutoffHz = useMemo(() => warmthToCutoffHz(mix.warmth), [mix.warmth]);
  const spectrumBars = useMemo(
    () => buildSpectrumPreviewBars(mix, SPECTRUM_BAR_COUNT),
    [mix],
  );
  const fadeFactor = useMemo(
    () => computeSleepFadeFactor(remainingSec, FADE_OUT_WINDOW_SEC),
    [remainingSec],
  );

  const isFading =
    isPlaying && remainingSec !== null && remainingSec > 0 && remainingSec < FADE_OUT_WINDOW_SEC;

  const activeSceneLabel = summary.activeSceneId
    ? ui[getSceneNameKey(summary.activeSceneId)]
    : ui.sceneCustom;

  const timerStatValue =
    remainingSec !== null && remainingSec > 0
      ? formatCountdown(remainingSec)
      : mix.sleepMinutes > 0
        ? `${formatNumber(lang, mix.sleepMinutes)}${ui.timerMinutesSuffix}`
        : ui.timerOff;

  const statusText = isFading
    ? `${ui.fadingStatus} · ${formatPercent(lang, fadeFactor)}`
    : isPlaying
      ? ui.playingStatus
      : timerFinished
        ? ui.timerCompleteStatus
        : ui.pausedStatus;

  const barGap = 4;
  const barWidth = (SPECTRUM_WIDTH - barGap * (SPECTRUM_BAR_COUNT - 1)) / SPECTRUM_BAR_COUNT;

  return (
    <div className="stack">
      <div className="panel row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div className="stat">
          <strong dir="ltr">
            {formatNumber(lang, summary.activeLayers)}/{formatNumber(lang, CHANNEL_IDS.length)}
          </strong>
          <span>{ui.statActiveLayers}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">{formatPercent(lang, mix.masterVolume / 100)}</strong>
          <span>{ui.statMasterVolume}</span>
        </div>
        <div className="stat">
          <strong>{activeSceneLabel}</strong>
          <span>{ui.statActiveScene}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">{timerStatValue}</strong>
          <span>{ui.statSleepTimer}</span>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <div className="panel stack">
            <h2>{ui.masterHeading}</h2>

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                aria-pressed={isPlaying}
                onClick={togglePlayback}
                style={{ minHeight: '3rem', flex: '1 1 11rem', justifyContent: 'center' }}
              >
                {isPlaying ? (
                  <IconPlayerPause size={20} aria-hidden />
                ) : (
                  <IconPlayerPlay size={20} aria-hidden />
                )}
                {isPlaying ? ui.pauseButton : ui.playButton}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => applyScene('silence')}
              >
                <IconRestore size={18} aria-hidden />
                {ui.resetButton}
              </button>
            </div>

            <p className="meta" aria-live="polite">
              <IconMusic
                size={15}
                aria-hidden
                style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.35rem' }}
              />
              {statusText}
            </p>

            {audioFallback && (
              <p className="meta" role="note">
                {ui.visualFallbackNote}
              </p>
            )}

            <label className="range">
              <span className="row">
                {ui.masterVolumeLabel}
                <strong dir="ltr">{formatPercent(lang, mix.masterVolume / 100)}</strong>
              </span>
              <input
                type="range"
                aria-label={ui.masterVolumeLabel}
                min={MIN_VOLUME}
                max={MAX_VOLUME}
                step={1}
                value={mix.masterVolume}
                onChange={(e) => {
                  setImportSuccess(false);
                  setMix((prev) => ({
                    ...prev,
                    masterVolume: clampVolume(Number(e.target.value)),
                  }));
                }}
              />
            </label>

            <label className="range">
              <span className="row">
                {ui.warmthLabel}
                <strong dir="ltr">
                  {formatNumber(lang, cutoffHz)} {ui.hzUnit}
                </strong>
              </span>
              <input
                type="range"
                aria-label={ui.warmthLabel}
                min={MIN_VOLUME}
                max={MAX_VOLUME}
                step={1}
                value={mix.warmth}
                onChange={(e) => {
                  setImportSuccess(false);
                  setMix((prev) => ({
                    ...prev,
                    warmth: clampVolume(Number(e.target.value)),
                  }));
                }}
              />
            </label>
            <p className="meta">{ui.warmthHint}</p>

            <div className="stack">
              <span className="meta">{ui.sleepTimerLabel}</span>
              <div className="actions">
                {SLEEP_TIMER_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className="btn"
                    aria-pressed={mix.sleepMinutes === preset}
                    onClick={() => handleSleepPreset(preset)}
                  >
                    {preset === 0
                      ? ui.timerPresetOff
                      : `${formatNumber(lang, preset)}${ui.timerMinutesSuffix}`}
                  </button>
                ))}
              </div>
            </div>

            <div className="stack">
              <span className="meta">{ui.spectrumLabel}</span>
              <div
                dir="ltr"
                style={{
                  border: '1px solid var(--border, currentColor)',
                  borderRadius: '0.6rem',
                  padding: '0.5rem',
                  overflow: 'hidden',
                }}
              >
                <svg
                  role="img"
                  aria-label={ui.spectrumAria}
                  viewBox={`0 0 ${SPECTRUM_WIDTH} ${SPECTRUM_HEIGHT}`}
                  style={{ width: '100%', height: 'auto', display: 'block' }}
                >
                  {spectrumBars.map((val, idx) => {
                    const pulse = isPlaying
                      ? 0.88 + 0.12 * Math.sin(elapsedSec * 2.4 + idx * 0.55)
                      : 1;
                    const activeVal = val * pulse * (isPlaying ? fadeFactor : 1);
                    const barHeight = Math.max(4, activeVal * (SPECTRUM_HEIGHT - 8));
                    const x = idx * (barWidth + barGap);
                    const y = SPECTRUM_HEIGHT - barHeight;
                    return (
                      <rect
                        key={idx}
                        x={x}
                        y={y}
                        width={barWidth}
                        height={barHeight}
                        rx={3}
                        fill="var(--accent, currentColor)"
                        fillOpacity={activeVal > 0.02 ? 0.35 + activeVal * 0.65 : 0.16}
                      />
                    );
                  })}
                </svg>
              </div>
            </div>
          </div>

          <div className="panel stack">
            <h2>{ui.scenesHeading}</h2>
            <div className="actions">
              {SCENE_IDS.map((sceneId) => {
                const scene = SCENES.find((item) => item.id === sceneId);
                if (!scene) return null;
                return (
                  <button
                    key={sceneId}
                    type="button"
                    className="btn"
                    aria-pressed={summary.activeSceneId === sceneId}
                    onClick={() => applyScene(sceneId)}
                  >
                    {ui[getSceneNameKey(sceneId)]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="panel stack">
            <h2>{ui.snapshotHeading}</h2>
            <p className="meta">{ui.snapshotNote}</p>
            <code
              className="output"
              dir="ltr"
              style={{ wordBreak: 'break-all', fontSize: '0.82rem' }}
            >
              {mixCode}
            </code>
            <div className="actions">
              <Copy text={mixCode} common={common}>
                {ui.copyMixButton}
              </Copy>
            </div>
            <label>
              {ui.importLabel}
              <textarea
                rows={2}
                dir="ltr"
                value={importInput}
                placeholder={ui.importPlaceholder}
                aria-invalid={importError !== null}
                onChange={(e) => {
                  setImportInput(e.target.value);
                  setImportError(null);
                  setImportSuccess(false);
                }}
              />
            </label>
            <div className="actions">
              <button type="button" className="btn" onClick={handleApplyMixCode}>
                {ui.applyMixButton}
              </button>
            </div>
            {importError && <p role="alert">{getParseErrorText(importError, ui)}</p>}
            {importSuccess && (
              <p className="meta" aria-live="polite">
                {ui.importSuccess}
              </p>
            )}
          </div>
        </div>

        <div className="panel stack">
          <div>
            <h2>{ui.channelsHeading}</h2>
            <p className="meta">{ui.channelsNote}</p>
          </div>

          <div className="stack">
            {CHANNELS.map((spec) => {
              const chState = mix.channels[spec.id];
              const name = ui[getChannelNameKey(spec.id)];
              const desc = ui[getChannelDescKey(spec.id)];
              const level = estimateChannelLevel(
                getChannelSpec(spec.id),
                chState,
                mix.masterVolume,
                mix.warmth,
                elapsedSec,
                isPlaying,
              );
              const levelPct = Math.round(level * (isPlaying ? fadeFactor : 1) * 100);
              const effectivePct = chState.muted ? 0 : chState.volume;

              return (
                <div
                  key={spec.id}
                  className="stack"
                  style={{
                    paddingBottom: '0.85rem',
                    borderBottom: '1px solid var(--border, rgba(128,128,128,0.22))',
                    gap: '0.45rem',
                  }}
                >
                  <div className="row" style={{ alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <div style={{ flex: '1 1 11rem', minWidth: 0 }}>
                      <div className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <strong>{name}</strong>
                        <span className="meta" dir="ltr" style={{ fontSize: '0.78rem' }}>
                          {formatNumber(lang, spec.slopeDbPerOct)} {ui.slopeUnit}
                        </span>
                        {chState.muted && (
                          <span className="meta" style={{ fontSize: '0.78rem' }}>
                            · {ui.mutedBadge}
                          </span>
                        )}
                      </div>
                      <p className="meta" style={{ margin: '0.15rem 0 0' }}>
                        {desc}
                      </p>
                    </div>

                    <div className="actions" style={{ alignItems: 'center', gap: '0.5rem' }}>
                      <strong
                        dir="ltr"
                        style={{ minWidth: '3.1rem', textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}
                      >
                        {formatPercent(lang, effectivePct / 100)}
                      </strong>
                      <button
                        type="button"
                        className="btn"
                        aria-pressed={chState.muted}
                        aria-label={`${chState.muted ? ui.unmuteButton : ui.muteButton}: ${name}`}
                        onClick={() => toggleChannelMute(spec.id)}
                        style={{ minHeight: '2.25rem', padding: '0.25rem 0.65rem' }}
                      >
                        {chState.muted ? (
                          <IconVolumeOff size={16} aria-hidden />
                        ) : (
                          <IconVolume size={16} aria-hidden />
                        )}
                        {chState.muted ? ui.unmuteButton : ui.muteButton}
                      </button>
                    </div>
                  </div>

                  <input
                    type="range"
                    aria-label={`${name} — ${ui.volumeLabel}`}
                    min={MIN_VOLUME}
                    max={MAX_VOLUME}
                    step={1}
                    value={chState.volume}
                    onChange={(e) => updateChannelVolume(spec.id, Number(e.target.value))}
                  />

                  <div
                    role="progressbar"
                    aria-label={`${name} — ${ui.levelLabel}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={levelPct}
                    dir="ltr"
                    style={{
                      height: '0.32rem',
                      borderRadius: '999px',
                      backgroundColor: 'rgba(128,128,128,0.18)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${levelPct}%`,
                        backgroundColor: 'var(--accent, currentColor)',
                        opacity: chState.muted ? 0.25 : 0.85,
                        transition: 'width 100ms linear',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
