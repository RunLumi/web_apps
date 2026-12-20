import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconActivity,
  IconDownload,
  IconPlayerPlay,
  IconPlayerStop,
  IconVolume,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  CHANNEL_MODES,
  DEFAULT_BASS_HZ,
  DEFAULT_SAMPLE_RATE,
  DEFAULT_SWEEP_DURATION_SEC,
  DEFAULT_VOLUME_PCT,
  HIGH_VOLUME_WARNING_PCT,
  MAX_BASS_HZ,
  MAX_VOLUME_PCT,
  MIN_BASS_HZ,
  MIN_VOLUME_PCT,
  PHASE_MODES,
  PING_PONG_INTERVAL_SEC,
  SIGNAL_TYPES,
  SWEEP_DURATIONS_SEC,
  SWEEP_END_HZ,
  SWEEP_START_HZ,
  WAV_GAP_SEC,
  WAV_SEGMENT_SEC,
  buildBassReferenceTable,
  buildSineWavePath,
  buildStereoDiagnosticWav,
  channelModeToActiveChannel,
  channelModeToPan,
  clampBassHz,
  clampVolumePct,
  computeLogSweepFrequency,
  computeLogSweepProgress,
  computeStereoPanGains,
  computeStereoWavByteLength,
  computeWavelength,
  formatDiagnosticWavFilename,
  generatePinkNoiseBuffer,
  getChimeFrequency,
  getPingPongSide,
  type ActiveChannel,
  type BassZone,
  type ChannelMode,
  type PhaseMode,
  type SignalType,
  type SweepDurationSec,
} from './audio-test';

type PlaybackKind = 'idle' | 'stereo' | 'bass' | 'sweep';

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

type AudioEngine = {
  ctx: AudioContext;
  masterGain: GainNode;
  leftGain: GainNode;
  rightGain: GainNode;
  merger: ChannelMergerNode;
  source: OscillatorNode | AudioBufferSourceNode;
  secondaryOsc: OscillatorNode | null;
  secondaryGain: GainNode | null;
  sourceBus: GainNode;
};

const START_FADE_SEC = 0.035;
const STOP_FADE_SEC = 0.045;
const RAMP_TC_SEC = 0.025;
const STEREO_SVG_W = 460;
const STEREO_SVG_H = 156;
const WAVE_SVG_W = 460;
const WAVE_SVG_H = 112;

const BAND_UI_KEY: Record<BassZone, string> = {
  sub: 'bandSub',
  midbass: 'bandMidbass',
  upperbass: 'bandUpperbass',
};

const CHANNEL_BTN_KEY: Record<ChannelMode, string> = {
  left: 'btnLeftOnly',
  right: 'btnRightOnly',
  center: 'btnCenter',
  pingpong: 'btnPingPong',
};

export default function App({ lang, ui, common }: AppProps) {
  const [playbackKind, setPlaybackKind] = useState<PlaybackKind>('idle');
  const [channelMode, setChannelMode] = useState<ChannelMode>('center');
  const [signalType, setSignalType] = useState<SignalType>('chime');
  const [phaseMode, setPhaseMode] = useState<PhaseMode>('in_phase');
  const [volumePct, setVolumePct] = useState<number>(DEFAULT_VOLUME_PCT);
  const [bassHz, setBassHz] = useState<number>(DEFAULT_BASS_HZ);
  const [sweepDurationSec, setSweepDurationSec] = useState<SweepDurationSec>(
    DEFAULT_SWEEP_DURATION_SEC,
  );
  const [pingPongSide, setPingPongSide] = useState<'left' | 'right'>('left');
  const [sweepElapsedSec, setSweepElapsedSec] = useState<number>(0);
  const [sweepCurrentHz, setSweepCurrentHz] = useState<number>(SWEEP_START_HZ);
  const [audioFallback, setAudioFallback] = useState<boolean>(false);
  const [wavError, setWavError] = useState<boolean>(false);

  const engineRef = useRef<AudioEngine | null>(null);
  const stopTimerRef = useRef<number | null>(null);
  const pingPongStartRef = useRef<number>(0);
  const sweepStartRef = useRef<number>(0);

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
    try {
      engine.source.stop();
    } catch {
      // Source may already be stopped
    }
    if (engine.secondaryOsc) {
      try {
        engine.secondaryOsc.stop();
      } catch {
        // Secondary oscillator may already be stopped
      }
    }
    try {
      engine.source.disconnect();
      engine.secondaryOsc?.disconnect();
      engine.secondaryGain?.disconnect();
      engine.sourceBus.disconnect();
      engine.leftGain.disconnect();
      engine.rightGain.disconnect();
      engine.merger.disconnect();
      engine.masterGain.disconnect();
    } catch {
      // Ignore teardown disconnect errors
    }
    engine.ctx.close().catch(() => {});
  }, [clearStopTimer]);

  const stopAudio = useCallback(() => {
    clearStopTimer();
    const engine = engineRef.current;
    if (engine) {
      engineRef.current = null;
      const now = engine.ctx.currentTime;
      try {
        engine.masterGain.gain.cancelScheduledValues(now);
        engine.masterGain.gain.setValueAtTime(Math.max(0.0001, engine.masterGain.gain.value), now);
        engine.masterGain.gain.linearRampToValueAtTime(0.0001, now + STOP_FADE_SEC);
        engine.source.stop(now + STOP_FADE_SEC + 0.015);
        engine.secondaryOsc?.stop(now + STOP_FADE_SEC + 0.015);
      } catch {
        try {
          engine.source.stop();
          engine.secondaryOsc?.stop();
        } catch {
          // Ignore already stopped source
        }
      }
      stopTimerRef.current = window.setTimeout(() => {
        stopTimerRef.current = null;
        try {
          engine.source.disconnect();
          engine.secondaryOsc?.disconnect();
          engine.secondaryGain?.disconnect();
          engine.sourceBus.disconnect();
          engine.leftGain.disconnect();
          engine.rightGain.disconnect();
          engine.merger.disconnect();
          engine.masterGain.disconnect();
        } catch {
          // Ignore teardown disconnect errors
        }
        engine.ctx.close().catch(() => {});
      }, Math.round((STOP_FADE_SEC + 0.08) * 1000));
    }

    setPlaybackKind('idle');
    setSweepElapsedSec(0);
    setSweepCurrentHz(SWEEP_START_HZ);
  }, [clearStopTimer]);

  const buildAudioGraph = useCallback(
    (
      kind: Exclude<PlaybackKind, 'idle'>,
      targetChannel: ActiveChannel,
      targetPan: number,
      targetSignal: SignalType,
      targetPhase: PhaseMode,
      targetVolumePct: number,
      targetBassHz: number,
      targetSweepSec: SweepDurationSec,
    ): boolean => {
      destroyEngineNow();
      if (typeof window === 'undefined') {
        setAudioFallback(true);
        return false;
      }
      const AudioCtx = window.AudioContext || (window as AudioWindow).webkitAudioContext;
      if (!AudioCtx) {
        setAudioFallback(true);
        return false;
      }

      let ctx: AudioContext;
      try {
        ctx = new AudioCtx();
      } catch {
        setAudioFallback(true);
        return false;
      }

      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      try {
        const now = ctx.currentTime;
        const sourceBus = ctx.createGain();
        sourceBus.gain.setValueAtTime(1, now);

        const leftGain = ctx.createGain();
        const rightGain = ctx.createGain();
        const gains = computeStereoPanGains(targetPan, targetPhase);
        leftGain.gain.setValueAtTime(gains.left, now);
        rightGain.gain.setValueAtTime(gains.right, now);

        const merger = ctx.createChannelMerger(2);
        const masterGain = ctx.createGain();
        const targetAmp = Math.max(0, Math.min(1, targetVolumePct / 100));
        masterGain.gain.setValueAtTime(0.0001, now);
        masterGain.gain.linearRampToValueAtTime(Math.max(0.0001, targetAmp), now + START_FADE_SEC);

        sourceBus.connect(leftGain);
        sourceBus.connect(rightGain);
        leftGain.connect(merger, 0, 0);
        rightGain.connect(merger, 0, 1);
        merger.connect(masterGain);
        masterGain.connect(ctx.destination);

        let source: OscillatorNode | AudioBufferSourceNode;
        let secondaryOsc: OscillatorNode | null = null;
        let secondaryGain: GainNode | null = null;

        if (kind === 'stereo' && targetSignal === 'pink') {
          const sampleCount = Math.min(Math.round(ctx.sampleRate * 2.5), 110250);
          const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
          const pcm = generatePinkNoiseBuffer(sampleCount, 1340);
          buffer.getChannelData(0).set(pcm);
          const bufSrc = ctx.createBufferSource();
          bufSrc.buffer = buffer;
          bufSrc.loop = true;
          bufSrc.connect(sourceBus);
          bufSrc.start(now);
          source = bufSrc;
        } else if (kind === 'stereo') {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          const chimeHz = getChimeFrequency(targetChannel);
          osc.frequency.setValueAtTime(chimeHz, now);
          osc.connect(sourceBus);

          // Subtle soft octave shimmer makes left/right stereo image easier to judge on small speakers
          const shimmer = ctx.createOscillator();
          const shimmerGain = ctx.createGain();
          shimmer.type = 'triangle';
          shimmer.frequency.setValueAtTime(chimeHz * 2, now);
          shimmerGain.gain.setValueAtTime(0.14, now);
          shimmer.connect(shimmerGain);
          shimmerGain.connect(sourceBus);

          osc.start(now);
          shimmer.start(now);
          source = osc;
          secondaryOsc = shimmer;
          secondaryGain = shimmerGain;
        } else if (kind === 'bass') {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(targetBassHz, now);
          osc.connect(sourceBus);
          osc.start(now);
          source = osc;
        } else {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(SWEEP_START_HZ, now);
          osc.frequency.exponentialRampToValueAtTime(SWEEP_END_HZ, now + targetSweepSec);
          osc.connect(sourceBus);
          osc.start(now);
          source = osc;
        }

        engineRef.current = {
          ctx,
          masterGain,
          leftGain,
          rightGain,
          merger,
          source,
          secondaryOsc,
          secondaryGain,
          sourceBus,
        };
        setAudioFallback(false);
        return true;
      } catch {
        ctx.close().catch(() => {});
        setAudioFallback(true);
        return false;
      }
    },
    [destroyEngineNow],
  );

  const startStereoTest = useCallback(
    (mode: ChannelMode) => {
      if (playbackKind === 'stereo' && channelMode === mode) {
        stopAudio();
        return;
      }
      setChannelMode(mode);
      const initialSide: 'left' | 'right' = 'left';
      setPingPongSide(initialSide);
      pingPongStartRef.current = performance.now();
      const activeCh = channelModeToActiveChannel(mode, initialSide);
      const pan = channelModeToPan(mode, initialSide);
      buildAudioGraph('stereo', activeCh, pan, signalType, phaseMode, volumePct, bassHz, sweepDurationSec);
      setPlaybackKind('stereo');
      setSweepElapsedSec(0);
    },
    [bassHz, buildAudioGraph, channelMode, phaseMode, playbackKind, signalType, stopAudio, sweepDurationSec, volumePct],
  );

  const startBassTone = useCallback(
    (nextHz?: number) => {
      const targetHz = clampBassHz(nextHz ?? bassHz);
      if (nextHz !== undefined) {
        setBassHz(targetHz);
      }
      if (playbackKind === 'bass' && nextHz === undefined) {
        stopAudio();
        return;
      }
      buildAudioGraph('bass', 'center', 0, 'chime', phaseMode, volumePct, targetHz, sweepDurationSec);
      setPlaybackKind('bass');
      setSweepElapsedSec(0);
    },
    [bassHz, buildAudioGraph, phaseMode, playbackKind, stopAudio, sweepDurationSec, volumePct],
  );

  const toggleSweep = useCallback(() => {
    if (playbackKind === 'sweep') {
      stopAudio();
      return;
    }
    sweepStartRef.current = performance.now();
    setSweepElapsedSec(0);
    setSweepCurrentHz(SWEEP_START_HZ);
    buildAudioGraph('sweep', 'center', 0, 'chime', phaseMode, volumePct, bassHz, sweepDurationSec);
    setPlaybackKind('sweep');
  }, [bassHz, buildAudioGraph, phaseMode, playbackKind, stopAudio, sweepDurationSec, volumePct]);

  // Live update master volume without restarting playback
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const now = engine.ctx.currentTime;
    const amp = Math.max(0.0001, Math.min(1, volumePct / 100));
    engine.masterGain.gain.cancelScheduledValues(now);
    engine.masterGain.gain.setTargetAtTime(amp, now, RAMP_TC_SEC);
  }, [volumePct]);

  // Live update stereo pan + phase polarity without clicks
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || playbackKind === 'idle') return;
    const pan = playbackKind === 'stereo' ? channelModeToPan(channelMode, pingPongSide) : 0;
    const gains = computeStereoPanGains(pan, phaseMode);
    const now = engine.ctx.currentTime;
    engine.leftGain.gain.cancelScheduledValues(now);
    engine.rightGain.gain.cancelScheduledValues(now);
    engine.leftGain.gain.setTargetAtTime(gains.left, now, RAMP_TC_SEC);
    engine.rightGain.gain.setTargetAtTime(gains.right, now, RAMP_TC_SEC);

    if (playbackKind === 'stereo' && signalType === 'chime' && engine.source instanceof OscillatorNode) {
      const ch = channelModeToActiveChannel(channelMode, pingPongSide);
      const nextHz = getChimeFrequency(ch);
      engine.source.frequency.setTargetAtTime(nextHz, now, 0.02);
      engine.secondaryOsc?.frequency.setTargetAtTime(nextHz * 2, now, 0.02);
    }
  }, [channelMode, phaseMode, pingPongSide, playbackKind, signalType]);

  // Live update bass frequency while bass tone is playing
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || playbackKind !== 'bass') return;
    if (engine.source instanceof OscillatorNode) {
      engine.source.frequency.setTargetAtTime(bassHz, engine.ctx.currentTime, 0.015);
    }
  }, [bassHz, playbackKind]);

  // Switch stereo source immediately if user toggles Chime / Pink Noise while stereo test runs
  const prevSignalRef = useRef<SignalType>(signalType);
  useEffect(() => {
    if (prevSignalRef.current === signalType) return;
    prevSignalRef.current = signalType;
    if (playbackKind !== 'stereo') return;
    const ch = channelModeToActiveChannel(channelMode, pingPongSide);
    const pan = channelModeToPan(channelMode, pingPongSide);
    buildAudioGraph('stereo', ch, pan, signalType, phaseMode, volumePct, bassHz, sweepDurationSec);
  }, [bassHz, buildAudioGraph, channelMode, phaseMode, pingPongSide, playbackKind, signalType, sweepDurationSec, volumePct]);

  // Ping-pong timer loop (works both with Web Audio and in headless fallback)
  useEffect(() => {
    if (playbackKind !== 'stereo' || channelMode !== 'pingpong') return;
    const intervalId = window.setInterval(() => {
      const elapsedSec = (performance.now() - pingPongStartRef.current) / 1000;
      const side = getPingPongSide(elapsedSec, PING_PONG_INTERVAL_SEC);
      setPingPongSide(side);
    }, 100);
    return () => {
      window.clearInterval(intervalId);
    };
  }, [channelMode, playbackKind]);

  // Smooth log-sweep animation loop (works both with Web Audio and in headless fallback)
  useEffect(() => {
    if (playbackKind !== 'sweep') return;
    let rafId = 0;

    const step = () => {
      const elapsedSec = (performance.now() - sweepStartRef.current) / 1000;
      if (elapsedSec >= sweepDurationSec) {
        setSweepElapsedSec(sweepDurationSec);
        setSweepCurrentHz(SWEEP_END_HZ);
        stopAudio();
        return;
      }
      setSweepElapsedSec(elapsedSec);
      const res = computeLogSweepFrequency(elapsedSec, sweepDurationSec, SWEEP_START_HZ, SWEEP_END_HZ);
      if (res.ok) {
        setSweepCurrentHz(res.hz);
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [playbackKind, stopAudio, sweepDurationSec]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      destroyEngineNow();
    };
  }, [destroyEngineNow]);

  const activeStereoChannel: ActiveChannel = channelModeToActiveChannel(channelMode, pingPongSide);
  const effectivePan = playbackKind === 'stereo' ? channelModeToPan(channelMode, pingPongSide) : playbackKind === 'idle' ? channelModeToPan(channelMode, pingPongSide) : 0;
  const stereoGains = useMemo(
    () => computeStereoPanGains(effectivePan, phaseMode),
    [effectivePan, phaseMode],
  );

  const displayHz = useMemo(() => {
    if (playbackKind === 'sweep') return sweepCurrentHz;
    if (playbackKind === 'bass') return bassHz;
    if (playbackKind === 'stereo' && signalType === 'chime') {
      return getChimeFrequency(activeStereoChannel);
    }
    return bassHz;
  }, [activeStereoChannel, bassHz, playbackKind, signalType, sweepCurrentHz]);

  const acoustics = useMemo(() => computeWavelength(displayHz), [displayHz]);
  const bassReferenceRows = useMemo(() => buildBassReferenceTable(), []);
  const sweepProgress = computeLogSweepProgress(sweepElapsedSec, sweepDurationSec);

  const expectedWavBytes = useMemo(
    () => computeStereoWavByteLength(DEFAULT_SAMPLE_RATE, WAV_SEGMENT_SEC, WAV_GAP_SEC),
    [],
  );

  const handleDownloadWav = () => {
    const res = buildStereoDiagnosticWav({
      sampleRate: DEFAULT_SAMPLE_RATE,
      volumePct,
      phase: phaseMode,
      signal: signalType,
      segmentSec: WAV_SEGMENT_SEC,
      gapSec: WAV_GAP_SEC,
    });
    if (!res.ok) {
      setWavError(true);
      return;
    }
    setWavError(false);
    const copy = new Uint8Array(res.bytes.byteLength);
    copy.set(res.bytes);
    const blob = new Blob([copy], { type: 'audio/wav' });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = formatDiagnosticWavFilename(signalType, phaseMode);
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
  };

  const fmtHz = useCallback(
    (value: number) =>
      formatNumber(lang, value, {
        minimumFractionDigits: 0,
        maximumFractionDigits: value < 100 ? 1 : 0,
      }),
    [lang],
  );

  const fmtMeters = useCallback(
    (value: number) =>
      formatNumber(lang, value, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    [lang],
  );

  const fmtGainPct = useCallback(
    (value: number) =>
      formatNumber(lang, Math.abs(value), {
        style: 'percent',
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    [lang],
  );

  const activeChannelStatLabel = useMemo(() => {
    if (playbackKind === 'idle') return ui.channelStopped;
    if (playbackKind === 'bass') return ui.channelBass;
    if (playbackKind === 'sweep') return ui.channelSweep;
    if (channelMode === 'pingpong') return pingPongSide === 'left' ? ui.channelLeft : ui.channelRight;
    if (channelMode === 'left') return ui.channelLeft;
    if (channelMode === 'right') return ui.channelRight;
    return ui.channelCenter;
  }, [channelMode, pingPongSide, playbackKind, ui]);

  const statusMessage = useMemo(() => {
    if (playbackKind === 'idle') return ui.statusIdle;
    if (playbackKind === 'bass') return `${ui.statusBassActive} · ${fmtHz(bassHz)} ${ui.hzUnit}`;
    if (playbackKind === 'sweep') {
      return `${ui.statusSweepActive} · ${fmtHz(sweepCurrentHz)} ${ui.hzUnit}`;
    }
    return `${ui.statusStereoActive} · ${activeChannelStatLabel}`;
  }, [activeChannelStatLabel, bassHz, fmtHz, playbackKind, sweepCurrentHz, ui]);

  const leftActive =
    playbackKind === 'bass' ||
    playbackKind === 'sweep' ||
    (playbackKind === 'stereo' && (activeStereoChannel === 'left' || activeStereoChannel === 'center'));
  const rightActive =
    playbackKind === 'bass' ||
    playbackKind === 'sweep' ||
    (playbackKind === 'stereo' && (activeStereoChannel === 'right' || activeStereoChannel === 'center'));

  const previewLeftAmp = playbackKind === 'idle' ? Math.max(0.25, Math.abs(stereoGains.left)) : Math.abs(stereoGains.left);
  const previewRightAmp = playbackKind === 'idle' ? Math.max(0.25, Math.abs(stereoGains.right)) : Math.abs(stereoGains.right);

  const leftWavePath = useMemo(
    () => buildSineWavePath(WAVE_SVG_W, WAVE_SVG_H, previewLeftAmp * 0.9, 2, 0, false, 120),
    [previewLeftAmp],
  );
  const rightWavePath = useMemo(
    () =>
      buildSineWavePath(
        WAVE_SVG_W,
        WAVE_SVG_H,
        previewRightAmp * 0.9,
        2,
        0,
        phaseMode === 'out_of_phase',
        120,
      ),
    [phaseMode, previewRightAmp],
  );

  const diagnosticSummary = useMemo(() => {
    const wl = acoustics.ok ? `${fmtMeters(acoustics.data.wavelengthMeters)} ${ui.mUnit}` : '-';
    const halfWl = acoustics.ok ? `${fmtMeters(acoustics.data.halfWaveMeters)} ${ui.mUnit}` : '-';
    const phaseText = phaseMode === 'out_of_phase' ? ui.phaseOut : ui.phaseIn;
    return `${ui.summaryPrefix}: ${fmtHz(displayHz)} ${ui.hzUnit} | λ=${wl} | λ/2=${halfWl} | ${phaseText} | ${formatPercent(lang, volumePct / 100)}`;
  }, [acoustics, displayHz, fmtHz, fmtMeters, lang, phaseMode, ui, volumePct]);

  return (
    <div className="stack">
      <p className="meta" role="note">
        <strong>{ui.safetyTitle}</strong> {ui.safetyBody}
      </p>

      <div className="panel row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div className="stat">
          <strong>{activeChannelStatLabel}</strong>
          <span>{ui.statActiveChannel}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">
            {fmtHz(displayHz)} {ui.hzUnit}
          </strong>
          <span>{ui.statFrequency}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">
            {acoustics.ok ? `${fmtMeters(acoustics.data.wavelengthMeters)} ${ui.mUnit}` : '-'}
          </strong>
          <span>{ui.statWavelength}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">{formatPercent(lang, volumePct / 100)}</strong>
          <span>{ui.statVolume}</span>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <div className="panel stack">
            <div>
              <h2>{ui.stereoHeading}</h2>
              <p className="meta">{ui.stereoHint}</p>
            </div>

            <div className="pair">
              {CHANNEL_MODES.map((mode) => {
                const isActive = playbackKind === 'stereo' && channelMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    className={isActive ? 'btn primary' : 'btn'}
                    aria-pressed={isActive}
                    onClick={() => startStereoTest(mode)}
                    style={{ justifyContent: 'center', minHeight: '2.9rem' }}
                  >
                    {isActive ? (
                      <IconPlayerStop size={18} aria-hidden />
                    ) : (
                      <IconPlayerPlay size={18} aria-hidden />
                    )}
                    {ui[CHANNEL_BTN_KEY[mode]]}
                  </button>
                );
              })}
            </div>

            <div className="pair">
              <div className="stack">
                <span className="meta">{ui.signalLabel}</span>
                <div className="actions">
                  {SIGNAL_TYPES.map((sig) => (
                    <button
                      key={sig}
                      type="button"
                      className="btn"
                      aria-pressed={signalType === sig}
                      onClick={() => setSignalType(sig)}
                    >
                      {sig === 'chime' ? ui.signalChime : ui.signalPink}
                    </button>
                  ))}
                </div>
              </div>

              <div className="stack">
                <span className="meta">{ui.phaseLabel}</span>
                <div className="actions">
                  {PHASE_MODES.map((ph) => (
                    <button
                      key={ph}
                      type="button"
                      className={phaseMode === ph && ph === 'out_of_phase' ? 'btn primary' : 'btn'}
                      aria-pressed={phaseMode === ph}
                      onClick={() => setPhaseMode(ph)}
                    >
                      {ph === 'in_phase' ? ui.phaseIn : ui.phaseOut}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <p className="meta">
              {phaseMode === 'in_phase' ? ui.phaseNoteIn : ui.phaseNoteOut}
            </p>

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

            <div className="actions" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <p className="meta" aria-live="polite" style={{ margin: 0 }}>
                <IconVolume
                  size={16}
                  aria-hidden
                  style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.35rem' }}
                />
                {statusMessage}
              </p>
              {playbackKind !== 'idle' && (
                <button type="button" className="btn" onClick={stopAudio}>
                  <IconPlayerStop size={18} aria-hidden />
                  {ui.stopButton}
                </button>
              )}
            </div>

            {audioFallback && (
              <p className="meta" role="note">
                {ui.audioFallbackNote}
              </p>
            )}
          </div>

          <div className="panel stack">
            <div>
              <h2>{ui.bassHeading}</h2>
              <p className="meta">{ui.bassHint}</p>
            </div>

            <div className="stack">
              <span className="meta">{ui.bassPresetsLabel}</span>
              <div className="actions">
                {bassReferenceRows.map((row) => {
                  const selected = Math.abs(bassHz - row.hz) < 0.05;
                  return (
                    <button
                      key={row.hz}
                      type="button"
                      className={playbackKind === 'bass' && selected ? 'btn primary' : 'btn'}
                      aria-pressed={selected}
                      onClick={() => startBassTone(row.hz)}
                    >
                      <span dir="ltr">
                        {formatNumber(lang, row.hz)} {ui.hzUnit}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="range">
              <span className="row">
                {ui.bassSliderLabel}
                <strong dir="ltr">
                  {fmtHz(bassHz)} {ui.hzUnit}
                </strong>
              </span>
              <input
                type="range"
                aria-label={ui.bassSliderLabel}
                min={MIN_BASS_HZ}
                max={MAX_BASS_HZ}
                step={1}
                value={bassHz}
                onChange={(e) => setBassHz(clampBassHz(Number(e.target.value)))}
              />
            </label>

            <div className="actions">
              <button
                type="button"
                className={playbackKind === 'bass' ? 'btn primary' : 'btn'}
                aria-pressed={playbackKind === 'bass'}
                onClick={() => startBassTone()}
              >
                {playbackKind === 'bass' ? (
                  <IconPlayerStop size={18} aria-hidden />
                ) : (
                  <IconPlayerPlay size={18} aria-hidden />
                )}
                {playbackKind === 'bass' ? ui.stopBassButton : ui.playBassButton}
              </button>
            </div>

            <hr style={{ border: 0, borderTop: '1px solid var(--border, currentColor)', opacity: 0.2 }} />

            <div className="stack">
              <span className="meta">{ui.sweepLabel}</span>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <span className="meta">{ui.sweepDurationLabel}</span>
                <div className="actions">
                  {SWEEP_DURATIONS_SEC.map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      className="btn"
                      aria-pressed={sweepDurationSec === dur}
                      onClick={() => setSweepDurationSec(dur)}
                    >
                      <span dir="ltr">
                        {formatNumber(lang, dur)} {ui.secUnit}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="actions">
                <button
                  type="button"
                  className={playbackKind === 'sweep' ? 'btn primary' : 'btn'}
                  aria-pressed={playbackKind === 'sweep'}
                  onClick={toggleSweep}
                >
                  {playbackKind === 'sweep' ? (
                    <IconPlayerStop size={18} aria-hidden />
                  ) : (
                    <IconActivity size={18} aria-hidden />
                  )}
                  {playbackKind === 'sweep' ? ui.stopSweepButton : ui.startSweepButton}
                </button>
              </div>

              <progress
                aria-label={ui.sweepProgressLabel}
                max={100}
                value={Math.round(sweepProgress * 100)}
                style={{ width: '100%', height: '0.75rem' }}
              />

              <p className="meta" aria-live="polite">
                {ui.sweepReadoutLabel}:{' '}
                <code className="output" dir="ltr">
                  {fmtHz(playbackKind === 'sweep' ? sweepCurrentHz : SWEEP_START_HZ)} {ui.hzUnit}
                </code>{' '}
                {acoustics.ok && (
                  <>
                    ·{' '}
                    <span dir="ltr">
                      λ = {fmtMeters(acoustics.data.wavelengthMeters)} {ui.mUnit} (
                      {fmtMeters(acoustics.data.wavelengthFeet)} {ui.ftUnit})
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.visualHeading}</h2>
            {phaseMode === 'out_of_phase' && (
              <span className="meta">
                <strong>{ui.invertedTag}</strong>
              </span>
            )}
          </div>

          <div
            dir="ltr"
            style={{
              border: '1px solid var(--border, currentColor)',
              borderRadius: '0.6rem',
              padding: '0.65rem',
              overflow: 'hidden',
            }}
          >
            <svg
              role="img"
              aria-label={ui.stereoFieldAria}
              viewBox={`0 0 ${STEREO_SVG_W} ${STEREO_SVG_H}`}
              style={{ width: '100%', height: 'auto', display: 'block' }}
            >
              {/* Acoustic stereo triangle guide */}
              <line
                x1={84}
                y1={56}
                x2={STEREO_SVG_W / 2}
                y2={122}
                stroke="currentColor"
                strokeOpacity={0.22}
                strokeDasharray="4 4"
              />
              <line
                x1={STEREO_SVG_W - 84}
                y1={56}
                x2={STEREO_SVG_W / 2}
                y2={122}
                stroke="currentColor"
                strokeOpacity={0.22}
                strokeDasharray="4 4"
              />
              <line
                x1={84}
                y1={56}
                x2={STEREO_SVG_W - 84}
                y2={56}
                stroke="currentColor"
                strokeOpacity={0.14}
              />

              {/* Left speaker energy waves */}
              <circle
                cx={84}
                cy={56}
                r={leftActive ? 54 : 38}
                fill="var(--accent, currentColor)"
                fillOpacity={leftActive ? 0.16 : 0.03}
                stroke="var(--accent, currentColor)"
                strokeOpacity={leftActive ? 0.65 : 0.18}
                strokeWidth={leftActive ? 2.5 : 1}
              />
              <circle
                cx={84}
                cy={56}
                r={leftActive ? 40 : 28}
                fill="none"
                stroke="var(--accent, currentColor)"
                strokeOpacity={leftActive ? 0.85 : 0.15}
                strokeWidth={leftActive ? 2.5 : 1}
              />

              {/* Right speaker energy waves */}
              <circle
                cx={STEREO_SVG_W - 84}
                cy={56}
                r={rightActive ? 54 : 38}
                fill="var(--accent, currentColor)"
                fillOpacity={rightActive ? 0.16 : 0.03}
                stroke="var(--accent, currentColor)"
                strokeOpacity={rightActive ? 0.65 : 0.18}
                strokeWidth={rightActive ? 2.5 : 1}
                strokeDasharray={phaseMode === 'out_of_phase' ? '6 4' : undefined}
              />
              <circle
                cx={STEREO_SVG_W - 84}
                cy={56}
                r={rightActive ? 40 : 28}
                fill="none"
                stroke="var(--accent, currentColor)"
                strokeOpacity={rightActive ? 0.85 : 0.15}
                strokeWidth={rightActive ? 2.5 : 1}
                strokeDasharray={phaseMode === 'out_of_phase' ? '5 3' : undefined}
              />

              {/* Left Speaker cone */}
              <circle
                cx={84}
                cy={56}
                r={22}
                fill={leftActive ? 'var(--accent, currentColor)' : 'none'}
                stroke={leftActive ? 'var(--accent, currentColor)' : 'currentColor'}
                strokeWidth={2.5}
                strokeOpacity={leftActive ? 1 : 0.55}
              />
              <text
                x={84}
                y={62}
                textAnchor="middle"
                fontSize={16}
                fontWeight={700}
                fill={leftActive ? '#ffffff' : 'currentColor'}
              >
                {ui.speakerLeftLabel}
              </text>

              {/* Right Speaker cone */}
              <circle
                cx={STEREO_SVG_W - 84}
                cy={56}
                r={22}
                fill={rightActive ? 'var(--accent, currentColor)' : 'none'}
                stroke={rightActive ? 'var(--accent, currentColor)' : 'currentColor'}
                strokeWidth={2.5}
                strokeOpacity={rightActive ? 1 : 0.55}
              />
              <text
                x={STEREO_SVG_W - 84}
                y={62}
                textAnchor="middle"
                fontSize={16}
                fontWeight={700}
                fill={rightActive ? '#ffffff' : 'currentColor'}
              >
                {ui.speakerRightLabel}
              </text>

              {/* Center phantom focus dot */}
              {leftActive && rightActive && (
                <circle
                  cx={STEREO_SVG_W / 2}
                  cy={56}
                  r={phaseMode === 'in_phase' ? 11 : 7}
                  fill={phaseMode === 'in_phase' ? 'var(--accent, currentColor)' : 'none'}
                  stroke="var(--accent, currentColor)"
                  strokeWidth={2}
                  strokeDasharray={phaseMode === 'out_of_phase' ? '3 2' : undefined}
                  opacity={phaseMode === 'in_phase' ? 0.9 : 0.65}
                />
              )}

              {/* Listener node */}
              <circle
                cx={STEREO_SVG_W / 2}
                cy={122}
                r={10}
                fill="currentColor"
                fillOpacity={0.22}
                stroke="currentColor"
                strokeWidth={2}
              />
              <text
                x={STEREO_SVG_W / 2}
                y={148}
                textAnchor="middle"
                fontSize={12}
                fill="currentColor"
                opacity={0.78}
              >
                {ui.listenerLabel}
              </text>
            </svg>
          </div>

          <div className="pair">
            <div className="row">
              <span className="meta">{ui.gainLeftLabel}</span>
              <code className="output" dir="ltr">
                {fmtGainPct(stereoGains.left)}
              </code>
            </div>
            <div className="row">
              <span className="meta">{ui.gainRightLabel}</span>
              <code className="output" dir="ltr">
                {stereoGains.right < 0 ? '-' : ''}
                {fmtGainPct(stereoGains.right)}
              </code>
            </div>
          </div>

          <div className="stack">
            <span className="meta">{ui.phaseChartLabel}</span>
            <div
              dir="ltr"
              style={{
                border: '1px solid var(--border, currentColor)',
                borderRadius: '0.6rem',
                padding: '0.45rem',
                overflow: 'hidden',
              }}
            >
              <svg
                role="img"
                aria-label={ui.phaseChartAria}
                viewBox={`0 0 ${WAVE_SVG_W} ${WAVE_SVG_H}`}
                style={{ width: '100%', height: 'auto', display: 'block' }}
              >
                <line
                  x1={0}
                  y1={WAVE_SVG_H / 2}
                  x2={WAVE_SVG_W}
                  y2={WAVE_SVG_H / 2}
                  stroke="currentColor"
                  strokeOpacity={0.25}
                  strokeDasharray="4 4"
                />
                <path
                  d={leftWavePath}
                  fill="none"
                  stroke="var(--accent, currentColor)"
                  strokeWidth={2.75}
                  strokeLinecap="round"
                  strokeOpacity={0.95}
                />
                <path
                  d={rightWavePath}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.25}
                  strokeDasharray={phaseMode === 'out_of_phase' ? '7 4' : '3 3'}
                  strokeLinecap="round"
                  strokeOpacity={phaseMode === 'out_of_phase' ? 0.85 : 0.6}
                />
              </svg>
            </div>
          </div>

          <div className="stack">
            <div>
              <h3>{ui.tableHeading}</h3>
              <p className="meta">{ui.tableHint}</p>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{ui.colFreq}</th>
                    <th scope="col">{ui.colWavelength}</th>
                    <th scope="col">{ui.colHalfWave}</th>
                    <th scope="col">{ui.colBand}</th>
                  </tr>
                </thead>
                <tbody>
                  {bassReferenceRows.map((row) => {
                    const isSelected = Math.abs(bassHz - row.hz) < 0.05;
                    return (
                      <tr
                        key={row.hz}
                        onClick={() => setBassHz(row.hz)}
                        style={{
                          cursor: 'pointer',
                          fontWeight: isSelected ? 700 : 400,
                        }}
                      >
                        <td dir="ltr">
                          <code className="output" dir="ltr">
                            {formatNumber(lang, row.hz)} {ui.hzUnit}
                          </code>
                        </td>
                        <td dir="ltr">
                          {fmtMeters(row.wavelengthMeters)} {ui.mUnit} (
                          {fmtMeters(row.wavelengthFeet)} {ui.ftUnit})
                        </td>
                        <td dir="ltr">
                          {fmtMeters(row.halfWaveMeters)} {ui.mUnit}
                        </td>
                        <td>{ui[BAND_UI_KEY[row.zone]]}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="stack">
            <h3>{ui.wavHeading}</h3>
            <p className="meta">{ui.wavHint}</p>
            <div className="actions">
              <button type="button" className="btn primary" onClick={handleDownloadWav}>
                <IconDownload size={18} aria-hidden />
                {ui.wavButton}
              </button>
              <Copy text={diagnosticSummary} common={common}>
                {ui.copySummaryButton}
              </Copy>
            </div>
            <p className="meta">
              {ui.wavMeta} ·{' '}
              <span dir="ltr">
                {formatNumber(lang, expectedWavBytes / (1024 * 1024), {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{' '}
                {ui.mibUnit}
              </span>
            </p>
            {wavError && <p role="alert">{ui.wavError}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
