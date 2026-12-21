import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IconActivity,
  IconAlertTriangle,
  IconCircleCheck,
  IconDownload,
  IconKeyboard,
  IconPhone,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconTrash,
  IconUpload,
  IconVolume,
  IconVolumeOff,
  IconWaveSine,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  CALL_PROGRESS_TONES,
  DEFAULT_GAIN,
  DEFAULT_GAP_MS,
  DEFAULT_SAMPLE_RATE,
  DEFAULT_SEQUENCE,
  DEFAULT_TONE_MS,
  DTMF_KEYS,
  HIGH_FREQS,
  LOW_FREQS,
  MAX_GAP_MS,
  MAX_TONE_MS,
  MIN_GAP_MS,
  MIN_TONE_MS,
  SAMPLE_RATES,
  STANDARD_DTMF_KEYS,
  decodeDtmfWav,
  encodeWavPcm16,
  estimateWavBytes,
  getCallProgressDurationMs,
  getDtmfSpec,
  isDtmfKey,
  parseDialSequence,
  sampleDualSineWave,
  synthesizeCallProgressSamples,
  synthesizeSequenceSamples,
  type CallProgressToneId,
  type CallProgressToneSpec,
  type DecodeDtmfWavOutcome,
  type DtmfKey,
  type DtmfKeySpec,
  type ParseErrorCode,
  type SampleRate,
  type WavDecodeErrorCode,
} from './dtmf';

type AudioWindow = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

type ActiveToneVisual = {
  label: string;
  freqs: readonly number[];
  dtmfKey: DtmfKey | null;
};

type ActiveVoiceNodes = {
  oscillators: OscillatorNode[];
  gainNode: GainNode;
};

const MATRIX_WIDTH = 390;
const MATRIX_HEIGHT = 278;
const MATRIX_LEFT = 68;
const MATRIX_TOP = 46;
const MATRIX_CELL_W = 76;
const MATRIX_CELL_H = 54;

const WAVE_WIDTH = 440;
const WAVE_HEIGHT = 230;
const WAVE_PAD_L = 42;
const WAVE_PAD_R = 14;
const WAVE_PAD_T = 18;
const WAVE_PAD_B = 34;
const WAVE_WINDOW_MS = 12;

function fmtFixed(lang: AppProps['lang'], value: number, digits = 1): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function getParseErrorMessage(
  code: ParseErrorCode,
  invalidChars: string[] | undefined,
  ui: Record<string, string>,
): string {
  if (code === 'empty') return ui.errEmpty;
  if (code === 'too_long') return ui.errTooLong;
  if (code === 'too_many_keys') return ui.errTooManyKeys;
  if (code === 'invalid_chars') {
    const suffix = invalidChars && invalidChars.length > 0 ? ` ${invalidChars.join(' ')}` : '';
    return `${ui.errInvalidChars}${suffix}`;
  }
  if (code === 'invalid_sample_rate') return ui.errInvalidSampleRate;
  return ui.errInvalidDuration;
}

function getWavErrorMessage(code: WavDecodeErrorCode, ui: Record<string, string>): string {
  if (code === 'too_large') return ui.errWavTooLarge;
  if (code === 'invalid_header') return ui.errWavInvalidHeader;
  if (code === 'unsupported_format') return ui.errWavUnsupportedFormat;
  if (code === 'unsupported_sample_rate') return ui.errWavUnsupportedRate;
  if (code === 'missing_data') return ui.errWavMissingData;
  return ui.errWavEmpty;
}

function triggerBinaryDownload(bytes: Uint8Array, filename: string): void {
  const copyBuffer = new Uint8Array(bytes.byteLength);
  copyBuffer.set(bytes);
  const blob = new Blob([copyBuffer.buffer], { type: 'audio/wav' });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}

function buildPolyline(
  points: { x: number; y: number }[],
): string {
  return points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

function sampleRateLabel(rate: SampleRate, ui: Record<string, string>): string {
  if (rate === 8000) return ui.sampleRate8k;
  if (rate === 16000) return ui.sampleRate16k;
  return ui.sampleRate44k;
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const [activeTab, setActiveTab] = useState<'generator' | 'decoder'>('generator');
  const [showExtended, setShowExtended] = useState<boolean>(true);
  const [muted, setMuted] = useState<boolean>(false);
  const [volumePct, setVolumePct] = useState<number>(Math.round(DEFAULT_GAIN * 100));

  const [sequenceText, setSequenceText] = useState<string>(DEFAULT_SEQUENCE);
  const [toneMs, setToneMs] = useState<number>(DEFAULT_TONE_MS);
  const [gapMs, setGapMs] = useState<number>(DEFAULT_GAP_MS);
  const [sampleRate, setSampleRate] = useState<SampleRate>(DEFAULT_SAMPLE_RATE);

  const [selectedKey, setSelectedKey] = useState<DtmfKey>('5');
  const [pressedKey, setPressedKey] = useState<DtmfKey | null>(null);
  const [activeToneVisual, setActiveToneVisual] = useState<ActiveToneVisual | null>(null);
  const [activeCallToneId, setActiveCallToneId] = useState<CallProgressToneId | null>(null);
  const [isPlayingSequence, setIsPlayingSequence] = useState<boolean>(false);
  const [activeTokenIndex, setActiveTokenIndex] = useState<number | null>(null);
  const [statusNote, setStatusNote] = useState<string>('');
  const [audioUnavailable, setAudioUnavailable] = useState<boolean>(false);

  const [decodedOutcome, setDecodedOutcome] = useState<DecodeDtmfWavOutcome | null>(null);
  const [decodedSourceName, setDecodedSourceName] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeVoicesRef = useRef<ActiveVoiceNodes[]>([]);
  const timersRef = useRef<number[]>([]);
  const keyPulseTimerRef = useRef<number | null>(null);
  const mutedRef = useRef<boolean>(muted);
  const volumeRef = useRef<number>(volumePct);

  useEffect(() => {
    mutedRef.current = muted;
    volumeRef.current = volumePct;
  }, [muted, volumePct]);

  const parsedSequence = useMemo(
    () => parseDialSequence(sequenceText, toneMs, gapMs),
    [sequenceText, toneMs, gapMs],
  );

  const visibleKeys: readonly DtmfKeySpec[] = useMemo(
    () => (showExtended ? DTMF_KEYS : STANDARD_DTMF_KEYS),
    [showExtended],
  );

  const activeSpec: DtmfKeySpec = useMemo(() => {
    if (pressedKey) return getDtmfSpec(pressedKey);
    return getDtmfSpec(selectedKey);
  }, [pressedKey, selectedKey]);

  const visualFreqs: readonly number[] = useMemo(() => {
    if (activeToneVisual) return activeToneVisual.freqs;
    return [activeSpec.lowHz, activeSpec.highHz];
  }, [activeToneVisual, activeSpec]);

  const matrixHighlightKey: DtmfKey | null = useMemo(() => {
    if (activeToneVisual) return activeToneVisual.dtmfKey;
    return activeSpec.key;
  }, [activeToneVisual, activeSpec]);

  const matrixHighlightSpec: DtmfKeySpec | null = useMemo(
    () => (matrixHighlightKey ? getDtmfSpec(matrixHighlightKey) : null),
    [matrixHighlightKey],
  );

  const wavePoints = useMemo(
    () => sampleDualSineWave(visualFreqs, WAVE_WINDOW_MS, 200),
    [visualFreqs],
  );

  const estimatedBytes = useMemo(() => {
    if (!parsedSequence.ok) return 0;
    return estimateWavBytes(parsedSequence.totalDurationMs, sampleRate);
  }, [parsedSequence, sampleRate]);

  const ensureAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      return audioCtxRef.current;
    }
    const audioWin = window as AudioWindow;
    const Ctor = audioWin.AudioContext ?? audioWin.webkitAudioContext;
    if (!Ctor) {
      setAudioUnavailable(true);
      return null;
    }
    try {
      const ctx = new Ctor();
      audioCtxRef.current = ctx;
      setAudioUnavailable(false);
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    } catch {
      setAudioUnavailable(true);
      return null;
    }
  }, []);

  const clearPlaybackTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const stopActiveOscillators = useCallback(() => {
    const ctx = audioCtxRef.current;
    const now = ctx ? ctx.currentTime : 0;
    for (const voice of activeVoicesRef.current) {
      try {
        voice.gainNode.gain.cancelScheduledValues(now);
        voice.gainNode.gain.setTargetAtTime(0.0001, now, 0.004);
      } catch {
        // Ignore teardown races on closed contexts
      }
      for (const osc of voice.oscillators) {
        try {
          osc.stop(now + 0.02);
        } catch {
          // Oscillator may already have stopped
        }
      }
    }
    activeVoicesRef.current = [];
  }, []);

  const stopAllPlayback = useCallback(() => {
    clearPlaybackTimers();
    stopActiveOscillators();
    setIsPlayingSequence(false);
    setActiveCallToneId(null);
    setActiveTokenIndex(null);
    setPressedKey(null);
    setActiveToneVisual(null);
    setStatusNote('');
  }, [clearPlaybackTimers, stopActiveOscillators]);

  useEffect(() => {
    return () => {
      clearPlaybackTimers();
      if (keyPulseTimerRef.current !== null) {
        window.clearTimeout(keyPulseTimerRef.current);
      }
      stopActiveOscillators();
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      if (ctx && ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
    };
  }, [clearPlaybackTimers, stopActiveOscillators]);

  const scheduleToneBurst = useCallback(
    (
      ctx: AudioContext,
      freqs: readonly number[],
      startAt: number,
      durationSec: number,
      gainScale: number,
    ) => {
      if (freqs.length === 0 || durationSec <= 0 || mutedRef.current) return;
      const safeGain = Math.max(0.001, Math.min(0.95, gainScale / freqs.length));
      const fadeSec = Math.min(0.005, durationSec * 0.25);

      const gainNode = ctx.createGain();
      gainNode.gain.setValueAtTime(0.0001, startAt);
      gainNode.gain.linearRampToValueAtTime(safeGain, startAt + fadeSec);
      gainNode.gain.setValueAtTime(safeGain, Math.max(startAt + fadeSec, startAt + durationSec - fadeSec));
      gainNode.gain.linearRampToValueAtTime(0.0001, startAt + durationSec);
      gainNode.connect(ctx.destination);

      const oscillators: OscillatorNode[] = [];
      for (const freq of freqs) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startAt);
        osc.connect(gainNode);
        osc.start(startAt);
        osc.stop(startAt + durationSec + 0.012);
        oscillators.push(osc);
      }

      const entry: ActiveVoiceNodes = { oscillators, gainNode };
      activeVoicesRef.current.push(entry);
      const lastOsc = oscillators[oscillators.length - 1];
      if (lastOsc) {
        lastOsc.onended = () => {
          activeVoicesRef.current = activeVoicesRef.current.filter((v) => v !== entry);
          try {
            gainNode.disconnect();
          } catch {
            // Already disconnected
          }
        };
      }
    },
    [],
  );

  const playSingleKey = useCallback(
    (key: DtmfKey, appendToInput = false) => {
      if (isPlayingSequence || activeCallToneId !== null) {
        stopAllPlayback();
      }
      const spec = getDtmfSpec(key);
      setSelectedKey(key);
      setPressedKey(key);
      setActiveToneVisual({
        label: key,
        freqs: [spec.lowHz, spec.highHz],
        dtmfKey: key,
      });

      if (keyPulseTimerRef.current !== null) {
        window.clearTimeout(keyPulseTimerRef.current);
      }
      keyPulseTimerRef.current = window.setTimeout(() => {
        setPressedKey((cur) => (cur === key ? null : cur));
      }, Math.max(120, Math.min(260, toneMs)));

      if (appendToInput) {
        setSequenceText((prev) => (prev.length < 160 ? prev + key : prev));
      }

      const ctx = ensureAudioContext();
      if (ctx) {
        const burstMs = Math.max(80, Math.min(240, toneMs));
        scheduleToneBurst(ctx, [spec.lowHz, spec.highHz], ctx.currentTime, burstMs / 1000, volumeRef.current / 100);
      }
    },
    [activeCallToneId, ensureAudioContext, isPlayingSequence, scheduleToneBurst, stopAllPlayback, toneMs],
  );

  // Physical keyboard shortcut support (0-9, *, #, A-D)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (activeTab !== 'generator') return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const raw = event.key;
      if (raw.length === 1 && isDtmfKey(raw)) {
        event.preventDefault();
        playSingleKey(raw.toUpperCase() as DtmfKey, false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, playSingleKey]);

  const handlePlaySequence = useCallback(() => {
    if (!parsedSequence.ok) return;
    if (isPlayingSequence) {
      stopAllPlayback();
      return;
    }
    stopAllPlayback();
    setIsPlayingSequence(true);
    setStatusNote(ui.statusPlaying);

    const ctx = ensureAudioContext();
    const baseAudioTime = ctx ? ctx.currentTime + 0.04 : 0;

    for (const token of parsedSequence.tokens) {
      if (token.kind === 'key') {
        if (ctx) {
          scheduleToneBurst(
            ctx,
            [token.lowHz, token.highHz],
            baseAudioTime + token.startMs / 1000,
            token.durationMs / 1000,
            volumeRef.current / 100,
          );
        }
        const startTimer = window.setTimeout(() => {
          setSelectedKey(token.key);
          setPressedKey(token.key);
          setActiveTokenIndex(token.index);
          setActiveToneVisual({
            label: token.key,
            freqs: [token.lowHz, token.highHz],
            dtmfKey: token.key,
          });
        }, token.startMs + 40);
        const endTimer = window.setTimeout(() => {
          setPressedKey((cur) => (cur === token.key ? null : cur));
        }, token.startMs + token.durationMs + 40);
        timersRef.current.push(startTimer, endTimer);
      } else {
        const pauseTimer = window.setTimeout(() => {
          setPressedKey(null);
          setActiveTokenIndex(token.index);
        }, token.startMs + 40);
        timersRef.current.push(pauseTimer);
      }
    }

    const doneTimer = window.setTimeout(() => {
      setIsPlayingSequence(false);
      setPressedKey(null);
      setActiveTokenIndex(null);
      setStatusNote('');
    }, parsedSequence.totalDurationMs + 90);
    timersRef.current.push(doneTimer);
  }, [ensureAudioContext, isPlayingSequence, parsedSequence, scheduleToneBurst, stopAllPlayback, ui.statusPlaying]);

  const handlePlayCallTone = useCallback(
    (tone: CallProgressToneSpec) => {
      if (activeCallToneId === tone.id) {
        stopAllPlayback();
        return;
      }
      stopAllPlayback();
      setActiveCallToneId(tone.id);
      setActiveToneVisual({
        label: ui[tone.labelKey],
        freqs: tone.freqs,
        dtmfKey: null,
      });
      setStatusNote(`${ui.statusToneActive}: ${ui[tone.labelKey]}`);

      const ctx = ensureAudioContext();
      const baseTime = ctx ? ctx.currentTime + 0.03 : 0;
      const totalMs = getCallProgressDurationMs(tone);

      let cursorMs = 0;
      for (let i = 0; i < tone.repeats; i++) {
        if (ctx) {
          scheduleToneBurst(
            ctx,
            tone.freqs,
            baseTime + cursorMs / 1000,
            tone.onMs / 1000,
            volumeRef.current / 100,
          );
        }
        cursorMs += tone.onMs + tone.offMs;
      }

      const endTimer = window.setTimeout(() => {
        setActiveCallToneId(null);
        setStatusNote('');
      }, totalMs + 60);
      timersRef.current.push(endTimer);
    },
    [activeCallToneId, ensureAudioContext, scheduleToneBurst, stopAllPlayback, ui],
  );

  const handleDownloadSequenceWav = useCallback(() => {
    if (!parsedSequence.ok) return;
    const samples = synthesizeSequenceSamples(parsedSequence, sampleRate, volumePct / 100);
    const wavBytes = encodeWavPcm16(samples, sampleRate);
    const safeSlug = parsedSequence.digitsOnly.replace(/[^0-9A-D]+/gi, '').slice(0, 18) || 'sequence';
    triggerBinaryDownload(wavBytes, `dtmf-${safeSlug}-${sampleRate}hz.wav`);
    setStatusNote(ui.statusDownloaded);
  }, [parsedSequence, sampleRate, ui.statusDownloaded, volumePct]);

  const handleDownloadCallToneWav = useCallback(
    (tone: CallProgressToneSpec) => {
      const samples = synthesizeCallProgressSamples(tone, sampleRate, volumePct / 100);
      const wavBytes = encodeWavPcm16(samples, sampleRate);
      triggerBinaryDownload(wavBytes, `telecom-${tone.id}-${sampleRate}hz.wav`);
      setStatusNote(ui.statusDownloaded);
    },
    [sampleRate, ui.statusDownloaded, volumePct],
  );

  const handleRoundTripDecode = useCallback(() => {
    if (!parsedSequence.ok) return;
    const samples = synthesizeSequenceSamples(parsedSequence, sampleRate, DEFAULT_GAIN);
    const wavBytes = encodeWavPcm16(samples, sampleRate);
    const result = decodeDtmfWav(wavBytes);
    setDecodedOutcome(result);
    setDecodedSourceName(`${ui.decodedSourceGenerated} (${parsedSequence.normalized})`);
    setActiveTab('decoder');
  }, [parsedSequence, sampleRate, ui.decodedSourceGenerated]);

  const handleFileSelected = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const result = decodeDtmfWav(bytes);
    setDecodedOutcome(result);
    setDecodedSourceName(file.name);
  }, []);

  const freqsSummaryText =
    visualFreqs.length >= 2
      ? `${formatNumber(lang, visualFreqs[0])} + ${formatNumber(lang, visualFreqs[1])} ${ui.unitHz}`
      : `${formatNumber(lang, visualFreqs[0] ?? 0)} ${ui.unitHz}`;

  // Waveform SVG coordinates
  const wavePlotW = WAVE_WIDTH - WAVE_PAD_L - WAVE_PAD_R;
  const wavePlotH = WAVE_HEIGHT - WAVE_PAD_T - WAVE_PAD_B;
  const waveMidY = WAVE_PAD_T + wavePlotH / 2;
  const waveAmp = wavePlotH * 0.42;

  const combinedPolyline = useMemo(
    () =>
      buildPolyline(
        wavePoints.map((pt) => ({
          x: WAVE_PAD_L + (pt.tMs / WAVE_WINDOW_MS) * wavePlotW,
          y: waveMidY - pt.combined * waveAmp,
        })),
      ),
    [waveAmp, waveMidY, wavePlotW, wavePoints],
  );

  const lowPolyline = useMemo(
    () =>
      buildPolyline(
        wavePoints.map((pt) => ({
          x: WAVE_PAD_L + (pt.tMs / WAVE_WINDOW_MS) * wavePlotW,
          y: waveMidY - pt.low * waveAmp,
        })),
      ),
    [waveAmp, waveMidY, wavePlotW, wavePoints],
  );

  const highPolyline = useMemo(
    () =>
      visualFreqs.length >= 2
        ? buildPolyline(
            wavePoints.map((pt) => ({
              x: WAVE_PAD_L + (pt.tMs / WAVE_WINDOW_MS) * wavePlotW,
              y: waveMidY - pt.high * waveAmp,
            })),
          )
        : '',
    [visualFreqs.length, waveAmp, waveMidY, wavePlotW, wavePoints],
  );

  const activeStatLabel = activeToneVisual ? activeToneVisual.label : activeSpec.key;

  const sequenceErrorMsg = !parsedSequence.ok
    ? getParseErrorMessage(parsedSequence.code, parsedSequence.invalidChars, ui)
    : '';

  const decodedDigitsCount =
    decodedOutcome && decodedOutcome.ok ? decodedOutcome.segments.length : 0;

  return (
    <div className="stack" dir={dir}>
      {/* Live status & summary telemetry bar */}
      <div className="panel row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div className="stat">
          <strong dir="ltr">{activeStatLabel || ui.noneActive}</strong>
          <span>{ui.statActiveKey}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">{freqsSummaryText}</strong>
          <span>{ui.statFreqPair}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">
            {parsedSequence.ok
              ? `${fmtFixed(lang, parsedSequence.totalDurationMs / 1000, 2)} ${ui.unitSec}`
              : ui.noneActive}
          </strong>
          <span>{ui.statDuration}</span>
        </div>
        <div className="stat">
          <strong dir="ltr">
            {parsedSequence.ok ? formatBytes(lang, estimatedBytes) : ui.noneActive}
          </strong>
          <span>{ui.statWavSize}</span>
        </div>
        {decodedOutcome && decodedOutcome.ok && (
          <div className="stat">
            <strong dir="ltr">{formatNumber(lang, decodedDigitsCount)}</strong>
            <span>{ui.statDecodedCount}</span>
          </div>
        )}
      </div>

      {audioUnavailable && (
        <p className="meta" role="note">
          <IconAlertTriangle size={16} aria-hidden style={{ verticalAlign: 'text-bottom', marginInlineEnd: '0.35rem' }} />
          {ui.audioUnavailableNote}
        </p>
      )}

      {/* Mode Tabs */}
      <div className="actions" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'generator'}
          className={activeTab === 'generator' ? 'btn primary' : 'btn'}
          onClick={() => setActiveTab('generator')}
        >
          <IconPhone size={18} aria-hidden />
          {ui.tabGenerator}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'decoder'}
          className={activeTab === 'decoder' ? 'btn primary' : 'btn'}
          onClick={() => setActiveTab('decoder')}
        >
          <IconWaveSine size={18} aria-hidden />
          {ui.tabDecoder}
        </button>
      </div>

      {activeTab === 'generator' ? (
        <>
          <div className="split">
            {/* Tactile DTMF Keypad */}
            <section className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between' }}>
                <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
                  <IconKeyboard size={20} aria-hidden />
                  {ui.keypadHeading}
                </h2>
                <button
                  type="button"
                  className="btn"
                  aria-pressed={muted}
                  onClick={() => setMuted((prev) => !prev)}
                >
                  {muted ? <IconVolumeOff size={18} aria-hidden /> : <IconVolume size={18} aria-hidden />}
                  {ui.muteLabel}
                </button>
              </div>
              <p className="meta" style={{ margin: 0 }}>{ui.keypadHint}</p>

              <div
                dir="ltr"
                style={{
                  display: 'grid',
                  gridTemplateColumns: showExtended ? 'repeat(4, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))',
                  gap: '0.6rem',
                }}
              >
                {visibleKeys.map((item) => {
                  const isPressed = pressedKey === item.key;
                  const isSelected = selectedKey === item.key && activeToneVisual?.dtmfKey !== null;
                  const subText = item.extended && item.priorityKey ? ui[item.priorityKey] : item.letters;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      className={isPressed ? 'btn primary' : 'btn'}
                      aria-pressed={isPressed}
                      onClick={() => playSingleKey(item.key, true)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.15rem',
                        minHeight: '4.1rem',
                        padding: '0.5rem 0.25rem',
                        borderWidth: isSelected && !isPressed ? '2px' : undefined,
                        borderColor: isSelected && !isPressed ? 'var(--accent)' : undefined,
                        transform: isPressed ? 'scale(0.96)' : undefined,
                        transition: 'transform 80ms ease',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '1.35rem',
                          fontWeight: 700,
                          lineHeight: 1.1,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {item.key}
                      </span>
                      <span
                        style={{
                          fontSize: '0.68rem',
                          opacity: isPressed ? 0.92 : 0.72,
                          lineHeight: 1.1,
                          minHeight: '0.75rem',
                          textAlign: 'center',
                        }}
                      >
                        {subText}
                      </span>
                      <span
                        style={{
                          fontSize: '0.64rem',
                          opacity: isPressed ? 0.88 : 0.58,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {item.lowHz}/{item.highHz}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={showExtended}
                    onChange={(e) => setShowExtended(e.target.checked)}
                  />
                  <span>{ui.showExtendedLabel}</span>
                </label>
                <span className="meta" style={{ margin: 0 }}>{ui.keyboardShortcutNote}</span>
              </div>

              <Range
                label={ui.volumeLabel}
                value={volumePct}
                min={10}
                max={100}
                step={5}
                unit={ui.unitPct}
                onChange={setVolumePct}
              />
            </section>

            {/* Sequence Dialer & WAV Export */}
            <section className="panel stack">
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
                <IconActivity size={20} aria-hidden />
                {ui.sequenceHeading}
              </h2>
              <p className="meta" style={{ margin: 0 }}>{ui.sequenceHint}</p>

              <label className="stack" style={{ gap: '0.35rem' }}>
                <span>{ui.sequenceLabel}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={sequenceText}
                  placeholder={ui.sequencePlaceholder}
                  onChange={(e) => setSequenceText(e.target.value)}
                  style={{ fontFamily: 'var(--font-mono, monospace)', letterSpacing: '0.04em' }}
                />
              </label>

              {!parsedSequence.ok && (
                <p className="meta" role="alert" style={{ color: 'var(--danger, #c62828)', margin: 0 }}>
                  {sequenceErrorMsg}
                </p>
              )}

              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setSequenceText((prev) => (prev.length < 160 ? prev + ',' : prev))}
                >
                  {ui.appendPauseBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    stopAllPlayback();
                    setSequenceText(DEFAULT_SEQUENCE);
                  }}
                >
                  <IconRefresh size={16} aria-hidden />
                  {ui.loadExampleBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    stopAllPlayback();
                    setSequenceText('');
                  }}
                >
                  <IconTrash size={16} aria-hidden />
                  {ui.clearSequenceBtn}
                </button>
              </div>

              <div className="pair">
                <Range
                  label={ui.toneDurationLabel}
                  value={toneMs}
                  min={MIN_TONE_MS}
                  max={MAX_TONE_MS}
                  step={10}
                  unit={` ${ui.unitMs}`}
                  onChange={setToneMs}
                />
                <Range
                  label={ui.gapDurationLabel}
                  value={gapMs}
                  min={MIN_GAP_MS}
                  max={MAX_GAP_MS}
                  step={10}
                  unit={` ${ui.unitMs}`}
                  onChange={setGapMs}
                />
              </div>

              <label className="stack" style={{ gap: '0.35rem' }}>
                <span>{ui.sampleRateLabel}</span>
                <select
                  value={sampleRate}
                  onChange={(e) => setSampleRate(Number(e.target.value) as SampleRate)}
                >
                  {SAMPLE_RATES.map((rate) => (
                    <option key={rate} value={rate}>
                      {sampleRateLabel(rate, ui)}
                    </option>
                  ))}
                </select>
              </label>

              {parsedSequence.ok && (
                <div className="stack" style={{ gap: '0.4rem' }}>
                  <span className="meta" style={{ margin: 0 }}>
                    {ui.presetRowLabel}:{' '}
                    <code className="output" dir="ltr">
                      {parsedSequence.normalized}
                    </code>
                    {' · '}
                    <span dir="ltr">
                      {formatNumber(lang, parsedSequence.keyCount)} {ui.unitKeys} ·{' '}
                      {formatNumber(lang, parsedSequence.pauseCount)} {ui.unitPauses} ·{' '}
                      {formatNumber(lang, Math.round((parsedSequence.totalDurationMs / 1000) * sampleRate))}{' '}
                      {ui.unitSamples}
                    </span>
                  </span>

                  {/* Live token progress chips */}
                  <div
                    dir="ltr"
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '0.3rem',
                    }}
                  >
                    {parsedSequence.tokens.map((tok) => {
                      const isCurrent = activeTokenIndex === tok.index;
                      const label = tok.kind === 'key' ? tok.key : tok.symbol;
                      return (
                        <span
                          key={tok.index}
                          style={{
                            padding: '0.18rem 0.48rem',
                            borderRadius: '0.35rem',
                            fontSize: '0.78rem',
                            fontVariantNumeric: 'tabular-nums',
                            fontFamily: 'var(--font-mono, monospace)',
                            border: '1px solid var(--border)',
                            background: isCurrent
                              ? 'var(--accent)'
                              : tok.kind === 'pause'
                                ? 'var(--bg-muted, rgba(127,127,127,0.1))'
                                : 'transparent',
                            color: isCurrent ? '#fff' : 'inherit',
                            fontWeight: isCurrent ? 700 : 500,
                          }}
                        >
                          {label}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={!parsedSequence.ok}
                  onClick={handlePlaySequence}
                >
                  {isPlayingSequence ? (
                    <IconPlayerStop size={18} aria-hidden />
                  ) : (
                    <IconPlayerPlay size={18} aria-hidden />
                  )}
                  {isPlayingSequence ? ui.stopBtn : ui.playSequenceBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!parsedSequence.ok}
                  onClick={handleDownloadSequenceWav}
                >
                  <IconDownload size={18} aria-hidden />
                  {ui.downloadWavBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!parsedSequence.ok}
                  onClick={handleRoundTripDecode}
                >
                  <IconWaveSine size={18} aria-hidden />
                  {ui.roundTripBtn}
                </button>
              </div>

              {statusNote && (
                <p className="meta" role="status" style={{ margin: 0 }}>
                  {statusNote}
                </p>
              )}
            </section>
          </div>

          {/* 2 Crisp SVG Visualizations */}
          <section className="panel stack">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
              <IconWaveSine size={20} aria-hidden />
              {ui.vizHeading}
            </h2>

            <div className="split">
              {/* SVG 1: ITU-T Q.23 Frequency Matrix */}
              <div className="stack" style={{ gap: '0.4rem' }}>
                <strong>{ui.matrixHeading}</strong>
                <span className="meta" style={{ margin: 0 }}>{ui.matrixHint}</span>
                <svg
                  viewBox={`0 0 ${MATRIX_WIDTH} ${MATRIX_HEIGHT}`}
                  role="img"
                  aria-label={ui.matrixAria}
                  style={{ width: '100%', height: 'auto', display: 'block' }}
                >
                  {/* Column header labels (High frequencies) */}
                  {HIGH_FREQS.map((freq, col) => {
                    const cx = MATRIX_LEFT + col * MATRIX_CELL_W + MATRIX_CELL_W / 2;
                    const active = matrixHighlightSpec?.col === col;
                    return (
                      <text
                        key={`col-${freq}`}
                        x={cx}
                        y={28}
                        textAnchor="middle"
                        fill={active ? 'var(--accent)' : 'currentColor'}
                        fontSize="12"
                        fontWeight={active ? 700 : 500}
                        opacity={active ? 1 : 0.72}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {freq} {ui.unitHz}
                      </text>
                    );
                  })}

                  {/* Row header labels (Low frequencies) */}
                  {LOW_FREQS.map((freq, row) => {
                    const cy = MATRIX_TOP + row * MATRIX_CELL_H + MATRIX_CELL_H / 2 + 4;
                    const active = matrixHighlightSpec?.row === row;
                    return (
                      <text
                        key={`row-${freq}`}
                        x={MATRIX_LEFT - 10}
                        y={cy}
                        textAnchor="end"
                        fill={active ? 'var(--accent)' : 'currentColor'}
                        fontSize="12"
                        fontWeight={active ? 700 : 500}
                        opacity={active ? 1 : 0.72}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {freq}
                      </text>
                    );
                  })}

                  {/* Highlight crosshair bands */}
                  {matrixHighlightSpec && (
                    <>
                      <rect
                        x={MATRIX_LEFT}
                        y={MATRIX_TOP + matrixHighlightSpec.row * MATRIX_CELL_H}
                        width={MATRIX_CELL_W * 4}
                        height={MATRIX_CELL_H}
                        rx={8}
                        fill="var(--accent)"
                        opacity={0.12}
                      />
                      <rect
                        x={MATRIX_LEFT + matrixHighlightSpec.col * MATRIX_CELL_W}
                        y={MATRIX_TOP}
                        width={MATRIX_CELL_W}
                        height={MATRIX_CELL_H * 4}
                        rx={8}
                        fill="var(--accent)"
                        opacity={0.12}
                      />
                    </>
                  )}

                  {/* Cells */}
                  {DTMF_KEYS.map((item) => {
                    const x = MATRIX_LEFT + item.col * MATRIX_CELL_W + 4;
                    const y = MATRIX_TOP + item.row * MATRIX_CELL_H + 4;
                    const w = MATRIX_CELL_W - 8;
                    const h = MATRIX_CELL_H - 8;
                    const isActive = matrixHighlightSpec?.key === item.key;
                    return (
                      <g
                        key={item.key}
                        onClick={() => playSingleKey(item.key, false)}
                        style={{ cursor: 'pointer' }}
                      >
                        <rect
                          x={x}
                          y={y}
                          width={w}
                          height={h}
                          rx={8}
                          fill={isActive ? 'var(--accent)' : 'transparent'}
                          stroke={isActive ? 'var(--accent)' : 'currentColor'}
                          strokeOpacity={isActive ? 1 : 0.25}
                          strokeWidth={isActive ? 2 : 1}
                        />
                        <text
                          x={x + w / 2}
                          y={y + h / 2 + 5}
                          textAnchor="middle"
                          fill={isActive ? '#ffffff' : 'currentColor'}
                          fontSize="17"
                          fontWeight={isActive ? 700 : 600}
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {item.key}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* SVG 2: Composite Dual-Sine Waveform Preview */}
              <div className="stack" style={{ gap: '0.4rem' }}>
                <strong>
                  {ui.waveHeading}{' '}
                  <span className="meta" dir="ltr" style={{ fontWeight: 500 }}>
                    ({visualFreqs.length >= 2 ? freqsSummaryText : `${ui.waveSingleToneLabel}: ${freqsSummaryText}`})
                  </span>
                </strong>
                <span className="meta" style={{ margin: 0 }}>{ui.waveHint}</span>
                <svg
                  viewBox={`0 0 ${WAVE_WIDTH} ${WAVE_HEIGHT}`}
                  role="img"
                  aria-label={ui.waveAria}
                  style={{ width: '100%', height: 'auto', display: 'block' }}
                >
                  {/* Baseline & amplitude guides */}
                  <line
                    x1={WAVE_PAD_L}
                    y1={waveMidY}
                    x2={WAVE_PAD_L + wavePlotW}
                    y2={waveMidY}
                    stroke="currentColor"
                    strokeOpacity={0.25}
                    strokeDasharray="4 4"
                  />
                  <line
                    x1={WAVE_PAD_L}
                    y1={waveMidY - waveAmp}
                    x2={WAVE_PAD_L + wavePlotW}
                    y2={waveMidY - waveAmp}
                    stroke="currentColor"
                    strokeOpacity={0.14}
                  />
                  <line
                    x1={WAVE_PAD_L}
                    y1={waveMidY + waveAmp}
                    x2={WAVE_PAD_L + wavePlotW}
                    y2={waveMidY + waveAmp}
                    stroke="currentColor"
                    strokeOpacity={0.14}
                  />
                  <line
                    x1={WAVE_PAD_L}
                    y1={WAVE_PAD_T}
                    x2={WAVE_PAD_L}
                    y2={WAVE_PAD_T + wavePlotH}
                    stroke="currentColor"
                    strokeOpacity={0.28}
                  />

                  {/* Y-axis labels */}
                  <text
                    x={WAVE_PAD_L - 6}
                    y={waveMidY - waveAmp + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="currentColor"
                    opacity={0.68}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    +1.0
                  </text>
                  <text
                    x={WAVE_PAD_L - 6}
                    y={waveMidY + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="currentColor"
                    opacity={0.68}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    0
                  </text>
                  <text
                    x={WAVE_PAD_L - 6}
                    y={waveMidY + waveAmp + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="currentColor"
                    opacity={0.68}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    -1.0
                  </text>

                  {/* X-axis ticks */}
                  {[0, 3, 6, 9, 12].map((ms) => {
                    const tx = WAVE_PAD_L + (ms / WAVE_WINDOW_MS) * wavePlotW;
                    return (
                      <text
                        key={`t-${ms}`}
                        x={tx}
                        y={WAVE_HEIGHT - 12}
                        textAnchor={ms === 0 ? 'start' : ms === 12 ? 'end' : 'middle'}
                        fontSize="10"
                        fill="currentColor"
                        opacity={0.68}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {ms} {ui.unitMs}
                      </text>
                    );
                  })}

                  {/* Individual component sine waves */}
                  <polyline
                    fill="none"
                    stroke="#0ea5e9"
                    strokeWidth={1.25}
                    strokeOpacity={0.48}
                    points={lowPolyline}
                  />
                  {highPolyline && (
                    <polyline
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth={1.25}
                      strokeOpacity={0.48}
                      points={highPolyline}
                    />
                  )}

                  {/* Composite beat sum */}
                  <polyline
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth={2.5}
                    strokeLinejoin="round"
                    points={combinedPolyline}
                  />
                </svg>

                <div className="row meta" style={{ flexWrap: 'wrap', gap: '0.85rem', margin: 0 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ width: 12, height: 3, background: 'var(--accent)', display: 'inline-block', borderRadius: 2 }} />
                    {ui.waveLegendCombined}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ width: 12, height: 2, background: '#0ea5e9', display: 'inline-block', borderRadius: 2 }} />
                    {ui.waveLegendLow} ({formatNumber(lang, visualFreqs[0] ?? 0)} {ui.unitHz})
                  </span>
                  {visualFreqs.length >= 2 && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      <span style={{ width: 12, height: 2, background: '#f59e0b', display: 'inline-block', borderRadius: 2 }} />
                      {ui.waveLegendHigh} ({formatNumber(lang, visualFreqs[1])} {ui.unitHz})
                    </span>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Classic Telecom Call-Progress Tones Bar */}
          <section className="panel stack">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
              <IconPhone size={20} aria-hidden />
              {ui.telecomHeading}
            </h2>
            <p className="meta" style={{ margin: 0 }}>{ui.telecomHint}</p>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.statActiveKey}</th>
                    <th>{ui.colFreqs}</th>
                    <th>{ui.colDuration}</th>
                    <th>{ui.tabGenerator}</th>
                  </tr>
                </thead>
                <tbody>
                  {CALL_PROGRESS_TONES.map((tone) => {
                    const isPlayingThis = activeCallToneId === tone.id;
                    const freqText = tone.freqs.map((f) => formatNumber(lang, f)).join(' + ');
                    return (
                      <tr key={tone.id}>
                        <td>
                          <strong>{ui[tone.labelKey]}</strong>
                          <div className="meta" style={{ margin: 0 }}>{ui[tone.regionKey]}</div>
                        </td>
                        <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {freqText} {ui.unitHz}
                        </td>
                        <td>{ui[tone.cadenceLabelKey]}</td>
                        <td>
                          <div className="actions" style={{ gap: '0.4rem' }}>
                            <button
                              type="button"
                              className={isPlayingThis ? 'btn primary' : 'btn'}
                              onClick={() => handlePlayCallTone(tone)}
                            >
                              {isPlayingThis ? (
                                <IconPlayerStop size={16} aria-hidden />
                              ) : (
                                <IconPlayerPlay size={16} aria-hidden />
                              )}
                              {isPlayingThis ? ui.stopBtn : ui.playSequenceBtn}
                            </button>
                            <button
                              type="button"
                              className="btn"
                              title={ui.downloadToneWavTitle}
                              aria-label={`${ui.downloadToneWavTitle}: ${ui[tone.labelKey]}`}
                              onClick={() => handleDownloadCallToneWav(tone)}
                            >
                              <IconDownload size={16} aria-hidden />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        /* Goertzel DTMF WAV Decoder Tab */
        <section className="panel stack">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
            <IconWaveSine size={20} aria-hidden />
            {ui.decoderHeading}
          </h2>
          <p className="meta" style={{ margin: 0 }}>{ui.decoderHint}</p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".wav,audio/wav,audio/x-wav"
            style={{ display: 'none' }}
            onChange={handleFileSelected}
          />

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={18} aria-hidden />
              {ui.uploadWavBtn}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!parsedSequence.ok}
              onClick={handleRoundTripDecode}
            >
              <IconCircleCheck size={18} aria-hidden />
              {ui.testCurrentBtn}
            </button>
            {decodedOutcome && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setDecodedOutcome(null);
                  setDecodedSourceName('');
                }}
              >
                <IconTrash size={16} aria-hidden />
                {ui.clearDecodedBtn}
              </button>
            )}
          </div>
          <p className="meta" style={{ margin: 0 }}>{ui.dropWavHint}</p>

          {!decodedOutcome && (
            <div className="panel" style={{ borderStyle: 'dashed' }}>
              <p className="meta" style={{ margin: 0 }}>{ui.decoderEmptyState}</p>
            </div>
          )}

          {decodedOutcome && !decodedOutcome.ok && (
            <p className="meta" role="alert" style={{ color: 'var(--danger, #c62828)', margin: 0 }}>
              {getWavErrorMessage(decodedOutcome.code, ui)}
            </p>
          )}

          {decodedOutcome && decodedOutcome.ok && (
            <div className="stack">
              <div className="panel stack" style={{ gap: '0.6rem' }}>
                <div className="meta" style={{ margin: 0 }}>
                  {ui.decodedSourceLabel}: <strong>{decodedSourceName}</strong>
                </div>

                {decodedOutcome.digits.length > 0 ? (
                  <>
                    <div className="stack" style={{ gap: '0.25rem' }}>
                      <span>{ui.decodedDigitsLabel}</span>
                      <code className="output" dir="ltr" style={{ fontSize: '1.25rem', letterSpacing: '0.08em' }}>
                        {decodedOutcome.digits}
                      </code>
                    </div>

                    {decodedOutcome.sequenceWithPauses !== decodedOutcome.digits && (
                      <div className="stack" style={{ gap: '0.25rem' }}>
                        <span className="meta">{ui.decodedWithPausesLabel}</span>
                        <code className="output" dir="ltr">
                          {decodedOutcome.sequenceWithPauses}
                        </code>
                      </div>
                    )}

                    <div className="actions">
                      <Copy text={decodedOutcome.digits} common={common}>
                        {ui.copyDigitsBtn}
                      </Copy>
                    </div>
                  </>
                ) : (
                  <p className="meta" role="status" style={{ margin: 0 }}>
                    {ui.decodedNoDigits}
                  </p>
                )}

                <div className="row meta" style={{ flexWrap: 'wrap', gap: '1rem', margin: 0 }}>
                  <span>
                    {ui.decodedMetaFormat}:{' '}
                    <strong dir="ltr">
                      {formatNumber(lang, decodedOutcome.sampleRate)} {ui.unitHz} · {decodedOutcome.bitsPerSample}-bit ·{' '}
                      {decodedOutcome.channels}ch · {fmtFixed(lang, decodedOutcome.durationMs / 1000, 2)} {ui.unitSec}
                    </strong>
                  </span>
                  <span>
                    {ui.decodedMetaWindows}:{' '}
                    <strong dir="ltr">{formatNumber(lang, decodedOutcome.windowsAnalyzed)}</strong>
                  </span>
                </div>
              </div>

              {decodedOutcome.segments.length > 0 && (
                <div className="stack" style={{ gap: '0.45rem' }}>
                  <h3 style={{ margin: 0 }}>{ui.decodedSegmentsHeading}</h3>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colIndex}</th>
                          <th>{ui.colKey}</th>
                          <th>{ui.colFreqs}</th>
                          <th>{ui.colStart}</th>
                          <th>{ui.colDuration}</th>
                          <th>{ui.colGap}</th>
                          <th>{ui.colConfidence}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {decodedOutcome.segments.map((seg, idx) => (
                          <tr key={`${seg.key}-${idx}`}>
                            <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {formatNumber(lang, idx + 1)}
                            </td>
                            <td>
                              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                {seg.key}
                              </strong>
                            </td>
                            <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {formatNumber(lang, seg.lowHz)} + {formatNumber(lang, seg.highHz)}
                            </td>
                            <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {fmtFixed(lang, seg.startMs, 0)} {ui.unitMs}
                            </td>
                            <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {fmtFixed(lang, seg.durationMs, 0)} {ui.unitMs}
                            </td>
                            <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {idx === 0 ? ui.noneActive : `${fmtFixed(lang, seg.gapBeforeMs, 0)} ${ui.unitMs}`}
                            </td>
                            <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {formatPercent(lang, seg.confidence)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
