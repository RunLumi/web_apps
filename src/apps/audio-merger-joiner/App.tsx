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
  IconArrowDown,
  IconArrowUp,
  IconArrowsShuffle,
  IconCircleCheck,
  IconDownload,
  IconInfoCircle,
  IconMusic,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconUpload,
  IconWaveSine,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ALLOWED_BIT_DEPTHS,
  ALLOWED_CHANNEL_MODES,
  ALLOWED_SAMPLE_RATES,
  ALLOWED_TRANSITION_MODES,
  DEFAULT_MASTER_WAVEFORM_BUCKETS,
  DEFAULT_TRACK_WAVEFORM_BUCKETS,
  MAX_CROSSFADE_SEC,
  MAX_FILE_BYTES,
  MAX_GAIN_DB,
  MAX_GAP_SEC,
  MAX_TRACKS,
  MIN_CROSSFADE_SEC,
  MIN_GAIN_DB,
  MIN_GAP_SEC,
  clamp,
  createDefaultMergeConfig,
  encodeWavPcm,
  formatDurationSec,
  generateDemoStems,
  mergeAudioTracks,
  moveTrack,
  parseWavHeader,
  reverseTrackList,
  validateMergeConfig,
  type AudioTrackInput,
  type BitDepth,
  type ChannelMode,
  type MergeConfig,
  type SampleRateOption,
  type TransitionMode,
  type ValidationErrorCode,
  type WaveformBucket,
} from './mergeDsp';

type AudioWindow = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

const TRACK_COLORS: readonly string[] = [
  '#0284c7',
  '#8b5cf6',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#06b6d4',
];

function fmtFixed(lang: AppProps['lang'], value: number, digits = 2): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtSigned(lang: AppProps['lang'], value: number, digits = 1): string {
  const formatted = fmtFixed(lang, Math.abs(value), digits);
  if (value > 0.0005) return `+${formatted}`;
  if (value < -0.0005) return `-${formatted}`;
  return formatted;
}

function validationErrorText(code: ValidationErrorCode, ui: Record<string, string>): string {
  if (code === 'no_tracks') return ui.errNoTracks;
  if (code === 'all_muted') return ui.errAllMuted;
  if (code === 'too_many_tracks') return ui.errTooManyTracks;
  if (code === 'invalid_gap') return ui.errInvalidGap;
  if (code === 'invalid_crossfade') return ui.errInvalidCrossfade;
  if (code === 'invalid_sample_rate') return ui.errInvalidSampleRate;
  if (code === 'invalid_channel_mode') return ui.errInvalidChannelMode;
  if (code === 'invalid_bit_depth') return ui.errInvalidBitDepth;
  if (code === 'invalid_track_gain') return ui.errInvalidTrackGain;
  if (code === 'invalid_track_buffer') return ui.errInvalidTrackBuffer;
  return ui.errGeneric;
}

function buildTrackWavePath(
  buckets: readonly WaveformBucket[],
  x0: number,
  y0: number,
  width: number,
  height: number,
): string {
  if (buckets.length === 0 || width <= 0 || height <= 0) return '';
  const centerY = y0 + height / 2;
  const maxHalfH = Math.max(1, height / 2 - 2);
  const stepX = buckets.length > 1 ? width / (buckets.length - 1) : width;

  const upper: string[] = [];
  const lower: string[] = [];

  for (let i = 0; i < buckets.length; i++) {
    const x = x0 + i * stepX;
    const maxVal = clamp(buckets[i].max, -1, 1);
    const minVal = clamp(buckets[i].min, -1, 1);
    upper.push(`${x.toFixed(1)},${(centerY - maxVal * maxHalfH).toFixed(1)}`);
    lower.push(`${x.toFixed(1)},${(centerY - minVal * maxHalfH).toFixed(1)}`);
  }

  lower.reverse();
  return `M${upper.join('L')}L${lower.join('L')}Z`;
}

function computeNiceTickStep(durationSec: number): number {
  if (durationSec <= 2) return 0.5;
  if (durationSec <= 8) return 1;
  if (durationSec <= 20) return 2;
  if (durationSec <= 60) return 5;
  if (durationSec <= 180) return 15;
  return 30;
}

function buildDemoNames(ui: Record<string, string>) {
  return {
    introChime: ui.demoIntroChime,
    warmPad: ui.demoWarmPad,
    outroChord: ui.demoOutroChord,
  };
}

export default function App({ lang, ui }: AppProps) {
  const textDir = getLocale(lang).dir;
  const [tracks, setTracks] = useState<AudioTrackInput[]>(() =>
    generateDemoStems(buildDemoNames(ui), 44100),
  );
  const [config, setConfig] = useState<MergeConfig>(() => createDefaultMergeConfig());
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isDecoding, setIsDecoding] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeSourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const nextIdCounterRef = useRef<number>(1);

  const validation = useMemo(() => validateMergeConfig(tracks, config), [tracks, config]);

  const merged = useMemo(() => {
    if (!validation.ok) return null;
    try {
      return mergeAudioTracks(
        tracks,
        config,
        DEFAULT_MASTER_WAVEFORM_BUCKETS,
        DEFAULT_TRACK_WAVEFORM_BUCKETS,
      );
    } catch {
      return null;
    }
  }, [tracks, config, validation.ok]);

  const estimatedWavBytes = useMemo(() => {
    if (!merged) return 0;
    const bytesPerSample = config.bitDepth === 24 ? 3 : 2;
    return 44 + merged.totalFrames * merged.channelCount * bytesPerSample;
  }, [config.bitDepth, merged]);

  const hasClampedOverlap = useMemo(() => {
    if (!merged) return false;
    return merged.overlaps.some((o) => o.clamped);
  }, [merged]);

  const stopPlayback = useCallback(() => {
    if (activeSourceNodeRef.current) {
      try {
        activeSourceNodeRef.current.onended = null;
        activeSourceNodeRef.current.stop();
        activeSourceNodeRef.current.disconnect();
      } catch {
        // Ignore already-stopped node
      }
      activeSourceNodeRef.current = null;
    }
    setIsPlaying(false);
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
  }, [tracks, config, stopPlayback]);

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

  const handleTogglePlay = useCallback(() => {
    if (isPlaying) {
      stopPlayback();
      return;
    }
    stopPlayback();
    setErrorMsg('');
    if (!merged || merged.mergedChannels.length === 0 || merged.totalFrames === 0) return;

    const ctx = ensureAudioContext();
    if (!ctx) {
      setErrorMsg(ui.audioUnsupportedError);
      return;
    }

    try {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const buffer = ctx.createBuffer(
        merged.channelCount,
        merged.totalFrames,
        merged.sampleRate,
      );
      for (let c = 0; c < merged.channelCount; c++) {
        const chData = new Float32Array(merged.mergedChannels[c]);
        buffer.copyToChannel(chData, c);
      }
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.connect(ctx.destination);
      node.onended = () => {
        if (activeSourceNodeRef.current === node) {
          setIsPlaying(false);
          activeSourceNodeRef.current = null;
        }
      };
      activeSourceNodeRef.current = node;
      setIsPlaying(true);
      node.start(0);
    } catch {
      setIsPlaying(false);
      setErrorMsg(ui.audioUnsupportedError);
    }
  }, [ensureAudioContext, isPlaying, merged, stopPlayback, ui.audioUnsupportedError]);

  const decodeAudioFiles = useCallback(
    async (fileList: FileList | readonly File[]) => {
      stopPlayback();
      setErrorMsg('');
      setStatusMsg('');

      const files: File[] = Array.from(fileList);
      if (files.length === 0) return;

      const availableSlots = MAX_TRACKS - tracks.length;
      if (availableSlots <= 0) {
        setErrorMsg(ui.maxTracksError);
        return;
      }

      const ctx = ensureAudioContext();
      if (!ctx) {
        setErrorMsg(ui.audioUnsupportedError);
        return;
      }

      setIsDecoding(true);
      const added: AudioTrackInput[] = [];
      let skippedTooLarge = false;
      let lastDecodeFailName = '';

      try {
        const slice = files.slice(0, availableSlots);
        for (const file of slice) {
          if (file.size > MAX_FILE_BYTES) {
            skippedTooLarge = true;
            continue;
          }
          try {
            const arrayBuffer = await file.arrayBuffer();
            const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
            const channels: Float32Array[] = [];
            for (let c = 0; c < audioBuffer.numberOfChannels; c++) {
              channels.push(new Float32Array(audioBuffer.getChannelData(c)));
            }
            if (channels.length === 0 || channels[0].length === 0) {
              lastDecodeFailName = file.name;
              continue;
            }
            const seq = nextIdCounterRef.current++;
            added.push({
              id: `clip-${seq}`,
              name: file.name,
              kind: 'file',
              channels,
              sampleRate: audioBuffer.sampleRate,
              gainDb: 0,
              muted: false,
              fadeEdges: false,
              colorIndex: (tracks.length + added.length) % TRACK_COLORS.length,
            });
          } catch {
            lastDecodeFailName = file.name;
          }
        }
      } finally {
        setIsDecoding(false);
      }

      if (added.length > 0) {
        setTracks((prev) => [...prev, ...added].slice(0, MAX_TRACKS));
        setStatusMsg(ui.addedTracksStatus.replace('{count}', formatNumber(lang, added.length)));
      }
      if (files.length > availableSlots) {
        setErrorMsg(ui.maxTracksError);
      } else if (skippedTooLarge) {
        setErrorMsg(ui.fileTooLargeError);
      } else if (lastDecodeFailName) {
        setErrorMsg(ui.decodeError.replace('{name}', lastDecodeFailName));
      }
    },
    [
      ensureAudioContext,
      lang,
      stopPlayback,
      tracks.length,
      ui.addedTracksStatus,
      ui.audioUnsupportedError,
      ui.decodeError,
      ui.fileTooLargeError,
      ui.maxTracksError,
    ],
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void decodeAudioFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void decodeAudioFiles(e.dataTransfer.files);
    }
  };

  const handleLoadDemo = () => {
    stopPlayback();
    setErrorMsg('');
    setStatusMsg('');
    setTracks(generateDemoStems(buildDemoNames(ui), config.outputSampleRate));
  };

  const handleClearAll = () => {
    stopPlayback();
    setErrorMsg('');
    setStatusMsg('');
    setTracks([]);
  };

  const handleResetControls = () => {
    setConfig(createDefaultMergeConfig());
    setErrorMsg('');
    setStatusMsg('');
  };

  const handleMoveTrack = (index: number, direction: 'up' | 'down') => {
    setTracks((prev) => moveTrack(prev, index, direction));
  };

  const handleReverseTracks = () => {
    setTracks((prev) => reverseTrackList(prev));
  };

  const handleRemoveTrack = (id: string) => {
    setTracks((prev) => {
      const filtered: AudioTrackInput[] = prev.filter((t) => t.id !== id);
      return filtered;
    });
  };

  const handleUpdateTrackGain = (id: string, gainDb: number) => {
    const safeGain = clamp(gainDb, MIN_GAIN_DB, MAX_GAIN_DB);
    setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, gainDb: safeGain } : t)));
  };

  const handleToggleTrackMute = (id: string) => {
    setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, muted: !t.muted } : t)));
  };

  const handleToggleTrackFade = (id: string) => {
    setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, fadeEdges: !t.fadeEdges } : t)));
  };

  const handleDownloadWav = () => {
    if (!merged) return;
    try {
      const wavBytes = encodeWavPcm(
        merged.mergedChannels,
        merged.sampleRate,
        config.bitDepth,
        config.ditherEnabled && config.bitDepth === 16,
      );
      const header = parseWavHeader(wavBytes);
      const safeBytes = new Uint8Array(wavBytes);
      const blob = new Blob([safeBytes], { type: 'audio/wav' });
      const fileName = `merged-audio-${header.sampleRate}hz-${header.bitsPerSample}bit.wav`;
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

  // Multi-track SVG timeline geometry
  const svgW = 820;
  const padL = 20;
  const padR = 20;
  const rulerH = 28;
  const laneH = 44;
  const laneGap = 8;
  const masterLabelH = 18;
  const masterWaveH = 62;
  const padBottom = 16;

  const laneCount = merged ? Math.max(1, merged.placements.length) : 1;
  const lanesTop = rulerH + 6;
  const lanesHeight = laneCount * laneH + Math.max(0, laneCount - 1) * laneGap;
  const masterTop = lanesTop + lanesHeight + masterLabelH + 8;
  const svgH = masterTop + masterWaveH + padBottom;
  const plotW = svgW - padL - padR;

  const totalDur = merged ? Math.max(0.01, merged.totalDurationSec) : 1;
  const timeToX = useCallback(
    (sec: number) => padL + clamp(sec / totalDur, 0, 1) * plotW,
    [plotW, totalDur],
  );

  const ticks = useMemo(() => {
    const out: number[] = [];
    if (!merged) return out;
    const step = computeNiceTickStep(merged.totalDurationSec);
    for (let t = 0; t < merged.totalDurationSec - step * 0.15; t += step) {
      out.push(t);
    }
    out.push(merged.totalDurationSec);
    return out;
  }, [merged]);

  const masterWavePath = useMemo(
    () =>
      merged
        ? buildTrackWavePath(merged.masterWaveform, padL, masterTop, plotW, masterWaveH)
        : '',
    [merged, masterTop, plotW],
  );

  const activeError = !validation.ok ? validationErrorText(validation.error, ui) : errorMsg;
  const activeCount = merged ? merged.activeTrackCount : 0;
  const transitionStatText =
    config.transitionMode === 'crossfade'
      ? `${fmtFixed(lang, config.crossfadeSec, 2)} ${ui.unitSec}`
      : `${fmtFixed(lang, config.gapSec, 2)} ${ui.unitSec}`;

  return (
    <div className="stack" dir={textDir}>
      {/* Top KPI Summary Bar */}
      <div className="panel row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {merged ? formatDurationSec(merged.totalDurationSec) : '--:--.--'}
          </strong>
          <span>{ui.statTotalDuration}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {formatNumber(lang, activeCount)} / {formatNumber(lang, tracks.length)}
          </strong>
          <span>{ui.statActiveTracks}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {transitionStatText}
          </strong>
          <span>
            {ui.statTransition} ({config.transitionMode === 'crossfade' ? ui.modeCrossfade : ui.modeGap})
          </span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {merged ? `${fmtFixed(lang, merged.afterMetrics.peakDbfs, 2)} ${ui.unitDbfs}` : '--'}
          </strong>
          <span>{ui.statPeakAfter}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {merged ? `${fmtFixed(lang, merged.afterMetrics.rmsDbfs, 2)} ${ui.unitDbfs}` : '--'}
          </strong>
          <span>{ui.statRmsAfter}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {estimatedWavBytes > 0 ? formatBytes(lang, estimatedWavBytes) : '--'}
          </strong>
          <span>{ui.statWavSize}</span>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="split">
        {/* Left Column: File Drop, Queue Manager, Transition Controls */}
        <div className="stack">
          {/* Add Audio Tracks Panel */}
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
                border: `2px dashed ${isDragOver ? 'var(--accent, #0284c7)' : 'var(--line, #cbd5e1)'}`,
                borderRadius: '0.75rem',
                padding: '0.9rem',
                textAlign: 'center',
                cursor: 'pointer',
                background: isDragOver ? 'rgba(2, 132, 199, 0.08)' : 'transparent',
                transition: 'border-color 0.15s ease, background-color 0.15s ease',
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              <div className="stack" style={{ alignItems: 'center', gap: '0.35rem' }}>
                <IconUpload size={22} aria-hidden="true" />
                <span style={{ fontWeight: 600 }}>
                  {isDecoding ? ui.decodingStatus : ui.dropHint}
                </span>
              </div>
            </div>

            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={isDecoding || tracks.length >= MAX_TRACKS}
              >
                <IconUpload size={17} aria-hidden="true" />
                {ui.chooseFilesBtn}
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleLoadDemo}
                disabled={isDecoding}
              >
                <IconSparkles size={17} aria-hidden="true" />
                {ui.loadDemoBtn}
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleClearAll}
                disabled={tracks.length === 0 || isDecoding}
              >
                <IconTrash size={17} aria-hidden="true" />
                {ui.clearAllBtn}
              </button>
            </div>
          </section>

          {/* Track Queue Manager */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconWaveSine size={18} aria-hidden="true" />
                {ui.queueHeading}
              </strong>
              <button
                type="button"
                className="btn"
                onClick={handleReverseTracks}
                disabled={tracks.length < 2}
              >
                <IconArrowsShuffle size={16} aria-hidden="true" />
                {ui.reverseOrderBtn}
              </button>
            </div>

            {tracks.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.emptyQueueMessage}
              </p>
            ) : (
              <div className="stack" style={{ gap: '0.65rem' }}>
                {tracks.map((track, idx) => {
                  const accent = TRACK_COLORS[track.colorIndex % TRACK_COLORS.length];
                  const durSec = track.sampleRate > 0 ? track.channels[0].length / track.sampleRate : 0;
                  const chLabel =
                    track.channels.length === 1
                      ? ui.unitMono
                      : track.channels.length === 2
                        ? ui.unitStereo
                        : `${formatNumber(lang, track.channels.length)} ${ui.unitCh}`;
                  const willResample = track.sampleRate !== config.outputSampleRate;

                  return (
                    <div
                      key={track.id}
                      style={{
                        border: '1px solid var(--line, #cbd5e1)',
                        borderInlineStart: `4px solid ${accent}`,
                        borderRadius: '0.6rem',
                        padding: '0.65rem 0.75rem',
                        opacity: track.muted ? 0.62 : 1,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.5rem',
                      }}
                    >
                      <div className="row" style={{ flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0, flex: '1 1 auto' }}>
                          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', color: accent }}>
                            {formatNumber(lang, idx + 1)}
                          </strong>
                          <span style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{track.name}</span>
                          <span className="meta" style={{ fontSize: '0.75rem' }}>
                            {track.kind === 'demo' ? ui.demoBadge : ui.fileBadge}
                          </span>
                          {track.muted && (
                            <span className="meta" style={{ fontSize: '0.75rem', color: '#dc2626' }}>
                              {ui.mutedBadge}
                            </span>
                          )}
                          {willResample && (
                            <span className="meta" style={{ fontSize: '0.75rem', color: '#d97706' }}>
                              {ui.resampledBadge}
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'inline-flex', gap: '0.25rem', alignItems: 'center' }}>
                          <button
                            type="button"
                            className="btn"
                            aria-label={ui.moveUpAria}
                            disabled={idx === 0}
                            onClick={() => handleMoveTrack(idx, 'up')}
                            style={{ padding: '0.3rem 0.45rem' }}
                          >
                            <IconArrowUp size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="btn"
                            aria-label={ui.moveDownAria}
                            disabled={idx === tracks.length - 1}
                            onClick={() => handleMoveTrack(idx, 'down')}
                            style={{ padding: '0.3rem 0.45rem' }}
                          >
                            <IconArrowDown size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="btn"
                            aria-label={ui.removeTrackAria}
                            onClick={() => handleRemoveTrack(track.id)}
                            style={{ padding: '0.3rem 0.45rem' }}
                          >
                            <IconTrash size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="row" style={{ flexWrap: 'wrap', gap: '0.6rem', fontSize: '0.82rem' }}>
                        <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                          {fmtFixed(lang, durSec, 2)} {ui.unitSec} · {fmtFixed(lang, track.sampleRate / 1000, 1)} {ui.unitKhz} · {chLabel}
                        </span>
                        <div style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={track.fadeEdges}
                              onChange={() => handleToggleTrackFade(track.id)}
                            />
                            <span>{ui.edgeFadeLabel}</span>
                          </label>
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={track.muted}
                              onChange={() => handleToggleTrackMute(track.id)}
                            />
                            <span>{ui.muteLabel}</span>
                          </label>
                        </div>
                      </div>

                      <Range
                        label={ui.gainLabel}
                        value={track.gainDb}
                        min={MIN_GAIN_DB}
                        max={MAX_GAIN_DB}
                        step={0.5}
                        unit={` ${ui.unitDb}`}
                        onChange={(v) => handleUpdateTrackGain(track.id, v)}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Transition & Output Engine */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconAdjustments size={18} aria-hidden="true" />
                {ui.controlsHeading}
              </strong>
              <button type="button" className="btn" onClick={handleResetControls}>
                <IconRefresh size={16} aria-hidden="true" />
                {ui.resetControlsBtn}
              </button>
            </div>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{ui.transitionModeLabel}</span>
              <div className="actions">
                {ALLOWED_TRANSITION_MODES.map((mode: TransitionMode) => {
                  const active = config.transitionMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      className={active ? 'btn primary' : 'btn'}
                      onClick={() => setConfig((prev) => ({ ...prev, transitionMode: mode }))}
                    >
                      {mode === 'crossfade' ? ui.modeCrossfade : ui.modeGap}
                    </button>
                  );
                })}
              </div>
            </div>

            {config.transitionMode === 'gap' ? (
              <div className="stack" style={{ gap: '0.35rem' }}>
                <Range
                  label={ui.gapDurationLabel}
                  value={config.gapSec}
                  min={MIN_GAP_SEC}
                  max={MAX_GAP_SEC}
                  step={0.1}
                  unit={` ${ui.unitSec}`}
                  onChange={(v) => setConfig((prev) => ({ ...prev, gapSec: v }))}
                />
                <span className="meta">{ui.gapHint}</span>
              </div>
            ) : (
              <div className="stack" style={{ gap: '0.35rem' }}>
                <Range
                  label={ui.crossfadeDurationLabel}
                  value={config.crossfadeSec}
                  min={MIN_CROSSFADE_SEC}
                  max={MAX_CROSSFADE_SEC}
                  step={0.05}
                  unit={` ${ui.unitSec}`}
                  onChange={(v) => setConfig((prev) => ({ ...prev, crossfadeSec: v }))}
                />
                <span className="meta">{ui.crossfadeHint}</span>
                {hasClampedOverlap && (
                  <span className="meta" style={{ color: '#d97706' }}>
                    {ui.crossfadeClampedNote}
                  </span>
                )}
              </div>
            )}

            <div className="pair">
              <label className="stack" style={{ gap: '0.25rem' }}>
                <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>{ui.outputRateLabel}</span>
                <select
                  value={config.outputSampleRate}
                  onChange={(e) => {
                    const nextRate = Number(e.target.value) as SampleRateOption;
                    setConfig((prev) => ({ ...prev, outputSampleRate: nextRate }));
                  }}
                >
                  {ALLOWED_SAMPLE_RATES.map((sr) => (
                    <option key={sr} value={sr}>
                      {formatNumber(lang, sr)} {ui.unitHz}
                    </option>
                  ))}
                </select>
              </label>

              <label className="stack" style={{ gap: '0.25rem' }}>
                <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>{ui.channelModeLabel}</span>
                <select
                  value={config.channelMode}
                  onChange={(e) => {
                    const nextMode = e.target.value as ChannelMode;
                    setConfig((prev) => ({ ...prev, channelMode: nextMode }));
                  }}
                >
                  {ALLOWED_CHANNEL_MODES.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode === 'stereo' ? ui.channelStereo : ui.channelMono}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <label className="stack" style={{ gap: '0.25rem' }}>
                <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>{ui.bitDepthLabel}</span>
                <select
                  value={config.bitDepth}
                  onChange={(e) => {
                    const nextDepth = Number(e.target.value) as BitDepth;
                    setConfig((prev) => ({ ...prev, bitDepth: nextDepth }));
                  }}
                >
                  {ALLOWED_BIT_DEPTHS.map((depth) => (
                    <option key={depth} value={depth}>
                      {depth === 24 ? ui.bitDepth24 : ui.bitDepth16}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={config.normalizeEnabled}
                onChange={(e) => setConfig((prev) => ({ ...prev, normalizeEnabled: e.target.checked }))}
              />
              <span>{ui.normalizeLabel}</span>
            </label>
            <span className="meta">
              {ui.normalizeHint}{' '}
              {merged && config.normalizeEnabled && (
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {ui.appliedGainNote} {fmtSigned(lang, merged.appliedGainDb, 2)} {ui.unitDb}
                </strong>
              )}
            </span>

            {config.bitDepth === 16 && (
              <>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={config.ditherEnabled}
                    onChange={(e) => setConfig((prev) => ({ ...prev, ditherEnabled: e.target.checked }))}
                  />
                  <span>{ui.ditherLabel}</span>
                </label>
                <span className="meta">{ui.ditherHint}</span>
              </>
            )}
          </section>
        </div>

        {/* Right Column: Timeline SVG, Playback & Export, Placement Table */}
        <div className="stack">
          {activeError && (
            <div
              role="alert"
              className="panel row"
              style={{
                gap: '0.5rem',
                borderColor: '#ef4444',
                background: 'rgba(239, 68, 68, 0.08)',
              }}
            >
              <IconAlertTriangle size={18} aria-hidden="true" style={{ color: '#ef4444', flexShrink: 0 }} />
              <span>{activeError}</span>
            </div>
          )}

          {merged && merged.afterMetrics.clippedSamples > 0 && (
            <div
              role="alert"
              className="panel row"
              style={{
                gap: '0.5rem',
                borderColor: '#f59e0b',
                background: 'rgba(245, 158, 11, 0.1)',
              }}
            >
              <IconAlertTriangle size={18} aria-hidden="true" style={{ color: '#d97706', flexShrink: 0 }} />
              <span>
                {ui.clippedWarning.replace(
                  '{count}',
                  formatNumber(lang, merged.afterMetrics.clippedSamples),
                )}
              </span>
            </div>
          )}

          {statusMsg && (
            <div
              role="status"
              className="panel row"
              style={{
                gap: '0.5rem',
                borderColor: '#10b981',
                background: 'rgba(16, 185, 129, 0.08)',
              }}
            >
              <IconCircleCheck size={18} aria-hidden="true" style={{ color: '#10b981', flexShrink: 0 }} />
              <span>{statusMsg}</span>
            </div>
          )}

          {/* Color-Coded Multi-Track Timeline SVG */}
          <section className="panel stack">
            <div className="stack" style={{ gap: '0.2rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconWaveSine size={18} aria-hidden="true" />
                {ui.timelineHeading}
              </strong>
              <span className="meta">{ui.timelineSubtitle}</span>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.85rem', fontSize: '0.82rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: 'rgba(245, 158, 11, 0.45)', border: '1px solid #f59e0b' }} />
                {ui.legendOverlap}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: 'rgba(100, 116, 139, 0.2)', border: '1px dashed #64748b' }} />
                {ui.legendGap}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#0f172a' }} />
                {ui.legendMaster}
              </span>
            </div>

            <div style={{ width: '100%', overflowX: 'auto' }}>
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                role="img"
                aria-label={ui.timelineAria}
                style={{ width: '100%', height: 'auto', display: 'block', minWidth: '300px' }}
              >
                {/* Background */}
                <rect x={0} y={0} width={svgW} height={svgH} rx={10} fill="#f8fafc" stroke="#cbd5e1" />

                {/* Ruler bar */}
                <line x1={padL} y1={rulerH} x2={padL + plotW} y2={rulerH} stroke="#94a3b8" strokeWidth={1} />
                {ticks.map((t, idx) => {
                  const x = timeToX(t);
                  const anchor = idx === 0 ? 'start' : idx === ticks.length - 1 ? 'end' : 'middle';
                  return (
                    <g key={`tick-${idx}`}>
                      <line x1={x} y1={rulerH - 6} x2={x} y2={rulerH} stroke="#64748b" strokeWidth={1} />
                      <line
                        x1={x}
                        y1={rulerH}
                        x2={x}
                        y2={lanesTop + lanesHeight}
                        stroke="#e2e8f0"
                        strokeDasharray="3 3"
                        strokeWidth={1}
                      />
                      <text
                        x={x}
                        y={rulerH - 10}
                        textAnchor={anchor}
                        fontSize={10}
                        fill="#475569"
                        style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                      >
                        {fmtFixed(lang, t, t === merged?.totalDurationSec ? 2 : 1)}
                        {ui.unitSec}
                      </text>
                    </g>
                  );
                })}

                {/* Silence gap zones */}
                {merged?.gaps.map((gap, idx) => {
                  const gx = timeToX(gap.startSec);
                  const gw = Math.max(1, timeToX(gap.endSec) - gx);
                  return (
                    <g key={`gap-${idx}`}>
                      <rect
                        x={gx}
                        y={lanesTop}
                        width={gw}
                        height={lanesHeight}
                        fill="rgba(100, 116, 139, 0.14)"
                        stroke="#64748b"
                        strokeDasharray="4 3"
                        strokeWidth={1}
                      />
                    </g>
                  );
                })}

                {/* Individual Track Lanes */}
                {merged?.placements.map((place, idx) => {
                  const y = lanesTop + idx * (laneH + laneGap);
                  const x = timeToX(place.startSec);
                  const w = Math.max(3, timeToX(place.endSec) - x);
                  const color = TRACK_COLORS[place.colorIndex % TRACK_COLORS.length];
                  const wavePath = buildTrackWavePath(place.waveform, x + 2, y + 14, Math.max(1, w - 4), laneH - 18);

                  return (
                    <g key={place.trackId}>
                      {/* Lane baseline track */}
                      <rect x={padL} y={y} width={plotW} height={laneH} rx={6} fill="#ffffff" stroke="#e2e8f0" />
                      {/* Clip block */}
                      <rect
                        x={x}
                        y={y + 1}
                        width={w}
                        height={laneH - 2}
                        rx={6}
                        fill={color}
                        fillOpacity={0.18}
                        stroke={color}
                        strokeWidth={1.5}
                      />
                      {/* Embedded clip waveform */}
                      {wavePath && <path d={wavePath} fill={color} fillOpacity={0.7} />}
                      {/* Label inside/near clip */}
                      <text
                        x={Math.min(x + 6, padL + plotW - 50)}
                        y={y + 12}
                        fontSize={10}
                        fontWeight={600}
                        fill="#0f172a"
                        style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                      >
                        {`${idx + 1}. ${place.name.slice(0, 18)} (${fmtFixed(lang, place.durationSec, 2)}${ui.unitSec})`}
                      </text>
                    </g>
                  );
                })}

                {/* Equal-Power Crossfade Overlap Zones with Cos/Sin curves */}
                {merged?.overlaps.map((ov, idx) => {
                  const ox = timeToX(ov.startSec);
                  const ow = Math.max(2, timeToX(ov.endSec) - ox);
                  const cosPts: string[] = [];
                  const sinPts: string[] = [];
                  const steps = 16;
                  for (let s = 0; s <= steps; s++) {
                    const u = s / steps;
                    const px = ox + u * ow;
                    const pyOut = lanesTop + (1 - Math.cos((Math.PI * u) / 2)) * lanesHeight;
                    const pyIn = lanesTop + (1 - Math.sin((Math.PI * u) / 2)) * lanesHeight;
                    cosPts.push(`${px.toFixed(1)},${pyOut.toFixed(1)}`);
                    sinPts.push(`${px.toFixed(1)},${pyIn.toFixed(1)}`);
                  }
                  return (
                    <g key={`ov-${idx}`}>
                      <rect
                        x={ox}
                        y={lanesTop}
                        width={ow}
                        height={lanesHeight}
                        fill="rgba(245, 158, 11, 0.22)"
                        stroke="#f59e0b"
                        strokeWidth={1.25}
                      />
                      <path
                        d={`M${cosPts.join('L')}`}
                        fill="none"
                        stroke="#b45309"
                        strokeWidth={1.5}
                      />
                      <path
                        d={`M${sinPts.join('L')}`}
                        fill="none"
                        stroke="#0369a1"
                        strokeWidth={1.5}
                      />
                    </g>
                  );
                })}

                {/* Master Output Waveform Section */}
                <text
                  x={padL}
                  y={masterTop - 6}
                  fontSize={10.5}
                  fontWeight={600}
                  fill="#334155"
                >
                  {ui.masterWaveLabel}
                </text>
                <rect
                  x={padL}
                  y={masterTop}
                  width={plotW}
                  height={masterWaveH}
                  rx={6}
                  fill="#0f172a"
                />
                <line
                  x1={padL}
                  y1={masterTop + masterWaveH / 2}
                  x2={padL + plotW}
                  y2={masterTop + masterWaveH / 2}
                  stroke="#334155"
                  strokeWidth={1}
                />
                {masterWavePath && <path d={masterWavePath} fill="#38bdf8" fillOpacity={0.92} />}
              </svg>
            </div>
          </section>

          {/* Playback & WAV Export Panel */}
          <section className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconMusic size={18} aria-hidden="true" />
              {ui.playbackHeading}
            </strong>
            <p className="meta" style={{ margin: 0 }}>
              {ui.playbackHint}
            </p>

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={!merged}
                onClick={handleTogglePlay}
              >
                {isPlaying ? (
                  <>
                    <IconPlayerStop size={18} aria-hidden="true" />
                    {ui.stopBtn}
                  </>
                ) : (
                  <>
                    <IconPlayerPlay size={18} aria-hidden="true" />
                    {ui.playMergedBtn}
                  </>
                )}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!merged}
                onClick={handleDownloadWav}
              >
                <IconDownload size={18} aria-hidden="true" />
                {ui.downloadWavBtn}
              </button>
            </div>

            {merged && (
              <div
                className="row"
                style={{
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  paddingTop: '0.45rem',
                  borderTop: '1px solid var(--line, #e2e8f0)',
                }}
              >
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <IconInfoCircle size={15} aria-hidden="true" />
                  {ui.exportSummaryLabel}{' '}
                  <code className="output" dir="ltr" style={{ padding: '0.1rem 0.35rem' }}>
                    {config.bitDepth}-bit · {fmtFixed(lang, merged.sampleRate / 1000, 1)} {ui.unitKhz} ·{' '}
                    {merged.channelCount === 1 ? ui.unitMono : ui.unitStereo} ·{' '}
                    {formatNumber(lang, estimatedWavBytes)} {ui.unitBytes}
                  </code>
                </span>
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                  <IconCircleCheck size={15} aria-hidden="true" />
                  {isPlaying ? ui.playingStatus : ui.wavVerifiedBadge}
                </span>
              </div>
            )}
          </section>

          {/* Timeline Placement Summary Table */}
          {merged && (
            <section className="panel stack">
              <strong>{ui.tableHeading}</strong>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colOrder}</th>
                      <th>{ui.colTrack}</th>
                      <th>{ui.colSource}</th>
                      <th>{ui.colGain}</th>
                      <th>{ui.colWindow}</th>
                      <th>{ui.colDuration}</th>
                      <th>{ui.colStatus}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {merged.placements.map((place, idx) => {
                      const srcCh =
                        place.sourceChannels === 1
                          ? ui.unitMono
                          : place.sourceChannels === 2
                            ? ui.unitStereo
                            : `${formatNumber(lang, place.sourceChannels)} ${ui.unitCh}`;
                      return (
                        <tr key={place.trackId}>
                          <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                            {formatNumber(lang, idx + 1)}
                          </td>
                          <td>{place.name}</td>
                          <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                            {fmtFixed(lang, place.sourceSampleRate / 1000, 1)} {ui.unitKhz} · {srcCh}
                          </td>
                          <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                            {fmtSigned(lang, place.gainDb, 1)} {ui.unitDb}
                          </td>
                          <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                            {fmtFixed(lang, place.startSec, 2)} → {fmtFixed(lang, place.endSec, 2)} {ui.unitSec}
                          </td>
                          <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                            {fmtFixed(lang, place.durationSec, 2)} {ui.unitSec}
                          </td>
                          <td>
                            {place.resampled ? ui.statusResampled : ui.statusDirect}
                            {place.fadeEdges ? ` · ${ui.edgeFadeOnBadge}` : ''}
                          </td>
                        </tr>
                      );
                    })}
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
