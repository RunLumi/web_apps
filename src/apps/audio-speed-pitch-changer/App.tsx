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
  IconCheck,
  IconCircleCheck,
  IconDownload,
  IconInfoCircle,
  IconLink,
  IconMusic,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconSparkles,
  IconUpload,
  IconWaveSine,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_WAVEFORM_BUCKETS,
  DEMO_DURATION_SEC,
  DEMO_SAMPLE_RATE,
  MAX_FILE_BYTES,
  MAX_GRAIN_MS,
  MAX_SEMITONES,
  MAX_SPEED,
  MAX_TEMPO,
  MIN_GRAIN_MS,
  MIN_SEMITONES,
  MIN_SPEED,
  MIN_TEMPO,
  MUSICAL_PRESETS,
  applyPreset,
  buildSemitoneReferenceStrip,
  clamp,
  createDefaultConfig,
  deriveShiftParams,
  encodeWavPcm,
  formatDurationSec,
  generateDemoArpeggioTrack,
  parseWavHeader,
  processSpeedPitchAudio,
  validateConfig,
  type BitDepth,
  type PresetId,
  type ProcessingMode,
  type SpeedPitchConfig,
  type ValidationErrorCode,
  type WaveformBucket,
} from './pitchSpeedDsp';

type AudioWindow = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

type AudioSourceData = {
  kind: 'demo' | 'file';
  name: string;
  channels: Float32Array[];
  sampleRate: number;
};

type PlaybackTarget = 'none' | 'original' | 'processed';

function fmtFixed(lang: AppProps['lang'], value: number, digits = 2): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtSigned(lang: AppProps['lang'], value: number, digits = 2): string {
  const abs = Math.abs(value);
  const formatted = fmtFixed(lang, abs, digits);
  if (value > 0.0005) return `+${formatted}`;
  if (value < -0.0005) return `-${formatted}`;
  return formatted;
}

function presetLabel(id: PresetId, ui: Record<string, string>): string {
  if (id === 'halfTime') return ui.presetHalfTime;
  if (id === 'nightcore') return ui.presetNightcore;
  if (id === 'podcastCrisp') return ui.presetPodcastCrisp;
  if (id === 'downWholeStep') return ui.presetDownWholeStep;
  if (id === 'chipmunk') return ui.presetChipmunk;
  if (id === 'deepVoice') return ui.presetDeepVoice;
  return ui.presetReset;
}

function intervalLabel(semitones: number, ui: Record<string, string>): string {
  const rounded = Math.round(semitones);
  if (Math.abs(semitones - rounded) > 0.08) return '';
  if (rounded === 0) return ui.intervalUnison;
  if (rounded === -12) return ui.intervalOctaveDown;
  if (rounded === 12) return ui.intervalOctaveUp;
  if (rounded === -7) return ui.intervalP5Down;
  if (rounded === 7) return ui.intervalP5Up;
  if (rounded === -5) return ui.intervalP4Down;
  if (rounded === 5) return ui.intervalP4Up;
  if (rounded === 4) return ui.intervalM3Up;
  if (rounded === -4) return ui.intervalM3Down;
  if (rounded === 2) return ui.intervalM2Up;
  if (rounded === -2) return ui.intervalM2Down;
  return '';
}

function validationErrorText(code: ValidationErrorCode, ui: Record<string, string>): string {
  if (code === 'invalid_mode') return ui.errInvalidMode;
  if (code === 'invalid_speed') return ui.errInvalidSpeed;
  if (code === 'invalid_tempo') return ui.errInvalidTempo;
  if (code === 'invalid_semitones') return ui.errInvalidSemitones;
  if (code === 'invalid_grain_ms') return ui.errInvalidGrainMs;
  if (code === 'invalid_bit_depth') return ui.errInvalidBitDepth;
  return ui.errGeneric;
}

function slugifyFileName(name: string): string {
  const base = name.replace(/\.[^.]+$/, '');
  const cleaned = base
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'shifted-audio';
}

function buildWaveformPath(
  buckets: readonly WaveformBucket[],
  xStart: number,
  plotWidth: number,
  centerY: number,
  maxHalfHeight: number,
): string {
  if (buckets.length === 0 || plotWidth <= 0) return '';
  const stepX = buckets.length > 1 ? plotWidth / (buckets.length - 1) : plotWidth;
  const upper: string[] = [];
  const lower: string[] = [];

  for (let i = 0; i < buckets.length; i++) {
    const x = xStart + i * stepX;
    const clampedMax = clamp(buckets[i].max, -1, 1);
    const clampedMin = clamp(buckets[i].min, -1, 1);
    const yTop = centerY - clampedMax * maxHalfHeight;
    const yBot = centerY - clampedMin * maxHalfHeight;
    upper.push(`${x.toFixed(1)},${yTop.toFixed(1)}`);
    lower.push(`${x.toFixed(1)},${yBot.toFixed(1)}`);
  }

  lower.reverse();
  return `M${upper.join('L')}L${lower.join('L')}Z`;
}

export default function App({ lang, ui }: AppProps) {
  const textDir = getLocale(lang).dir;
  const [source, setSource] = useState<AudioSourceData>(() => {
    const demo = generateDemoArpeggioTrack(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
    return {
      kind: 'demo',
      name: ui.demoTrackName,
      channels: demo.channels,
      sampleRate: demo.sampleRate,
    };
  });
  const [config, setConfig] = useState<SpeedPitchConfig>(() => createDefaultConfig());
  const [activePreset, setActivePreset] = useState<PresetId | ''>('reset');
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isDecoding, setIsDecoding] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [playingTarget, setPlayingTarget] = useState<PlaybackTarget>('none');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeSourceNodeRef = useRef<AudioBufferSourceNode | null>(null);

  const sourceDurationSec = useMemo(() => {
    if (source.channels.length === 0 || source.sampleRate <= 0) return 0;
    return source.channels[0].length / source.sampleRate;
  }, [source.channels, source.sampleRate]);

  const validation = useMemo(() => validateConfig(config), [config]);

  const derived = useMemo(
    () => deriveShiftParams(config, sourceDurationSec),
    [config, sourceDurationSec],
  );

  const processed = useMemo(() => {
    if (!validation.ok) return null;
    try {
      return processSpeedPitchAudio(
        source.channels,
        source.sampleRate,
        config,
        DEFAULT_WAVEFORM_BUCKETS,
      );
    } catch {
      return null;
    }
  }, [config, source.channels, source.sampleRate, validation.ok]);

  const semitoneStrip = useMemo(() => buildSemitoneReferenceStrip(), []);

  const estimatedWavBytes = useMemo(() => {
    if (!processed) return 0;
    const bytesPerSample = config.bitDepth === 24 ? 3 : 2;
    return 44 + processed.outputFrameCount * source.channels.length * bytesPerSample;
  }, [config.bitDepth, processed, source.channels.length]);

  const stopPlayback = useCallback(() => {
    const node = activeSourceNodeRef.current;
    if (node) {
      try {
        node.onended = null;
        node.stop();
        node.disconnect();
      } catch {
        // Ignore already-stopped node errors
      }
      activeSourceNodeRef.current = null;
    }
    setPlayingTarget('none');
  }, []);

  useEffect(() => {
    return () => {
      stopPlayback();
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      if (ctx && ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
    };
  }, [stopPlayback]);

  useEffect(() => {
    stopPlayback();
  }, [source, config, stopPlayback]);

  const ensureAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    const existing = audioCtxRef.current;
    if (existing && existing.state !== 'closed') {
      if (existing.state === 'suspended') {
        existing.resume().catch(() => {});
      }
      return existing;
    }
    const audioWin = window as AudioWindow;
    const Ctor = audioWin.AudioContext ?? audioWin.webkitAudioContext;
    if (!Ctor) return null;
    try {
      const created = new Ctor();
      audioCtxRef.current = created;
      return created;
    } catch {
      return null;
    }
  }, []);

  const handlePlay = useCallback(
    (target: 'original' | 'processed') => {
      if (playingTarget === target) {
        stopPlayback();
        return;
      }
      stopPlayback();
      const ctx = ensureAudioContext();
      if (!ctx) {
        setErrorMsg(ui.audioUnsupportedError);
        return;
      }
      const channels =
        target === 'original' ? source.channels : processed?.processedChannels;
      if (!channels || channels.length === 0 || channels[0].length === 0) return;

      const frameCount = channels[0].length;
      const audioBuffer = ctx.createBuffer(channels.length, frameCount, source.sampleRate);
      for (let c = 0; c < channels.length; c++) {
        audioBuffer.copyToChannel(new Float32Array(channels[c]), c);
      }

      const node = ctx.createBufferSource();
      node.buffer = audioBuffer;
      node.connect(ctx.destination);
      node.onended = () => {
        if (activeSourceNodeRef.current === node) {
          activeSourceNodeRef.current = null;
          setPlayingTarget('none');
        }
      };
      activeSourceNodeRef.current = node;
      setPlayingTarget(target);
      setErrorMsg('');
      node.start(0);
    },
    [
      ensureAudioContext,
      playingTarget,
      processed,
      source.channels,
      source.sampleRate,
      stopPlayback,
      ui.audioUnsupportedError,
    ],
  );

  const decodeAudioFile = useCallback(
    async (file: File) => {
      if (file.size > MAX_FILE_BYTES) {
        setErrorMsg(ui.fileTooLargeError);
        return;
      }
      const ctx = ensureAudioContext();
      if (!ctx) {
        setErrorMsg(ui.audioUnsupportedError);
        return;
      }

      setIsDecoding(true);
      setErrorMsg('');
      setStatusMsg(ui.decodingStatus);
      stopPlayback();

      try {
        const arrayBuffer = await file.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
        const numCh = decoded.numberOfChannels;
        const channels: Float32Array[] = [];
        for (let c = 0; c < numCh; c++) {
          channels.push(new Float32Array(decoded.getChannelData(c)));
        }
        setSource({
          kind: 'file',
          name: file.name,
          channels,
          sampleRate: decoded.sampleRate,
        });
        setStatusMsg('');
      } catch {
        setErrorMsg(ui.decodeError);
        setStatusMsg('');
      } finally {
        setIsDecoding(false);
      }
    },
    [
      ensureAudioContext,
      stopPlayback,
      ui.audioUnsupportedError,
      ui.decodeError,
      ui.decodingStatus,
      ui.fileTooLargeError,
    ],
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void decodeAudioFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void decodeAudioFile(file);
    }
  };

  const handleReloadDemo = () => {
    stopPlayback();
    const demo = generateDemoArpeggioTrack(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
    setSource({
      kind: 'demo',
      name: ui.demoTrackName,
      channels: demo.channels,
      sampleRate: demo.sampleRate,
    });
    setErrorMsg('');
    setStatusMsg('');
  };

  const handleSelectMode = (mode: ProcessingMode) => {
    setActivePreset('');
    setConfig((prev) => ({ ...prev, mode }));
  };

  const handleApplyPreset = (presetId: PresetId) => {
    setActivePreset(presetId);
    setConfig((prev) => applyPreset(prev, presetId));
    setErrorMsg('');
  };

  const handleDownloadWav = () => {
    if (!processed) return;
    try {
      const wavBytes = encodeWavPcm(
        processed.processedChannels,
        processed.sampleRate,
        config.bitDepth,
        config.ditherEnabled && config.bitDepth === 16,
      );
      const header = parseWavHeader(wavBytes);
      const safeBytes = new Uint8Array(wavBytes);
      const blob = new Blob([safeBytes], { type: 'audio/wav' });
      const speedTag = Math.round(derived.effectiveTempo * 100);
      const stTag = Math.round(derived.semitones);
      const stStr = stTag >= 0 ? `p${stTag}st` : `m${Math.abs(stTag)}st`;
      const fileName = `${slugifyFileName(source.name)}-${speedTag}pct-${stStr}-${config.bitDepth}bit.wav`;
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = fileName;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
      setErrorMsg('');
      const sizeStr = formatBytes(lang, safeBytes.byteLength);
      setStatusMsg(
        `${ui.wavDownloadedStatus.replace('{name}', fileName).replace('{size}', sizeStr)} · ${header.bitsPerSample}-bit ${fmtFixed(lang, header.sampleRate / 1000, 1)} ${ui.unitKhz}`,
      );
    } catch {
      setErrorMsg(ui.errGeneric);
    }
  };

  // Semitone-to-Ratio visual strip SVG geometry
  const stripW = 680;
  const stripH = 148;
  const stripPadL = 44;
  const stripPadR = 16;
  const stripPadT = 18;
  const stripPadB = 30;
  const stripPlotW = stripW - stripPadL - stripPadR;
  const stripPlotH = stripH - stripPadT - stripPadB;
  const barSlotW = stripPlotW / semitoneStrip.length;
  const barW = Math.max(8, barSlotW * 0.62);

  const activeStClamped = clamp(derived.semitones, MIN_SEMITONES, MAX_SEMITONES);
  const activeNeedleX =
    stripPadL + ((activeStClamped - MIN_SEMITONES + 0.5) / semitoneStrip.length) * stripPlotW;
  const activeRatioY =
    stripPadT + (1 - clamp((derived.pitchRatio - 0.35) / (2.15 - 0.35), 0, 1)) * stripPlotH;

  // Comparison waveform SVG geometry
  const waveW = 720;
  const waveH = 216;
  const wavePadL = 16;
  const wavePadR = 16;
  const waveMaxW = waveW - wavePadL - wavePadR;
  const maxDur = Math.max(sourceDurationSec, derived.outputDurationSec, 0.01);
  const origWaveW = clamp(sourceDurationSec / maxDur, 0.05, 1) * waveMaxW;
  const procWaveW = clamp(derived.outputDurationSec / maxDur, 0.05, 1) * waveMaxW;

  const origWavePath = useMemo(
    () =>
      processed
        ? buildWaveformPath(processed.sourceWaveform, wavePadL, origWaveW, 60, 34)
        : '',
    [origWaveW, processed],
  );
  const procWavePath = useMemo(
    () =>
      processed
        ? buildWaveformPath(processed.processedWaveform, wavePadL, procWaveW, 162, 34)
        : '',
    [procWaveW, processed],
  );

  const activeError = !validation.ok ? validationErrorText(validation.error, ui) : errorMsg;
  const before = processed?.beforeMetrics;
  const after = processed?.afterMetrics;
  const activeInterval = intervalLabel(derived.semitones, ui);

  const channelLabel =
    source.channels.length === 1
      ? ui.unitMono
      : source.channels.length === 2
        ? ui.unitStereo
        : `${formatNumber(lang, source.channels.length)} ${ui.unitChannelsSuffix}`;

  const semitoneTickLabels: readonly number[] = [-12, -7, -5, 0, 5, 7, 12];

  return (
    <div className="stack" dir={textDir}>
      {/* Musical reference KPI bar */}
      <div className="panel row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {formatDurationSec(derived.outputDurationSec)}
          </strong>
          <span>{ui.statNewDuration}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {formatPercent(lang, derived.effectiveTempo)}
          </strong>
          <span>{ui.statSpeedPercent}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {fmtFixed(lang, derived.pitchRatio, 4)}×
          </strong>
          <span>{ui.statPitchRatio}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {fmtSigned(lang, derived.semitones, 2)} {ui.unitSt}
          </strong>
          <span>
            {ui.statSemitoneShift}
            {activeInterval ? ` · ${activeInterval}` : ''}
          </span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {fmtSigned(lang, derived.cents, 0)} {ui.unitCents}
          </strong>
          <span>{ui.statCents}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {estimatedWavBytes > 0 ? formatBytes(lang, estimatedWavBytes) : '--'}
          </strong>
          <span>{ui.statWavSize}</span>
        </div>
      </div>

      {/* Quick musical presets strip */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
            <IconSparkles size={19} aria-hidden="true" />
            {ui.presetsHeading}
          </h2>
          <span className="meta">{ui.presetsHint}</span>
        </div>
        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          {MUSICAL_PRESETS.map((preset) => {
            const isSelected = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                className={isSelected ? 'btn primary' : 'btn'}
                aria-pressed={isSelected}
                onClick={() => handleApplyPreset(preset.id)}
              >
                {preset.id === 'reset' ? (
                  <IconRefresh size={16} aria-hidden="true" />
                ) : (
                  <IconMusic size={16} aria-hidden="true" />
                )}
                {presetLabel(preset.id, ui)}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main split workspace */}
      <div className="split">
        {/* Left column: Source & DSP Controls */}
        <div className="stack">
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
                <IconUpload size={19} aria-hidden="true" />
                {ui.sourceHeading}
              </h2>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <IconCircleCheck size={15} aria-hidden="true" />
                {ui.localBadge}
              </span>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.sourceHint}
            </p>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              style={{
                border: isDragOver ? '2px dashed var(--accent, #2563eb)' : '2px dashed var(--line, #cbd5e1)',
                borderRadius: '10px',
                padding: '1rem',
                textAlign: 'center',
                background: isDragOver ? 'var(--accent-soft, rgba(37, 99, 235, 0.08))' : 'transparent',
              }}
            >
              <div className="stack" style={{ alignItems: 'center', gap: '0.6rem' }}>
                <span className="meta">{ui.dropHint}</span>
                <div className="actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                  />
                  <button
                    type="button"
                    className="btn primary"
                    disabled={isDecoding}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <IconUpload size={17} aria-hidden="true" />
                    {ui.chooseFileBtn}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={isDecoding}
                    onClick={handleReloadDemo}
                  >
                    <IconMusic size={17} aria-hidden="true" />
                    {ui.loadDemoBtn}
                  </button>
                </div>
              </div>
            </div>

            <div className="meta" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
              <span>{ui.activeSourceLabel}</span>
              <strong>{source.name}</strong>
              <span style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                ({channelLabel} · {fmtFixed(lang, source.sampleRate / 1000, 1)} {ui.unitKhz} ·{' '}
                {formatDurationSec(sourceDurationSec)})
              </span>
              <span>
                · {source.kind === 'demo' ? ui.demoSourceBadge : ui.fileSourceBadge}
              </span>
            </div>
          </section>

          <section className="panel stack">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
              <IconAdjustments size={19} aria-hidden="true" />
              {ui.controlsHeading}
            </h2>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <span className="meta">{ui.modeLabel}</span>
              <div className="pair" style={{ gap: '0.5rem' }}>
                <button
                  type="button"
                  className={config.mode === 'linked' ? 'btn primary' : 'btn'}
                  aria-pressed={config.mode === 'linked'}
                  onClick={() => handleSelectMode('linked')}
                >
                  <IconLink size={16} aria-hidden="true" />
                  {ui.modeLinked}
                </button>
                <button
                  type="button"
                  className={config.mode === 'independent' ? 'btn primary' : 'btn'}
                  aria-pressed={config.mode === 'independent'}
                  onClick={() => handleSelectMode('independent')}
                >
                  <IconWaveSine size={16} aria-hidden="true" />
                  {ui.modeIndependent}
                </button>
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {config.mode === 'linked' ? ui.modeLinkedDesc : ui.modeIndependentDesc}
              </p>
            </div>

            {config.mode === 'linked' ? (
              <Range
                label={ui.tapeSpeedLabel}
                value={config.speed}
                min={MIN_SPEED}
                max={MAX_SPEED}
                step={0.01}
                unit="×"
                onChange={(val) => {
                  setActivePreset('');
                  setConfig((prev) => ({ ...prev, speed: val }));
                }}
              />
            ) : (
              <div className="stack" style={{ gap: '0.85rem' }}>
                <Range
                  label={ui.tempoLabel}
                  value={config.tempo}
                  min={MIN_TEMPO}
                  max={MAX_TEMPO}
                  step={0.01}
                  unit="×"
                  onChange={(val) => {
                    setActivePreset('');
                    setConfig((prev) => ({ ...prev, tempo: val }));
                  }}
                />
                <Range
                  label={ui.semitonesLabel}
                  value={config.semitones}
                  min={MIN_SEMITONES}
                  max={MAX_SEMITONES}
                  step={1}
                  unit={` ${ui.unitSt}`}
                  onChange={(val) => {
                    setActivePreset('');
                    setConfig((prev) => ({ ...prev, semitones: val }));
                  }}
                />
                <div className="stack" style={{ gap: '0.25rem' }}>
                  <Range
                    label={ui.grainSizeLabel}
                    value={config.grainMs}
                    min={MIN_GRAIN_MS}
                    max={MAX_GRAIN_MS}
                    step={1}
                    unit={` ${ui.unitMs}`}
                    onChange={(val) => {
                      setActivePreset('');
                      setConfig((prev) => ({ ...prev, grainMs: val }));
                    }}
                  />
                  <span className="meta">{ui.grainSpeechHint}</span>
                </div>
              </div>
            )}
          </section>

          <section className="panel stack">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
              <IconDownload size={19} aria-hidden="true" />
              {ui.exportHeading}
            </h2>
            <label className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta">{ui.bitDepthLabel}</span>
              <select
                value={config.bitDepth}
                onChange={(e) => {
                  const depth: BitDepth = Number(e.target.value) === 24 ? 24 : 16;
                  setConfig((prev) => ({ ...prev, bitDepth: depth }));
                }}
              >
                <option value={16}>{ui.bitDepth16}</option>
                <option value={24}>{ui.bitDepth24}</option>
              </select>
            </label>
            {config.bitDepth === 16 && (
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={config.ditherEnabled}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, ditherEnabled: e.target.checked }))
                  }
                />
                <span className="stack" style={{ gap: '0.15rem' }}>
                  <span>{ui.ditherLabel}</span>
                  <span className="meta">{ui.ditherHint}</span>
                </span>
              </label>
            )}
            {processed && processed.appliedSafetyGainDb < -0.01 && (
              <p className="meta" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <IconInfoCircle size={15} aria-hidden="true" />
                {ui.safetyLimiterNote}{' '}
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {fmtSigned(lang, processed.appliedSafetyGainDb, 2)} {ui.unitDb}
                </strong>
              </p>
            )}
          </section>
        </div>

        {/* Right column: Visualizers, Playback & Metrics */}
        <div className="stack">
          {/* Status / Error alerts */}
          {activeError && (
            <div
              role="alert"
              className="panel"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                borderColor: '#dc2626',
                color: '#b91c1c',
              }}
            >
              <IconAlertTriangle size={18} aria-hidden="true" />
              <span>{activeError}</span>
            </div>
          )}
          {!activeError && statusMsg && (
            <div
              role="status"
              aria-live="polite"
              className="panel"
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <IconCheck size={18} aria-hidden="true" />
              <span>{statusMsg}</span>
            </div>
          )}

          {/* Playback & Download panel */}
          <section className="panel stack">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
              <IconPlayerPlay size={19} aria-hidden="true" />
              {ui.playbackHeading}
            </h2>
            <p className="meta" style={{ margin: 0 }}>
              {ui.abHint}
            </p>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
              <button
                type="button"
                className={playingTarget === 'original' ? 'btn primary' : 'btn'}
                disabled={!processed}
                onClick={() => handlePlay('original')}
              >
                {playingTarget === 'original' ? (
                  <IconPlayerStop size={17} aria-hidden="true" />
                ) : (
                  <IconPlayerPlay size={17} aria-hidden="true" />
                )}
                {playingTarget === 'original' ? ui.stopBtn : ui.playOriginalBtn}
              </button>
              <button
                type="button"
                className={playingTarget === 'processed' ? 'btn primary' : 'btn'}
                disabled={!processed}
                onClick={() => handlePlay('processed')}
              >
                {playingTarget === 'processed' ? (
                  <IconPlayerStop size={17} aria-hidden="true" />
                ) : (
                  <IconPlayerPlay size={17} aria-hidden="true" />
                )}
                {playingTarget === 'processed' ? ui.stopBtn : ui.playProcessedBtn}
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={!processed}
                onClick={handleDownloadWav}
              >
                <IconDownload size={17} aria-hidden="true" />
                {ui.downloadWavBtn}
              </button>
            </div>
            <div className="meta" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
              {playingTarget === 'original' && <strong>{ui.playingOriginalStatus}</strong>}
              {playingTarget === 'processed' && <strong>{ui.playingProcessedStatus}</strong>}
              <span>
                {ui.headerSummaryLabel}{' '}
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {config.bitDepth}-bit PCM · {fmtFixed(lang, source.sampleRate / 1000, 1)} {ui.unitKhz} ·{' '}
                  {channelLabel}
                </strong>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                <IconCircleCheck size={14} aria-hidden="true" />
                {ui.wavHeaderVerified}
              </span>
            </div>
          </section>

          {/* Semitone-to-Ratio visual strip SVG */}
          <section className="panel stack">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
              <IconMusic size={19} aria-hidden="true" />
              {ui.stripHeading}
            </h2>
            <p className="meta" style={{ margin: 0 }}>
              {ui.stripSubtitle}
            </p>
            <div style={{ width: '100%', overflowX: 'auto' }}>
              <svg
                viewBox={`0 0 ${stripW} ${stripH}`}
                role="img"
                aria-label={ui.stripAria}
                style={{ width: '100%', maxWidth: `${stripW}px`, height: 'auto', display: 'block', direction: 'ltr' }}
              >
                {/* Horizontal ratio guide lines */}
                {[0.5, 1.0, 1.5, 2.0].map((ratio) => {
                  const y = stripPadT + (1 - (ratio - 0.35) / (2.15 - 0.35)) * stripPlotH;
                  return (
                    <g key={ratio}>
                      <line
                        x1={stripPadL}
                        x2={stripW - stripPadR}
                        y1={y}
                        y2={y}
                        stroke={ratio === 1.0 ? '#64748b' : '#cbd5e1'}
                        strokeDasharray={ratio === 1.0 ? undefined : '4 4'}
                        strokeWidth={ratio === 1.0 ? 1.4 : 1}
                      />
                      <text
                        x={stripPadL - 6}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="10"
                        fill="#64748b"
                        style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                      >
                        {ratio.toFixed(1)}×
                      </text>
                    </g>
                  );
                })}

                {/* Equal-temperament semitone bars */}
                {semitoneStrip.map((point, idx) => {
                  const xCenter = stripPadL + (idx + 0.5) * barSlotW;
                  const yTop =
                    stripPadT + (1 - (point.ratio - 0.35) / (2.15 - 0.35)) * stripPlotH;
                  const yBase = stripPadT + stripPlotH;
                  const barH = Math.max(4, yBase - yTop);
                  const isActive = Math.abs(point.semitone - derived.semitones) <= 0.5;
                  const isZero = point.semitone === 0;
                  const fill = isActive ? '#2563eb' : isZero ? '#0ea5e9' : '#94a3b8';
                  const showLabel = semitoneTickLabels.includes(point.semitone);

                  return (
                    <g key={point.semitone}>
                      <rect
                        x={xCenter - barW / 2}
                        y={yTop}
                        width={barW}
                        height={barH}
                        rx="3"
                        fill={fill}
                        fillOpacity={isActive ? 0.95 : isZero ? 0.72 : 0.4}
                      />
                      {showLabel && (
                        <text
                          x={xCenter}
                          y={stripH - 10}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight={isActive || isZero ? '700' : '400'}
                          fill={isActive ? '#1d4ed8' : '#475569'}
                          style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                        >
                          {point.semitone > 0 ? `+${point.semitone}` : `${point.semitone}`}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Active shift needle & marker */}
                <line
                  x1={activeNeedleX}
                  x2={activeNeedleX}
                  y1={stripPadT}
                  y2={stripPadT + stripPlotH}
                  stroke="#1d4ed8"
                  strokeWidth="2"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={activeNeedleX}
                  cy={activeRatioY}
                  r="5.5"
                  fill="#2563eb"
                  stroke="#ffffff"
                  strokeWidth="2"
                />
              </svg>
            </div>
          </section>

          {/* Before vs After Comparison Waveform SVG */}
          <section className="panel stack">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
              <IconWaveSine size={19} aria-hidden="true" />
              {ui.waveformHeading}
            </h2>
            <p className="meta" style={{ margin: 0 }}>
              {ui.waveformSubtitle}
            </p>
            <div style={{ width: '100%', overflowX: 'auto' }}>
              <svg
                viewBox={`0 0 ${waveW} ${waveH}`}
                role="img"
                aria-label={ui.waveformAria}
                style={{ width: '100%', maxWidth: `${waveW}px`, height: 'auto', display: 'block', direction: 'ltr' }}
              >
                {/* Original track lane */}
                <rect x={wavePadL} y={14} width={waveMaxW} height={90} rx="8" fill="#f1f5f9" />
                <text x={wavePadL + 10} y={30} fontSize="11" fontWeight="600" fill="#475569">
                  {ui.originalWaveLabel}
                </text>
                <text
                  x={wavePadL + waveMaxW - 10}
                  y={30}
                  textAnchor="end"
                  fontSize="11"
                  fill="#475569"
                  style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                >
                  {formatDurationSec(sourceDurationSec)}
                </text>
                <line
                  x1={wavePadL}
                  x2={wavePadL + origWaveW}
                  y1={60}
                  y2={60}
                  stroke="#94a3b8"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                {origWavePath && <path d={origWavePath} fill="#64748b" fillOpacity="0.58" />}

                {/* Processed track lane */}
                <rect x={wavePadL} y={116} width={waveMaxW} height={90} rx="8" fill="#eff6ff" />
                <text x={wavePadL + 10} y={132} fontSize="11" fontWeight="600" fill="#1d4ed8">
                  {ui.processedWaveLabel}
                </text>
                <text
                  x={wavePadL + waveMaxW - 10}
                  y={132}
                  textAnchor="end"
                  fontSize="11"
                  fill="#1d4ed8"
                  style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                >
                  {formatDurationSec(derived.outputDurationSec)}
                </text>
                <line
                  x1={wavePadL}
                  x2={wavePadL + procWaveW}
                  y1={162}
                  y2={162}
                  stroke="#60a5fa"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                {procWavePath && <path d={procWavePath} fill="#2563eb" fillOpacity="0.72" />}
              </svg>
            </div>
          </section>

          {/* Metrics comparison table */}
          <section className="panel stack">
            <h2 style={{ margin: 0 }}>{ui.metricsHeading}</h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colMetric}</th>
                    <th>{ui.colBefore}</th>
                    <th>{ui.colAfter}</th>
                    <th>{ui.colDelta}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{ui.metricDuration}</td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {before ? formatDurationSec(before.durationSec) : '--'}
                    </td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {after ? formatDurationSec(after.durationSec) : '--'}
                    </td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {before && after
                        ? `${fmtSigned(lang, after.durationSec - before.durationSec, 2)} ${ui.unitSec}`
                        : '--'}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.metricFrames}</td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {before ? `${formatNumber(lang, before.frameCount)} ${ui.unitFrames}` : '--'}
                    </td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {after ? `${formatNumber(lang, after.frameCount)} ${ui.unitFrames}` : '--'}
                    </td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {before && after
                        ? `${after.frameCount - before.frameCount >= 0 ? '+' : ''}${formatNumber(lang, after.frameCount - before.frameCount)}`
                        : '--'}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.metricPeak}</td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {before ? `${fmtFixed(lang, before.peakDbfs, 2)} ${ui.unitDbfs}` : '--'}
                    </td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {after ? `${fmtFixed(lang, after.peakDbfs, 2)} ${ui.unitDbfs}` : '--'}
                    </td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {before && after
                        ? `${fmtSigned(lang, after.peakDbfs - before.peakDbfs, 2)} ${ui.unitDb}`
                        : '--'}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.metricRms}</td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {before ? `${fmtFixed(lang, before.rmsDbfs, 2)} ${ui.unitDbfs}` : '--'}
                    </td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {after ? `${fmtFixed(lang, after.rmsDbfs, 2)} ${ui.unitDbfs}` : '--'}
                    </td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {before && after
                        ? `${fmtSigned(lang, after.rmsDbfs - before.rmsDbfs, 2)} ${ui.unitDb}`
                        : '--'}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.metricClipped}</td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {before ? formatNumber(lang, before.clippedSamples) : '--'}
                    </td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {after ? formatNumber(lang, after.clippedSamples) : '--'}
                    </td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {before && after
                        ? formatNumber(lang, after.clippedSamples - before.clippedSamples)
                        : '--'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
