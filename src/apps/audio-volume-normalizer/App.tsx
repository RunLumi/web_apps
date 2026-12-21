import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCheck,
  IconCircleCheck,
  IconDownload,
  IconInfoCircle,
  IconMusic,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconSparkles,
  IconUpload,
  IconVolume,
  IconVolumeOff,
  IconWaveSine,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_WAVEFORM_BUCKETS,
  DEMO_DURATION_SEC,
  DEMO_SAMPLE_RATE,
  MAX_FADE_SEC,
  MAX_FILE_BYTES,
  MAX_LIMITER_CEILING_DB,
  MAX_MANUAL_GAIN_DB,
  MAX_PEAK_TARGET_DB,
  MAX_RMS_TARGET_DB,
  MIN_FADE_SEC,
  MIN_LIMITER_CEILING_DB,
  MIN_MANUAL_GAIN_DB,
  MIN_PEAK_TARGET_DB,
  MIN_RMS_TARGET_DB,
  PEAK_PRESETS_DB,
  RMS_PRESETS_DB,
  clamp,
  createDefaultConfig,
  dbToLinear,
  encodeWavPcm,
  formatDurationSec,
  generateQuietDemoClip,
  parseWavHeader,
  processAudio,
  validateProcessConfig,
  type BitDepth,
  type ProcessConfig,
  type ProcessingMode,
  type ValidationErrorCode,
  type WaveformBucket,
} from './audioNorm';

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
  const formatted = fmtFixed(lang, Math.abs(value), digits);
  if (value > 0.00005) return `+${formatted}`;
  if (value < -0.00005) return `-${formatted}`;
  return formatted;
}

function validationErrorText(code: ValidationErrorCode, ui: Record<string, string>): string {
  if (code === 'invalid_peak_target') return ui.errInvalidPeak;
  if (code === 'invalid_rms_target') return ui.errInvalidRms;
  if (code === 'invalid_manual_gain') return ui.errInvalidGain;
  if (code === 'invalid_limiter_ceiling') return ui.errInvalidCeiling;
  if (code === 'invalid_fade_in') return ui.errInvalidFadeIn;
  if (code === 'invalid_fade_out') return ui.errInvalidFadeOut;
  return ui.errGeneric;
}

function slugifyFileName(name: string): string {
  const base = name.replace(/\.[^.]+$/, '');
  const cleaned = base
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'normalized-audio';
}

function buildEnvelopePath(
  buckets: readonly WaveformBucket[],
  width: number,
  height: number,
  padX: number,
  padY: number,
): string {
  if (buckets.length === 0) return '';
  const plotW = Math.max(1, width - padX * 2);
  const centerY = height / 2;
  const maxHalfH = Math.max(1, centerY - padY);
  const stepX = buckets.length > 1 ? plotW / (buckets.length - 1) : plotW;

  const upper: string[] = [];
  const lower: string[] = [];

  for (let i = 0; i < buckets.length; i++) {
    const x = padX + i * stepX;
    const clampedMax = clamp(buckets[i].max, -1, 1);
    const clampedMin = clamp(buckets[i].min, -1, 1);
    const yTop = centerY - clampedMax * maxHalfH;
    const yBot = centerY - clampedMin * maxHalfH;
    upper.push(`${x.toFixed(1)},${yTop.toFixed(1)}`);
    lower.push(`${x.toFixed(1)},${yBot.toFixed(1)}`);
  }

  lower.reverse();
  return `M${upper.join('L')}L${lower.join('L')}Z`;
}

export default function App({ lang, ui }: AppProps) {
  const textDir = getLocale(lang).dir;
  const [source, setSource] = useState<AudioSourceData>(() => {
    const demo = generateQuietDemoClip(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
    return {
      kind: 'demo',
      name: ui.demoClipName,
      channels: demo.channels,
      sampleRate: demo.sampleRate,
    };
  });
  const [config, setConfig] = useState<ProcessConfig>(() => createDefaultConfig());
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isDecoding, setIsDecoding] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [playingTarget, setPlayingTarget] = useState<PlaybackTarget>('none');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeSourceNodeRef = useRef<AudioBufferSourceNode | null>(null);

  const validation = useMemo(() => validateProcessConfig(config), [config]);

  const processed = useMemo(() => {
    if (!validation.ok) return null;
    try {
      return processAudio(source.channels, source.sampleRate, config, DEFAULT_WAVEFORM_BUCKETS);
    } catch {
      return null;
    }
  }, [config, source.channels, source.sampleRate, validation.ok]);

  const stopPlayback = useCallback(() => {
    if (activeSourceNodeRef.current) {
      try {
        activeSourceNodeRef.current.onended = null;
        activeSourceNodeRef.current.stop();
        activeSourceNodeRef.current.disconnect();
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

  // Stop live playback if user loads a new clip or changes DSP settings
  useEffect(() => {
    stopPlayback();
  }, [source, config, stopPlayback]);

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
    if (!Ctor) return null;
    try {
      const ctx = new Ctor();
      audioCtxRef.current = ctx;
      return ctx;
    } catch {
      return null;
    }
  }, []);

  const startPlayback = useCallback(
    (target: 'original' | 'processed') => {
      if (playingTarget === target) {
        stopPlayback();
        return;
      }
      stopPlayback();
      setErrorMsg('');

      const channels = target === 'original' ? source.channels : processed?.channels;
      if (!channels || channels.length === 0 || channels[0].length === 0) return;

      const ctx = ensureAudioContext();
      if (!ctx) {
        setErrorMsg(ui.audioUnsupportedError);
        return;
      }

      try {
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const frameCount = channels[0].length;
        const buffer = ctx.createBuffer(channels.length, frameCount, source.sampleRate);
        for (let c = 0; c < channels.length; c++) {
          const chData = new Float32Array(channels[c]);
          buffer.copyToChannel(chData, c);
        }
        const node = ctx.createBufferSource();
        node.buffer = buffer;
        node.connect(ctx.destination);
        node.onended = () => {
          if (activeSourceNodeRef.current === node) {
            setPlayingTarget('none');
            activeSourceNodeRef.current = null;
          }
        };
        activeSourceNodeRef.current = node;
        setPlayingTarget(target);
        node.start(0);
      } catch {
        setPlayingTarget('none');
        setErrorMsg(ui.audioUnsupportedError);
      }
    },
    [ensureAudioContext, playingTarget, processed, source.channels, source.sampleRate, stopPlayback, ui.audioUnsupportedError],
  );

  const handleLoadDemo = () => {
    stopPlayback();
    setErrorMsg('');
    setStatusMsg('');
    const demo = generateQuietDemoClip(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
    setSource({
      kind: 'demo',
      name: ui.demoClipName,
      channels: demo.channels,
      sampleRate: demo.sampleRate,
    });
  };

  const decodeAudioFile = useCallback(
    async (file: File) => {
      stopPlayback();
      setErrorMsg('');
      setStatusMsg('');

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
      try {
        const arrayBuffer = await file.arrayBuffer();
        const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
        const channels: Float32Array[] = [];
        for (let c = 0; c < audioBuffer.numberOfChannels; c++) {
          channels.push(new Float32Array(audioBuffer.getChannelData(c)));
        }
        if (channels.length === 0 || channels[0].length === 0) {
          setErrorMsg(ui.decodeError);
          return;
        }
        setSource({
          kind: 'file',
          name: file.name,
          channels,
          sampleRate: audioBuffer.sampleRate,
        });
      } catch {
        setErrorMsg(ui.decodeError);
      } finally {
        setIsDecoding(false);
      }
    },
    [ensureAudioContext, stopPlayback, ui.audioUnsupportedError, ui.decodeError, ui.fileTooLargeError],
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

  const handleDownloadWav = () => {
    if (!processed) return;
    try {
      const wavBytes = encodeWavPcm(
        processed.channels,
        processed.sampleRate,
        config.bitDepth,
        config.ditherEnabled && config.bitDepth === 16,
      );
      const header = parseWavHeader(wavBytes);
      const safeBytes = new Uint8Array(wavBytes);
      const blob = new Blob([safeBytes], { type: 'audio/wav' });
      const fileName = `${slugifyFileName(source.name)}-${config.bitDepth}bit.wav`;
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

  const handleReset = () => {
    setConfig(createDefaultConfig());
    setErrorMsg('');
    setStatusMsg('');
  };

  const svgW = 800;
  const svgH = 220;
  const padX = 18;
  const padY = 18;
  const centerY = svgH / 2;
  const maxHalfH = centerY - padY;

  const beforePath = useMemo(
    () => (processed ? buildEnvelopePath(processed.beforeWaveform, svgW, svgH, padX, padY) : ''),
    [processed],
  );
  const afterPath = useMemo(
    () => (processed ? buildEnvelopePath(processed.afterWaveform, svgW, svgH, padX, padY) : ''),
    [processed],
  );

  const clippingDots = useMemo(() => {
    if (!processed) return [];
    const dots: { x: number; y: number }[] = [];
    const buckets = processed.afterWaveform;
    const plotW = Math.max(1, svgW - padX * 2);
    const stepX = buckets.length > 1 ? plotW / (buckets.length - 1) : plotW;
    for (let i = 0; i < buckets.length; i++) {
      const b = buckets[i];
      if (!b.clipped) continue;
      const x = padX + i * stepX;
      const y = b.max >= Math.abs(b.min) ? padY : svgH - padY;
      dots.push({ x, y });
    }
    return dots;
  }, [processed]);

  const ceilingDb = config.limiterEnabled
    ? config.limiterCeilingDb
    : config.mode === 'peak'
      ? config.peakTargetDb
      : null;
  const ceilingOffsetY = ceilingDb !== null ? clamp(dbToLinear(ceilingDb), 0, 1) * maxHalfH : null;

  const before = processed?.beforeMetrics;
  const after = processed?.afterMetrics;

  const channelLabel =
    source.channels.length === 1
      ? ui.unitMono
      : source.channels.length === 2
        ? ui.unitStereo
        : `${formatNumber(lang, source.channels.length)} ${ui.unitChannelsSuffix}`;

  const gainDescriptor =
    !processed || Math.abs(processed.appliedGainDb) < 0.05
      ? ui.gainUnityWord
      : processed.appliedGainDb > 0
        ? ui.gainBoostWord
        : ui.gainCutWord;

  const modes: { id: ProcessingMode; label: string; desc: string }[] = [
    { id: 'peak', label: ui.modePeak, desc: ui.modePeakDesc },
    { id: 'rms', label: ui.modeRms, desc: ui.modeRmsDesc },
    { id: 'gain', label: ui.modeGain, desc: ui.modeGainDesc },
  ];

  const activeError = !validation.ok ? validationErrorText(validation.error, ui) : errorMsg;

  return (
    <div className="stack" dir={textDir}>
      {/* Top KPI summary bar */}
      <div className="panel row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {after ? formatDurationSec(after.durationSec) : '--:--.-'}
          </strong>
          <span>{ui.statDuration}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {fmtFixed(lang, source.sampleRate / 1000, 1)} {ui.unitKhz}
          </strong>
          <span>{ui.statSampleRate}</span>
        </div>
        <div className="stat">
          <strong>{channelLabel}</strong>
          <span>{ui.statChannels}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {processed ? `${fmtSigned(lang, processed.appliedGainDb, 2)} ${ui.unitDb}` : '--'}
          </strong>
          <span>
            {ui.statAppliedGain} ({gainDescriptor})
          </span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {after ? `${fmtFixed(lang, after.peakDbfs, 2)} ${ui.unitDbfs}` : '--'}
          </strong>
          <span>{ui.statPeakAfter}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {after ? `${fmtFixed(lang, after.rmsDbfs, 2)} ${ui.unitDbfs}` : '--'}
          </strong>
          <span>{ui.statRmsAfter}</span>
        </div>
        <div className="stat">
          <strong
            style={{
              direction: 'ltr',
              fontVariantNumeric: 'tabular-nums',
              color: after && after.clippedSamples > 0 ? '#dc2626' : undefined,
            }}
          >
            {after ? formatNumber(lang, after.clippedSamples) : '0'}
          </strong>
          <span>{ui.statClipped}</span>
        </div>
      </div>

      {/* Main split layout: Controls & Source | Waveform, A/B Playback & Metrics */}
      <div className="split">
        {/* Left column: Audio source + DSP Controls */}
        <div className="stack">
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconMusic size={18} aria-hidden="true" />
                {ui.sourceHeading}
              </strong>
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
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              style={{
                border: `2px dashed ${isDragOver ? 'var(--accent, #0ea5e9)' : 'var(--line, #cbd5e1)'}`,
                borderRadius: '0.75rem',
                padding: '1rem',
                textAlign: 'center',
                cursor: 'pointer',
                background: isDragOver ? 'rgba(14, 165, 233, 0.08)' : 'transparent',
                transition: 'border-color 0.15s ease, background-color 0.15s ease',
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              <div className="stack" style={{ alignItems: 'center', gap: '0.4rem' }}>
                <IconUpload size={22} aria-hidden="true" />
                <span style={{ fontWeight: 600 }}>{isDecoding ? ui.decodingStatus : ui.dropHint}</span>
              </div>
            </div>

            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={isDecoding}
              >
                <IconUpload size={17} aria-hidden="true" />
                {ui.chooseFileBtn}
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleLoadDemo}
                disabled={isDecoding}
              >
                <IconSparkles size={17} aria-hidden="true" />
                {ui.generateDemoBtn}
              </button>
            </div>

            <div
              className="row"
              style={{
                flexWrap: 'wrap',
                gap: '0.5rem',
                paddingTop: '0.4rem',
                borderTop: '1px solid var(--line, #e2e8f0)',
              }}
            >
              <span className="meta">
                {ui.activeSourceLabel}{' '}
                <strong style={{ color: 'var(--fg, inherit)' }}>{source.name}</strong>
              </span>
              <span className="meta">
                {source.kind === 'demo' ? ui.demoSourceBadge : ui.fileSourceBadge}
              </span>
            </div>
          </section>

          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconAdjustments size={18} aria-hidden="true" />
                {ui.controlsHeading}
              </strong>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRefresh size={16} aria-hidden="true" />
                {ui.resetBtn}
              </button>
            </div>

            {/* Processing mode selector */}
            <div className="stack" style={{ gap: '0.45rem' }}>
              <span className="meta">{ui.modeLabel}</span>
              <div className="actions" role="radiogroup" aria-label={ui.modeLabel}>
                {modes.map((m) => {
                  const active = config.mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={active ? 'btn primary' : 'btn'}
                      onClick={() => setConfig((prev) => ({ ...prev, mode: m.id }))}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {modes.find((m) => m.id === config.mode)?.desc}
              </p>
            </div>

            {/* Mode-specific target slider + presets */}
            {config.mode === 'peak' && (
              <div className="stack" style={{ gap: '0.5rem' }}>
                <Range
                  label={ui.peakTargetLabel}
                  value={config.peakTargetDb}
                  min={MIN_PEAK_TARGET_DB}
                  max={MAX_PEAK_TARGET_DB}
                  step={0.1}
                  unit={` ${ui.unitDbfs}`}
                  onChange={(val) => setConfig((prev) => ({ ...prev, peakTargetDb: val }))}
                />
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem', justifyContent: 'flex-start' }}>
                  <span className="meta">{ui.presetLabel}:</span>
                  {PEAK_PRESETS_DB.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={Math.abs(config.peakTargetDb - preset) < 0.05 ? 'btn primary' : 'btn'}
                      style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                      onClick={() => setConfig((prev) => ({ ...prev, peakTargetDb: preset }))}
                    >
                      {fmtFixed(lang, preset, 1)} {ui.unitDbfs}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {config.mode === 'rms' && (
              <div className="stack" style={{ gap: '0.5rem' }}>
                <Range
                  label={ui.rmsTargetLabel}
                  value={config.rmsTargetDb}
                  min={MIN_RMS_TARGET_DB}
                  max={MAX_RMS_TARGET_DB}
                  step={0.5}
                  unit={` ${ui.unitDbfs}`}
                  onChange={(val) => setConfig((prev) => ({ ...prev, rmsTargetDb: val }))}
                />
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem', justifyContent: 'flex-start' }}>
                  <span className="meta">{ui.presetLabel}:</span>
                  {RMS_PRESETS_DB.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={Math.abs(config.rmsTargetDb - preset) < 0.05 ? 'btn primary' : 'btn'}
                      style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                      onClick={() => setConfig((prev) => ({ ...prev, rmsTargetDb: preset }))}
                    >
                      {fmtFixed(lang, preset, 0)} {ui.unitDbfs}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {config.mode === 'gain' && (
              <div className="stack" style={{ gap: '0.5rem' }}>
                <Range
                  label={ui.manualGainLabel}
                  value={config.manualGainDb}
                  min={MIN_MANUAL_GAIN_DB}
                  max={MAX_MANUAL_GAIN_DB}
                  step={0.5}
                  unit={` ${ui.unitDb}`}
                  onChange={(val) => setConfig((prev) => ({ ...prev, manualGainDb: val }))}
                />
              </div>
            )}

            {/* DC Offset Removal & Soft-Knee Limiter */}
            <div
              className="stack"
              style={{
                gap: '0.65rem',
                paddingTop: '0.75rem',
                borderTop: '1px solid var(--line, #e2e8f0)',
              }}
            >
              <strong>{ui.safetyHeading}</strong>

              <label className="stack" style={{ gap: '0.2rem', cursor: 'pointer' }}>
                <span className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={config.removeDc}
                    onChange={(e) => setConfig((prev) => ({ ...prev, removeDc: e.target.checked }))}
                  />
                  <span>{ui.removeDcLabel}</span>
                </span>
                <span className="meta">{ui.removeDcHint}</span>
              </label>

              <label className="stack" style={{ gap: '0.2rem', cursor: 'pointer' }}>
                <span className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={config.limiterEnabled}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, limiterEnabled: e.target.checked }))
                    }
                  />
                  <span>{ui.limiterLabel}</span>
                </span>
                <span className="meta">{ui.limiterHint}</span>
              </label>

              {config.limiterEnabled && (
                <Range
                  label={ui.limiterCeilingLabel}
                  value={config.limiterCeilingDb}
                  min={MIN_LIMITER_CEILING_DB}
                  max={MAX_LIMITER_CEILING_DB}
                  step={0.1}
                  unit={` ${ui.unitDbfs}`}
                  onChange={(val) => setConfig((prev) => ({ ...prev, limiterCeilingDb: val }))}
                />
              )}

              {processed && config.limiterEnabled && (
                <p className="meta" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <IconInfoCircle size={15} aria-hidden="true" />
                  {processed.limiterEngagedSamples > 0
                    ? ui.limiterEngagedNote.replace(
                        '{count}',
                        formatNumber(lang, processed.limiterEngagedSamples),
                      )
                    : ui.noLimiterEngagedNote}
                </p>
              )}
            </div>

            {/* Fades */}
            <div
              className="stack"
              style={{
                gap: '0.5rem',
                paddingTop: '0.75rem',
                borderTop: '1px solid var(--line, #e2e8f0)',
              }}
            >
              <strong>{ui.fadesHeading}</strong>
              <div className="pair">
                <Range
                  label={ui.fadeInLabel}
                  value={config.fadeInSec}
                  min={MIN_FADE_SEC}
                  max={MAX_FADE_SEC}
                  step={0.1}
                  unit={` ${ui.unitSec}`}
                  onChange={(val) => setConfig((prev) => ({ ...prev, fadeInSec: val }))}
                />
                <Range
                  label={ui.fadeOutLabel}
                  value={config.fadeOutSec}
                  min={MIN_FADE_SEC}
                  max={MAX_FADE_SEC}
                  step={0.1}
                  unit={` ${ui.unitSec}`}
                  onChange={(val) => setConfig((prev) => ({ ...prev, fadeOutSec: val }))}
                />
              </div>
            </div>

            {/* WAV export format */}
            <div
              className="stack"
              style={{
                gap: '0.5rem',
                paddingTop: '0.75rem',
                borderTop: '1px solid var(--line, #e2e8f0)',
              }}
            >
              <strong>{ui.exportFormatHeading}</strong>
              <div className="actions" role="radiogroup" aria-label={ui.bitDepthLabel}>
                {([16, 24] as const).map((depth: BitDepth) => (
                  <button
                    key={depth}
                    type="button"
                    role="radio"
                    aria-checked={config.bitDepth === depth}
                    className={config.bitDepth === depth ? 'btn primary' : 'btn'}
                    onClick={() => setConfig((prev) => ({ ...prev, bitDepth: depth }))}
                  >
                    {depth === 16 ? ui.bitDepth16 : ui.bitDepth24}
                  </button>
                ))}
              </div>
              {config.bitDepth === 16 && (
                <label className="stack" style={{ gap: '0.2rem', cursor: 'pointer' }}>
                  <span className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                    <input
                      type="checkbox"
                      checked={config.ditherEnabled}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, ditherEnabled: e.target.checked }))
                      }
                    />
                    <span>{ui.ditherLabel}</span>
                  </span>
                  <span className="meta">{ui.ditherHint}</span>
                </label>
              )}
            </div>
          </section>
        </div>

        {/* Right column: Waveform SVG, A/B Playback, Export & Metrics */}
        <div className="stack">
          {activeError && (
            <div className="panel row" role="alert" style={{ gap: '0.5rem', justifyContent: 'flex-start', color: '#b91c1c' }}>
              <IconAlertTriangle size={18} aria-hidden="true" />
              <span>{activeError}</span>
            </div>
          )}

          {after && after.clippedSamples > 0 && (
            <div
              className="panel row"
              role="alert"
              style={{
                gap: '0.5rem',
                justifyContent: 'flex-start',
                borderColor: '#ef4444',
                color: '#b91c1c',
              }}
            >
              <IconAlertTriangle size={18} aria-hidden="true" />
              <span>
                {ui.clippingWarning.replace('{count}', formatNumber(lang, after.clippedSamples))}
              </span>
            </div>
          )}

          {/* Dual Overlaid Waveform SVG */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconWaveSine size={18} aria-hidden="true" />
                {ui.waveformHeading}
              </strong>
              <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {ceilingDb !== null ? `${ui.ceilingLabel}: ${fmtFixed(lang, ceilingDb, 1)} ${ui.unitDbfs}` : ''}
              </span>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.waveformSubtitle}
            </p>

            <div style={{ width: '100%', overflow: 'hidden', borderRadius: '0.6rem', background: 'rgba(15, 23, 42, 0.04)' }}>
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                role="img"
                aria-label={ui.waveformAria}
                style={{ display: 'block', width: '100%', height: 'auto' }}
              >
                {/* Full-scale 0 dBFS top/bottom rails */}
                <line
                  x1={padX}
                  y1={padY}
                  x2={svgW - padX}
                  y2={padY}
                  stroke="rgba(148, 163, 184, 0.35)"
                  strokeWidth={1}
                />
                <line
                  x1={padX}
                  y1={svgH - padY}
                  x2={svgW - padX}
                  y2={svgH - padY}
                  stroke="rgba(148, 163, 184, 0.35)"
                  strokeWidth={1}
                />
                {/* -6 dBFS half-amplitude guides */}
                <line
                  x1={padX}
                  y1={centerY - maxHalfH * 0.5}
                  x2={svgW - padX}
                  y2={centerY - maxHalfH * 0.5}
                  stroke="rgba(148, 163, 184, 0.2)"
                  strokeWidth={1}
                  strokeDasharray="4 4"
                />
                <line
                  x1={padX}
                  y1={centerY + maxHalfH * 0.5}
                  x2={svgW - padX}
                  y2={centerY + maxHalfH * 0.5}
                  stroke="rgba(148, 163, 184, 0.2)"
                  strokeWidth={1}
                  strokeDasharray="4 4"
                />
                {/* Zero crossing center line */}
                <line
                  x1={padX}
                  y1={centerY}
                  x2={svgW - padX}
                  y2={centerY}
                  stroke="rgba(148, 163, 184, 0.45)"
                  strokeWidth={1}
                />

                {/* Processed waveform (behind or semi-transparent vivid accent) */}
                {afterPath && (
                  <path
                    d={afterPath}
                    fill="rgba(14, 165, 233, 0.35)"
                    stroke="#0284c7"
                    strokeWidth={1.25}
                    strokeLinejoin="round"
                  />
                )}

                {/* Original waveform (muted slate overlay) */}
                {beforePath && (
                  <path
                    d={beforePath}
                    fill="rgba(100, 116, 139, 0.42)"
                    stroke="#64748b"
                    strokeWidth={1}
                    strokeLinejoin="round"
                  />
                )}

                {/* Ceiling / target dashed guidelines */}
                {ceilingOffsetY !== null && (
                  <>
                    <line
                      x1={padX}
                      y1={centerY - ceilingOffsetY}
                      x2={svgW - padX}
                      y2={centerY - ceilingOffsetY}
                      stroke="#f59e0b"
                      strokeWidth={1.5}
                      strokeDasharray="6 4"
                    />
                    <line
                      x1={padX}
                      y1={centerY + ceilingOffsetY}
                      x2={svgW - padX}
                      y2={centerY + ceilingOffsetY}
                      stroke="#f59e0b"
                      strokeWidth={1.5}
                      strokeDasharray="6 4"
                    />
                  </>
                )}

                {/* Red clipping indicator dots */}
                {clippingDots.map((dot, idx) => (
                  <circle
                    key={idx}
                    cx={dot.x}
                    cy={dot.y}
                    r={3.2}
                    fill="#ef4444"
                    stroke="#ffffff"
                    strokeWidth={0.8}
                  />
                ))}
              </svg>
            </div>

            {/* Chart legend */}
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.9rem', justifyContent: 'flex-start' }}>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span
                  aria-hidden="true"
                  style={{ width: 12, height: 12, borderRadius: 3, background: '#64748b', display: 'inline-block' }}
                />
                {ui.legendOriginal}
              </span>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span
                  aria-hidden="true"
                  style={{ width: 12, height: 12, borderRadius: 3, background: '#0284c7', display: 'inline-block' }}
                />
                {ui.legendProcessed}
              </span>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span
                  aria-hidden="true"
                  style={{ width: 14, height: 2, background: '#f59e0b', display: 'inline-block' }}
                />
                {ui.legendCeiling}
              </span>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span
                  aria-hidden="true"
                  style={{ width: 8, height: 8, borderRadius: '50%', background: '#ef4444', display: 'inline-block' }}
                />
                {ui.legendClipping}
              </span>
            </div>
          </section>

          {/* A/B Playback & Download WAV */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconArrowsExchange size={18} aria-hidden="true" />
                {ui.playbackHeading}
              </strong>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <IconCheck size={15} aria-hidden="true" />
                {ui.wavHeaderVerified}
              </span>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.abHint}
            </p>

            <div className="actions">
              <button
                type="button"
                className={playingTarget === 'original' ? 'btn primary' : 'btn'}
                onClick={() => startPlayback('original')}
                disabled={!processed}
              >
                {playingTarget === 'original' ? (
                  <IconVolumeOff size={17} aria-hidden="true" />
                ) : (
                  <IconPlayerPlay size={17} aria-hidden="true" />
                )}
                {playingTarget === 'original' ? ui.stopBtn : ui.playOriginalBtn}
              </button>

              <button
                type="button"
                className={playingTarget === 'processed' ? 'btn primary' : 'btn'}
                onClick={() => startPlayback('processed')}
                disabled={!processed}
              >
                {playingTarget === 'processed' ? (
                  <IconPlayerStop size={17} aria-hidden="true" />
                ) : (
                  <IconVolume size={17} aria-hidden="true" />
                )}
                {playingTarget === 'processed' ? ui.stopBtn : ui.playProcessedBtn}
              </button>

              <button
                type="button"
                className="btn primary"
                onClick={handleDownloadWav}
                disabled={!processed}
              >
                <IconDownload size={17} aria-hidden="true" />
                {ui.downloadWavBtn}
              </button>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span className="meta">
                {playingTarget === 'original'
                  ? ui.playingOriginalStatus
                  : playingTarget === 'processed'
                    ? ui.playingProcessedStatus
                    : ui.exportInfoHint}
              </span>
              {processed && (
                <code
                  className="output"
                  dir="ltr"
                  style={{ fontSize: '0.82rem', padding: '0.15rem 0.45rem' }}
                >
                  {config.bitDepth}-bit · {fmtFixed(lang, processed.sampleRate / 1000, 1)} {ui.unitKhz} ·{' '}
                  {formatBytes(lang, processed.estimatedWavBytes)} ({formatNumber(lang, processed.estimatedWavBytes)}{' '}
                  {ui.unitBytes})
                </code>
              )}
            </div>

            {statusMsg && (
              <p
                role="status"
                aria-live="polite"
                className="meta"
                style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#047857' }}
              >
                <IconCircleCheck size={15} aria-hidden="true" />
                {statusMsg}
              </p>
            )}
          </section>

          {/* Before vs After DSP Metrics Table */}
          {before && after && (
            <section className="panel stack">
              <strong>{ui.metricsHeading}</strong>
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
                      <td>{ui.metricPeak}</td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtFixed(lang, before.peakDbfs, 2)} {ui.unitDbfs}{' '}
                        <span className="meta">({ui.linearPrefix} {fmtFixed(lang, before.peakLinear, 4)})</span>
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        <strong>{fmtFixed(lang, after.peakDbfs, 2)} {ui.unitDbfs}</strong>{' '}
                        <span className="meta">({ui.linearPrefix} {fmtFixed(lang, after.peakLinear, 4)})</span>
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtSigned(lang, after.peakDbfs - before.peakDbfs, 2)} {ui.unitDb}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.metricRms}</td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtFixed(lang, before.rmsDbfs, 2)} {ui.unitDbfs}{' '}
                        <span className="meta">({ui.linearPrefix} {fmtFixed(lang, before.rmsLinear, 4)})</span>
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        <strong>{fmtFixed(lang, after.rmsDbfs, 2)} {ui.unitDbfs}</strong>{' '}
                        <span className="meta">({ui.linearPrefix} {fmtFixed(lang, after.rmsLinear, 4)})</span>
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtSigned(lang, after.rmsDbfs - before.rmsDbfs, 2)} {ui.unitDb}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.metricCrest}</td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtFixed(lang, before.crestFactorDb, 2)} {ui.unitDb}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtFixed(lang, after.crestFactorDb, 2)} {ui.unitDb}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtSigned(lang, after.crestFactorDb - before.crestFactorDb, 2)} {ui.unitDb}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.metricDynamicRange}</td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtFixed(lang, before.dynamicRangeDb, 2)} {ui.unitDb}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtFixed(lang, after.dynamicRangeDb, 2)} {ui.unitDb}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtSigned(lang, after.dynamicRangeDb - before.dynamicRangeDb, 2)} {ui.unitDb}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.metricDcOffset}</td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtSigned(lang, before.dcOffset, 4)}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtSigned(lang, after.dcOffset, 4)}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtSigned(lang, after.dcOffset - before.dcOffset, 4)}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.metricClipped}</td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(lang, before.clippedSamples)} {ui.unitSamples}
                      </td>
                      <td
                        style={{
                          direction: 'ltr',
                          fontVariantNumeric: 'tabular-nums',
                          color: after.clippedSamples > 0 ? '#dc2626' : undefined,
                          fontWeight: after.clippedSamples > 0 ? 700 : undefined,
                        }}
                      >
                        {formatNumber(lang, after.clippedSamples)} {ui.unitSamples}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {after.clippedSamples - before.clippedSamples > 0
                          ? `+${formatNumber(lang, after.clippedSamples - before.clippedSamples)}`
                          : formatNumber(lang, after.clippedSamples - before.clippedSamples)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
