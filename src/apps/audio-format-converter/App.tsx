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
  IconPlayerStop,
  IconRefresh,
  IconSparkles,
  IconUpload,
  IconWaveSine,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_WAVEFORM_PEAKS,
  DEMO_DURATION_SEC,
  DEMO_SAMPLE_RATE,
  FORMAT_SPECS,
  LOSSY_BITRATES,
  MAX_FADE_SEC,
  MAX_FILE_BYTES,
  MAX_NORMALIZE_PEAK_DB,
  MIN_FADE_SEC,
  MIN_NORMALIZE_PEAK_DB,
  SAMPLE_RATES,
  TARGET_FORMATS,
  buildFfmpegCommand,
  createDefaultOptions,
  encodeWavPcm16,
  encodeWavPcm24,
  estimateFormatSizes,
  formatDuration,
  generateSampleChordWav,
  parseWavHeader,
  processAudioPipeline,
  slugifyFileName,
  validateOptions,
  type BitrateMode,
  type ChannelMode,
  type CompatSupport,
  type ConversionOptions,
  type SampleRateOption,
  type TargetFormat,
  type ValidationErrorCode,
  type WavHeaderInfo,
} from './audioConvert';

type AudioWindow = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

type AudioSource = {
  kind: 'sample' | 'file';
  name: string;
  fileSizeBytes: number;
  channels: Float32Array[];
  sampleRate: number;
  wavHeader: WavHeaderInfo | null;
};

type CodecAvailability = Record<TargetFormat, { supported: boolean; mimeType: string }>;

type ExportBlobResult = {
  url: string;
  fileName: string;
  bytes: number;
  format: TargetFormat;
};

type RecorderState = {
  recorder: MediaRecorder | null;
  ctx: AudioContext | null;
  node: AudioBufferSourceNode | null;
  intervalId: number | null;
  cancelled: boolean;
};

function fmtFixed(lang: AppProps['lang'], value: number, digits = 1): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtSignedDb(lang: AppProps['lang'], value: number): string {
  const formatted = fmtFixed(lang, Math.abs(value), 2);
  if (value > 0.005) return `+${formatted}`;
  if (value < -0.005) return `-${formatted}`;
  return formatted;
}

function errorTextForCode(code: ValidationErrorCode, ui: Record<string, string>): string {
  if (code === 'invalid_sample_rate') return ui.errInvalidSampleRate;
  if (code === 'invalid_bitrate') return ui.errInvalidBitrate;
  if (code === 'invalid_normalize_db') return ui.errInvalidNormalizeDb;
  if (code === 'invalid_fade_in') return ui.errInvalidFadeIn;
  if (code === 'invalid_fade_out') return ui.errInvalidFadeOut;
  return ui.errInvalidFormat;
}

function formatLabel(format: TargetFormat, ui: Record<string, string>): string {
  if (format === 'wav16') return ui.fmtWav16;
  if (format === 'wav24') return ui.fmtWav24;
  if (format === 'mp3') return ui.fmtMp3;
  if (format === 'ogg') return ui.fmtOgg;
  if (format === 'm4a') return ui.fmtM4a;
  return ui.fmtWebm;
}

function compatLabel(support: CompatSupport, ui: Record<string, string>): string {
  if (support === 'yes') return ui.compatYes;
  if (support === 'partial') return ui.compatPartial;
  return ui.compatNo;
}

function detectCodecAvailability(): CodecAvailability {
  const base: CodecAvailability = {
    wav16: { supported: true, mimeType: 'audio/wav' },
    wav24: { supported: true, mimeType: 'audio/wav' },
    mp3: { supported: false, mimeType: 'audio/mpeg' },
    ogg: { supported: false, mimeType: 'audio/ogg' },
    m4a: { supported: false, mimeType: 'audio/mp4' },
    webm: { supported: false, mimeType: 'audio/webm' },
  };
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return base;
  }
  const check = typeof MediaRecorder.isTypeSupported === 'function';
  if (!check) return base;

  const lossyTargets: TargetFormat[] = ['mp3', 'ogg', 'm4a', 'webm'];
  for (const id of lossyTargets) {
    const candidates = FORMAT_SPECS[id].mimeCandidates;
    const matched = candidates.find((mime) => {
      try {
        return MediaRecorder.isTypeSupported(mime);
      } catch {
        return false;
      }
    });
    if (matched) {
      base[id] = { supported: true, mimeType: matched };
    }
  }
  return base;
}

function makeSampleSource(sampleName: string): AudioSource {
  const sample = generateSampleChordWav(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
  const header = parseWavHeader(sample.wavBytes);
  return {
    kind: 'sample',
    name: sampleName,
    fileSizeBytes: sample.wavBytes.byteLength,
    channels: sample.channels,
    sampleRate: sample.sampleRate,
    wavHeader: header,
  };
}

export default function App({ lang, ui, common }: AppProps) {
  const textDir = getLocale(lang).dir;
  const [source, setSource] = useState<AudioSource>(() => makeSampleSource(ui.sampleFileName));
  const [options, setOptions] = useState<ConversionOptions>(() => createDefaultOptions());
  const [codecMap, setCodecMap] = useState<CodecAvailability>(() => ({
    wav16: { supported: true, mimeType: 'audio/wav' },
    wav24: { supported: true, mimeType: 'audio/wav' },
    mp3: { supported: false, mimeType: 'audio/mpeg' },
    ogg: { supported: false, mimeType: 'audio/ogg' },
    m4a: { supported: false, mimeType: 'audio/mp4' },
    webm: { supported: false, mimeType: 'audio/webm' },
  }));
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isDecoding, setIsDecoding] = useState<boolean>(false);
  const [isEncoding, setIsEncoding] = useState<boolean>(false);
  const [encodeProgress, setEncodeProgress] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [exported, setExported] = useState<ExportBlobResult | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recStateRef = useRef<RecorderState>({
    recorder: null,
    ctx: null,
    node: null,
    intervalId: null,
    cancelled: false,
  });

  useEffect(() => {
    setCodecMap(detectCodecAvailability());
  }, []);

  const cancelEncoding = useCallback(() => {
    const state = recStateRef.current;
    state.cancelled = true;
    if (state.intervalId !== null) {
      window.clearInterval(state.intervalId);
      state.intervalId = null;
    }
    if (state.node) {
      try {
        state.node.onended = null;
        state.node.stop();
        state.node.disconnect();
      } catch {
        // Already stopped
      }
      state.node = null;
    }
    if (state.recorder && state.recorder.state !== 'inactive') {
      try {
        state.recorder.stop();
      } catch {
        // Already stopped
      }
    }
    state.recorder = null;
    if (state.ctx && state.ctx.state !== 'closed') {
      state.ctx.close().catch(() => {});
    }
    state.ctx = null;
    setIsEncoding(false);
    setEncodeProgress(0);
  }, []);

  useEffect(() => {
    return () => {
      cancelEncoding();
    };
  }, [cancelEncoding]);

  useEffect(() => {
    return () => {
      if (exported?.url) {
        URL.revokeObjectURL(exported.url);
      }
    };
  }, [exported]);

  const validation = useMemo(() => validateOptions(options), [options]);

  const processed = useMemo(() => {
    if (!validation.ok) return null;
    try {
      return processAudioPipeline(source.channels, source.sampleRate, options, DEFAULT_WAVEFORM_PEAKS);
    } catch {
      return null;
    }
  }, [options, source.channels, source.sampleRate, validation.ok]);

  // Keep live <audio> preview synced to processed PCM (16-bit WAV blob URL)
  useEffect(() => {
    if (!processed || processed.channels.length === 0 || processed.channels[0].length === 0) {
      setPreviewUrl('');
      return;
    }
    const wavBytes = encodeWavPcm16(processed.channels, processed.sampleRate);
    const blob = new Blob([new Uint8Array(wavBytes)], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [processed]);

  const formatEstimates = useMemo(() => {
    const durationSec = processed ? processed.afterMetrics.durationSec : source.channels[0].length / source.sampleRate;
    const channels = processed ? processed.afterMetrics.channels : source.channels.length;
    return estimateFormatSizes({
      durationSec,
      sampleRate: options.sampleRate,
      channels,
      selectedBitrateKbps: options.bitrateKbps,
    });
  }, [options.bitrateKbps, options.sampleRate, processed, source.channels, source.sampleRate]);

  const selectedEstimate = useMemo(
    () => formatEstimates.find((item) => item.id === options.targetFormat) ?? formatEstimates[0],
    [formatEstimates, options.targetFormat],
  );

  const maxEstimateBytes = useMemo(() => {
    const sizes: number[] = formatEstimates.map((item) => item.estimatedBytes);
    return Math.max(1, sizes.reduce((acc, v) => Math.max(acc, v), 1));
  }, [formatEstimates]);

  const ffmpegCommand = useMemo(() => {
    const durationSec = processed ? processed.afterMetrics.durationSec : source.channels[0].length / source.sampleRate;
    return buildFfmpegCommand({
      inputFileName: source.name,
      outputBaseName: slugifyFileName(source.name),
      format: options.targetFormat,
      bitrateKbps: options.bitrateKbps,
      bitrateMode: options.bitrateMode,
      sampleRate: options.sampleRate,
      channelMode: options.channelMode,
      normalizeEnabled: options.normalizeEnabled,
      normalizePeakDb: options.normalizePeakDb,
      fadeInSec: options.fadeInSec,
      fadeOutSec: options.fadeOutSec,
      durationSec,
    });
  }, [options, processed, source.channels, source.name, source.sampleRate]);

  const handleLoadSample = () => {
    cancelEncoding();
    setErrorMsg('');
    setStatusMsg('');
    setExported(null);
    setSource(makeSampleSource(ui.sampleFileName));
  };

  const handleReset = () => {
    cancelEncoding();
    setOptions(createDefaultOptions());
    setErrorMsg('');
    setStatusMsg('');
    setExported(null);
  };

  const decodeUploadedFile = useCallback(
    async (file: File) => {
      cancelEncoding();
      setErrorMsg('');
      setStatusMsg('');
      setExported(null);

      if (file.size > MAX_FILE_BYTES) {
        setErrorMsg(ui.errFileTooLarge);
        return;
      }

      const audioWin = window as AudioWindow;
      const Ctor = audioWin.AudioContext ?? audioWin.webkitAudioContext;
      if (!Ctor) {
        setErrorMsg(ui.errAudioUnsupported);
        return;
      }

      setIsDecoding(true);
      const ctxHolder: { ctx: AudioContext | null } = { ctx: null };
      try {
        const arrayBuffer = await file.arrayBuffer();
        const bytes = new Uint8Array(arrayBuffer);
        let wavHeader: WavHeaderInfo | null = null;
        try {
          wavHeader = parseWavHeader(bytes);
        } catch {
          wavHeader = null;
        }

        const ctx = new Ctor();
        ctxHolder.ctx = ctx;
        const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
        const channels: Float32Array[] = [];
        for (let c = 0; c < decoded.numberOfChannels; c++) {
          channels.push(new Float32Array(decoded.getChannelData(c)));
        }
        if (channels.length === 0 || channels[0].length === 0) {
          setErrorMsg(ui.errDecodeFailed);
          return;
        }

        setSource({
          kind: 'file',
          name: file.name,
          fileSizeBytes: file.size,
          channels,
          sampleRate: decoded.sampleRate,
          wavHeader,
        });
        setStatusMsg(ui.loadedFileStatus.replace('{name}', file.name));
      } catch {
        setErrorMsg(ui.errDecodeFailed);
      } finally {
        if (ctxHolder.ctx && ctxHolder.ctx.state !== 'closed') {
          ctxHolder.ctx.close().catch(() => {});
        }
        setIsDecoding(false);
      }
    },
    [cancelEncoding, ui.errAudioUnsupported, ui.errDecodeFailed, ui.errFileTooLarge, ui.loadedFileStatus],
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void decodeUploadedFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void decodeUploadedFile(file);
  };

  const triggerDownload = (url: string, fileName: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
  };

  const handleConvertAndDownload = () => {
    if (!processed || !validation.ok) return;
    setErrorMsg('');
    setStatusMsg('');

    const target = options.targetFormat;
    const stem = slugifyFileName(source.name);

    // Instant lossless PCM WAV export
    if (target === 'wav16' || target === 'wav24') {
      try {
        const bytes =
          target === 'wav24'
            ? encodeWavPcm24(processed.channels, processed.sampleRate)
            : encodeWavPcm16(processed.channels, processed.sampleRate);
        const safeBytes = new Uint8Array(bytes);
        const blob = new Blob([safeBytes], { type: 'audio/wav' });
        const fileName = `${stem}-${Math.round(processed.sampleRate / 1000)}k-${target === 'wav24' ? '24bit' : '16bit'}.wav`;
        const url = URL.createObjectURL(blob);
        setExported({ url, fileName, bytes: safeBytes.byteLength, format: target });
        triggerDownload(url, fileName);
        setStatusMsg(
          ui.exportReadyStatus
            .replace('{name}', fileName)
            .replace('{size}', formatBytes(lang, safeBytes.byteLength)),
        );
      } catch {
        setErrorMsg(ui.errExportFailed);
      }
      return;
    }

    // Native browser MediaRecorder export (WebM / M4A / OGG when supported)
    const info = codecMap[target];
    if (!info.supported || typeof MediaRecorder === 'undefined') {
      setErrorMsg(ui.errCodecUnavailable.replace('{format}', formatLabel(target, ui)));
      return;
    }

    const audioWin = window as AudioWindow;
    const Ctor = audioWin.AudioContext ?? audioWin.webkitAudioContext;
    if (!Ctor) {
      setErrorMsg(ui.errAudioUnsupported);
      return;
    }

    cancelEncoding();
    const state = recStateRef.current;
    state.cancelled = false;

    try {
      const ctx = new Ctor({ sampleRate: processed.sampleRate });
      state.ctx = ctx;
      const dest = ctx.createMediaStreamDestination();
      const buffer = ctx.createBuffer(
        processed.channels.length,
        processed.channels[0].length,
        processed.sampleRate,
      );
      for (let c = 0; c < processed.channels.length; c++) {
        buffer.copyToChannel(new Float32Array(processed.channels[c]), c);
      }
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.connect(dest);
      state.node = node;

      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(dest.stream, {
        mimeType: info.mimeType,
        audioBitsPerSecond: options.bitrateKbps * 1000,
      });
      state.recorder = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        if (state.intervalId !== null) {
          window.clearInterval(state.intervalId);
          state.intervalId = null;
        }
        if (state.ctx && state.ctx.state !== 'closed') {
          state.ctx.close().catch(() => {});
        }
        state.ctx = null;
        state.node = null;
        state.recorder = null;
        setIsEncoding(false);
        setEncodeProgress(0);

        if (state.cancelled) return;
        const blob = new Blob(chunks, { type: info.mimeType });
        const ext = FORMAT_SPECS[target].extension;
        const fileName = `${stem}-${options.bitrateKbps}k.${ext}`;
        const url = URL.createObjectURL(blob);
        setExported({ url, fileName, bytes: blob.size, format: target });
        triggerDownload(url, fileName);
        setStatusMsg(
          ui.exportReadyStatus
            .replace('{name}', fileName)
            .replace('{size}', formatBytes(lang, blob.size)),
        );
      };
      recorder.onerror = () => {
        cancelEncoding();
        setErrorMsg(ui.errExportFailed);
      };

      const startMs = Date.now();
      const totalMs = Math.max(200, processed.afterMetrics.durationSec * 1000);
      setIsEncoding(true);
      setEncodeProgress(0);
      setStatusMsg(ui.recordingStatus.replace('{format}', formatLabel(target, ui)));

      state.intervalId = window.setInterval(() => {
        const pct = Math.min(99, ((Date.now() - startMs) / totalMs) * 100);
        setEncodeProgress(pct);
      }, 100);

      node.onended = () => {
        if (state.recorder && state.recorder.state !== 'inactive') {
          state.recorder.stop();
        }
      };

      recorder.start();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      node.start(0);
    } catch {
      cancelEncoding();
      setErrorMsg(ui.errExportFailed);
    }
  };

  const selectedAvailable = codecMap[options.targetFormat].supported;
  const activeError = !validation.ok ? errorTextForCode(validation.error, ui) : errorMsg;
  const isLossy = !FORMAT_SPECS[options.targetFormat].lossless;

  const sourceChannelText =
    source.channels.length === 1
      ? ui.channelMono
      : source.channels.length === 2
        ? ui.channelStereo
        : `${formatNumber(lang, source.channels.length)} ${ui.unitChannels}`;

  const outputChannelText =
    options.channelMode === 'mono' || source.channels.length === 1 ? ui.channelMono : ui.channelStereo;

  const waveWidth = 720;
  const waveHeight = 148;
  const waveMid = waveHeight / 2;
  const peaks = processed?.waveformPeaks ?? [];
  const barStep = peaks.length > 0 ? waveWidth / peaks.length : waveWidth;
  const barW = Math.max(1.5, barStep * 0.62);

  const chartWidth = 640;
  const chartRowH = 38;
  const chartTop = 10;
  const chartLabelW = 112;
  const chartRightW = 118;
  const chartBarMaxW = chartWidth - chartLabelW - chartRightW;
  const chartHeight = chartTop * 2 + formatEstimates.length * chartRowH;

  return (
    <div className="stack" dir={textDir}>
      {/* Top KPI summary bar */}
      <div className="panel row" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {processed ? formatDuration(processed.afterMetrics.durationSec) : '--:--.-'}
          </strong>
          <span>{ui.statDuration}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {fmtFixed(lang, options.sampleRate / 1000, 1)} {ui.unitKhz}
          </strong>
          <span>{ui.statSampleRate}</span>
        </div>
        <div className="stat">
          <strong>{outputChannelText}</strong>
          <span>{ui.statChannels}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {processed ? `${fmtFixed(lang, processed.afterMetrics.peakDbfs, 1)} ${ui.unitDbfs}` : '--'}
          </strong>
          <span>{ui.statPeak}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {formatBytes(lang, selectedEstimate.estimatedBytes)}
          </strong>
          <span>{ui.statEstimatedSize}</span>
        </div>
        <div className="stat">
          <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
            {selectedEstimate.savingsFraction >= 0
              ? formatPercent(lang, selectedEstimate.savingsFraction)
              : `-${formatPercent(lang, Math.abs(selectedEstimate.savingsFraction))}`}
          </strong>
          <span>{ui.statSavingsVsWav}</span>
        </div>
      </div>

      {/* Main split layout */}
      <div className="split">
        {/* Left column: Source & Conversion Controls */}
        <div className="stack">
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconMusic size={18} aria-hidden="true" />
                {ui.sourceHeading}
              </strong>
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <IconCircleCheck size={15} aria-hidden="true" />
                {ui.localOnlyBadge}
              </span>
            </div>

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
              aria-label={ui.dropzoneAria}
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
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".wav,.mp3,.ogg,.m4a,.flac,.webm,audio/*"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              <div className="stack" style={{ alignItems: 'center', gap: '0.35rem' }}>
                <IconUpload size={22} aria-hidden="true" />
                <span style={{ fontWeight: 600 }}>{isDecoding ? ui.decodingLabel : ui.dropzoneHint}</span>
                <span className="meta">{ui.acceptedFormatsHint}</span>
              </div>
            </div>

            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={isDecoding || isEncoding}
              >
                <IconUpload size={17} aria-hidden="true" />
                {ui.chooseFileBtn}
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleLoadSample}
                disabled={isDecoding || isEncoding}
              >
                <IconSparkles size={17} aria-hidden="true" />
                {ui.loadSampleBtn}
              </button>
            </div>

            <div
              className="row"
              style={{
                flexWrap: 'wrap',
                gap: '0.5rem',
                paddingTop: '0.5rem',
                borderTop: '1px solid var(--line, #e2e8f0)',
              }}
            >
              <span className="meta">
                {ui.activeFileLabel}{' '}
                <strong style={{ color: 'var(--fg, inherit)' }}>{source.name}</strong>
              </span>
              <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {formatBytes(lang, source.fileSizeBytes)} · {sourceChannelText} ·{' '}
                {fmtFixed(lang, source.sampleRate / 1000, 1)} {ui.unitKhz}
                {source.wavHeader ? ` · ${source.wavHeader.bitsPerSample}-bit` : ''}
              </span>
            </div>
          </section>

          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconAdjustments size={18} aria-hidden="true" />
                {ui.settingsHeading}
              </strong>
              <button type="button" className="btn" onClick={handleReset} disabled={isEncoding}>
                <IconRefresh size={16} aria-hidden="true" />
                {common.reset}
              </button>
            </div>

            {/* Target format selector */}
            <div className="stack" style={{ gap: '0.4rem' }}>
              <label htmlFor="target-format-select" className="meta">
                {ui.targetFormatLabel}
              </label>
              <select
                id="target-format-select"
                value={options.targetFormat}
                onChange={(e) =>
                  setOptions((prev) => ({
                    ...prev,
                    targetFormat: e.target.value as TargetFormat,
                  }))
                }
                disabled={isEncoding}
              >
                {TARGET_FORMATS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {formatLabel(fmt, ui)}
                  </option>
                ))}
              </select>

              {/* Honest browser codec availability badge */}
              <div
                className="row"
                style={{
                  justifyContent: 'flex-start',
                  gap: '0.45rem',
                  fontSize: '0.88rem',
                  color: selectedAvailable ? 'var(--accent, #0f766e)' : '#b45309',
                }}
              >
                {selectedAvailable ? (
                  <IconCheck size={16} aria-hidden="true" />
                ) : (
                  <IconInfoCircle size={16} aria-hidden="true" />
                )}
                <span>
                  {selectedAvailable
                    ? options.targetFormat === 'wav16' || options.targetFormat === 'wav24'
                      ? ui.badgeNativeInstant
                      : ui.badgeNativeRecorder
                    : ui.badgeFfmpegOnly}
                </span>
              </div>
            </div>

            {/* Lossy bitrate & CBR/VBR */}
            {isLossy && (
              <div className="pair">
                <label className="stack" style={{ gap: '0.3rem' }}>
                  <span className="meta">{ui.bitrateLabel}</span>
                  <select
                    value={options.bitrateKbps}
                    onChange={(e) =>
                      setOptions((prev) => ({ ...prev, bitrateKbps: Number(e.target.value) }))
                    }
                    disabled={isEncoding}
                  >
                    {LOSSY_BITRATES.map((br) => (
                      <option key={br} value={br}>
                        {formatNumber(lang, br)} {ui.unitKbps}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="stack" style={{ gap: '0.3rem' }}>
                  <span className="meta">{ui.bitrateModeLabel}</span>
                  <select
                    value={options.bitrateMode}
                    onChange={(e) =>
                      setOptions((prev) => ({
                        ...prev,
                        bitrateMode: e.target.value as BitrateMode,
                      }))
                    }
                    disabled={isEncoding}
                  >
                    <option value="cbr">{ui.modeCbr}</option>
                    <option value="vbr">{ui.modeVbr}</option>
                  </select>
                </label>
              </div>
            )}

            {/* Sample rate & channels */}
            <div className="pair">
              <label className="stack" style={{ gap: '0.3rem' }}>
                <span className="meta">{ui.sampleRateLabel}</span>
                <select
                  value={options.sampleRate}
                  onChange={(e) =>
                    setOptions((prev) => ({
                      ...prev,
                      sampleRate: Number(e.target.value) as SampleRateOption,
                    }))
                  }
                  disabled={isEncoding}
                >
                  {SAMPLE_RATES.map((sr) => (
                    <option key={sr} value={sr}>
                      {formatNumber(lang, sr)} {ui.unitHz}
                    </option>
                  ))}
                </select>
              </label>

              <label className="stack" style={{ gap: '0.3rem' }}>
                <span className="meta">{ui.channelModeLabel}</span>
                <select
                  value={options.channelMode}
                  onChange={(e) =>
                    setOptions((prev) => ({
                      ...prev,
                      channelMode: e.target.value as ChannelMode,
                    }))
                  }
                  disabled={isEncoding}
                >
                  <option value="keep">{ui.channelKeep}</option>
                  <option value="mono">{ui.channelMono}</option>
                </select>
              </label>
            </div>

            {/* Peak Normalization */}
            <div
              className="stack"
              style={{
                gap: '0.5rem',
                paddingTop: '0.6rem',
                borderTop: '1px solid var(--line, #e2e8f0)',
              }}
            >
              <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={options.normalizeEnabled}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, normalizeEnabled: e.target.checked }))
                  }
                  disabled={isEncoding}
                />
                <span>{ui.normalizeLabel}</span>
              </label>

              {options.normalizeEnabled && (
                <Range
                  label={ui.normalizeTargetLabel}
                  value={options.normalizePeakDb}
                  min={MIN_NORMALIZE_PEAK_DB}
                  max={MAX_NORMALIZE_PEAK_DB}
                  step={0.5}
                  unit={` ${ui.unitDbfs}`}
                  onChange={(val) => setOptions((prev) => ({ ...prev, normalizePeakDb: val }))}
                />
              )}

              {processed && options.normalizeEnabled && (
                <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {ui.appliedGainLabel}: {fmtSignedDb(lang, processed.appliedGainDb)} {ui.unitDb}
                </span>
              )}
            </div>

            {/* Fades */}
            <div className="pair">
              <Range
                label={ui.fadeInLabel}
                value={options.fadeInSec}
                min={MIN_FADE_SEC}
                max={MAX_FADE_SEC}
                step={0.1}
                unit={` ${ui.unitSec}`}
                onChange={(val) => setOptions((prev) => ({ ...prev, fadeInSec: val }))}
              />
              <Range
                label={ui.fadeOutLabel}
                value={options.fadeOutSec}
                min={MIN_FADE_SEC}
                max={MAX_FADE_SEC}
                step={0.1}
                unit={` ${ui.unitSec}`}
                onChange={(val) => setOptions((prev) => ({ ...prev, fadeOutSec: val }))}
              />
            </div>

            {/* Primary conversion action */}
            <div className="actions">
              {!isEncoding ? (
                <button
                  type="button"
                  className="btn primary"
                  onClick={handleConvertAndDownload}
                  disabled={!validation.ok || !processed || isDecoding || !selectedAvailable}
                >
                  <IconArrowsExchange size={18} aria-hidden="true" />
                  {options.targetFormat === 'wav16' || options.targetFormat === 'wav24'
                    ? ui.exportWavBtn
                    : ui.exportNativeBtn.replace('{format}', formatLabel(options.targetFormat, ui))}
                </button>
              ) : (
                <button type="button" className="btn" onClick={cancelEncoding}>
                  <IconPlayerStop size={18} aria-hidden="true" />
                  {ui.cancelExportBtn} ({Math.round(encodeProgress)}%)
                </button>
              )}

              {exported && (
                <a className="btn" href={exported.url} download={exported.fileName}>
                  <IconDownload size={17} aria-hidden="true" />
                  {common.download} ({formatBytes(lang, exported.bytes)})
                </a>
              )}
            </div>

            {activeError && (
              <div
                role="alert"
                className="panel"
                style={{
                  borderColor: '#dc2626',
                  color: '#b91c1c',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                }}
              >
                <IconAlertTriangle size={18} aria-hidden="true" />
                <span>{activeError}</span>
              </div>
            )}

            {statusMsg && !activeError && (
              <p className="meta" role="status" aria-live="polite" style={{ margin: 0 }}>
                {statusMsg}
              </p>
            )}
          </section>
        </div>

        {/* Right column: Live player, Waveform SVG, Size Comparison Chart & FFmpeg CLI */}
        <div className="stack">
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconWaveSine size={18} aria-hidden="true" />
                {ui.waveformHeading}
              </strong>
              <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {processed
                  ? `${ui.statRms}: ${fmtFixed(lang, processed.afterMetrics.rmsDbfs, 1)} ${ui.unitDbfs}`
                  : ''}
              </span>
            </div>

            <svg
              viewBox={`0 0 ${waveWidth} ${waveHeight}`}
              width="100%"
              height="auto"
              role="img"
              aria-label={ui.waveformAria}
              style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', display: 'block' }}
            >
              <line
                x1="0"
                y1={waveMid}
                x2={waveWidth}
                y2={waveMid}
                stroke="currentColor"
                strokeOpacity="0.2"
                strokeWidth="1"
              />
              {peaks.map((peak, idx) => {
                const halfH = Math.max(2, peak * (waveMid - 10));
                const x = idx * barStep + (barStep - barW) / 2;
                return (
                  <rect
                    key={idx}
                    x={x}
                    y={waveMid - halfH}
                    width={barW}
                    height={halfH * 2}
                    rx={Math.min(2, barW / 2)}
                    fill="var(--accent, #0ea5e9)"
                    fillOpacity={peak > 0.88 ? 0.95 : 0.78}
                  />
                );
              })}
            </svg>

            {previewUrl && (
              <div className="stack" style={{ gap: '0.3rem' }}>
                <span className="meta">{ui.previewPlayerLabel}</span>
                <audio controls src={previewUrl} style={{ width: '100%' }} />
              </div>
            )}
          </section>

          <section className="panel stack">
            <strong>{ui.sizeChartHeading}</strong>
            <p className="meta" style={{ margin: 0 }}>
              {ui.sizeChartHint}
            </p>
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              width="100%"
              height="auto"
              role="img"
              aria-label={ui.sizeChartAria}
              style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', display: 'block' }}
            >
              {formatEstimates.map((item, idx) => {
                const y = chartTop + idx * chartRowH;
                const ratio = item.estimatedBytes / maxEstimateBytes;
                const barWidth = Math.max(4, ratio * chartBarMaxW);
                const selected = item.id === options.targetFormat;
                return (
                  <g key={item.id}>
                    <text
                      x={0}
                      y={y + 20}
                      fontSize="13"
                      fontWeight={selected ? 700 : 500}
                      fill="currentColor"
                    >
                      {formatLabel(item.id, ui)}
                    </text>
                    <rect
                      x={chartLabelW}
                      y={y + 6}
                      width={chartBarMaxW}
                      height={20}
                      rx={6}
                      fill="currentColor"
                      fillOpacity="0.08"
                    />
                    <rect
                      x={chartLabelW}
                      y={y + 6}
                      width={barWidth}
                      height={20}
                      rx={6}
                      fill={selected ? 'var(--accent, #0ea5e9)' : item.lossless ? '#64748b' : '#10b981'}
                    />
                    <text
                      x={chartLabelW + chartBarMaxW + 8}
                      y={y + 20}
                      fontSize="12"
                      fill="currentColor"
                      fontWeight={selected ? 700 : 400}
                    >
                      {formatBytes(lang, item.estimatedBytes)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </section>

          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong>{ui.ffmpegHeading}</strong>
              <Copy text={ffmpegCommand} common={common} />
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.ffmpegHint}
            </p>
            <code className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
              {ffmpegCommand}
            </code>
          </section>
        </div>
      </div>

      {/* Format Comparison & Compatibility Matrix */}
      <section className="panel stack">
        <strong>{ui.matrixHeading}</strong>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colFormat}</th>
                <th>{ui.colBitrate}</th>
                <th>{ui.colEstSize}</th>
                <th>{ui.colSavings}</th>
                <th>{ui.colRatio}</th>
                <th>{ui.colBrowser}</th>
                <th>{ui.colIos}</th>
                <th>{ui.colAndroid}</th>
                <th>{ui.colWeb}</th>
                <th>{ui.colDiscord}</th>
                <th>{ui.colPodcast}</th>
              </tr>
            </thead>
            <tbody>
              {formatEstimates.map((item) => {
                const selected = item.id === options.targetFormat;
                const avail = codecMap[item.id].supported;
                return (
                  <tr
                    key={item.id}
                    style={{
                      fontWeight: selected ? 600 : undefined,
                      background: selected ? 'rgba(14, 165, 233, 0.08)' : undefined,
                    }}
                  >
                    <td>{formatLabel(item.id, ui)}</td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, Math.round(item.bitrateKbps))} {ui.unitKbps}
                    </td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {formatBytes(lang, item.estimatedBytes)}
                    </td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {item.savingsFraction >= 0
                        ? formatPercent(lang, item.savingsFraction)
                        : `-${formatPercent(lang, Math.abs(item.savingsFraction))}`}
                    </td>
                    <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtFixed(lang, item.compressionRatio, 2)}x
                    </td>
                    <td>{avail ? ui.statusAvailable : ui.statusFfmpeg}</td>
                    <td>{compatLabel(item.compat.ios, ui)}</td>
                    <td>{compatLabel(item.compat.android, ui)}</td>
                    <td>{compatLabel(item.compat.web, ui)}</td>
                    <td>{compatLabel(item.compat.discord, ui)}</td>
                    <td>{compatLabel(item.compat.podcast, ui)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
