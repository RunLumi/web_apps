import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconArrowsExchange,
  IconCheck,
  IconDownload,
  IconPhotoUp,
  IconRestore,
  IconShieldCheck,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  ACCEPTED_EXTENSIONS,
  ACCEPTED_IMAGE_MIMES,
  buildDataUri,
  buildDownloadFilename,
  buildSnippet,
  bytesToBase64,
  calculateOptimizedDimensions,
  computePayloadStats,
  decodeImageDataUri,
  formatByteSize,
  MAX_OPTIMIZE_DIM,
  MAX_QUALITY_PCT,
  mimeToExtension,
  MIN_OPTIMIZE_DIM,
  MIN_QUALITY_PCT,
  OPTIMIZE_FORMATS,
  resolveOptimizeMime,
  SAMPLE_HEIGHT,
  SAMPLE_IMAGE_NAME,
  SAMPLE_WIDTH,
  SNIPPET_TABS,
  truncateForPreview,
  validateImageFileMeta,
  type OptimizeFormat,
  type ReactOutputMode,
  type SnippetTab,
} from './datauri';

type ToolMode = 'encode' | 'decode';

type SourceAsset = {
  name: string;
  mime: string;
  bytes: Uint8Array;
  width: number;
  height: number;
  isSample: boolean;
  previewUrl: string;
};

type EncodedAsset = {
  mime: string;
  bytes: Uint8Array;
  rawBase64: string;
  dataUri: string;
  width: number;
  height: number;
  previewUrl: string;
  downloadName: string;
  downloadUrl: string;
};

const CHECKERBOARD_STYLE = {
  backgroundImage:
    'linear-gradient(45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.22) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.22) 75%)',
  backgroundSize: '16px 16px',
  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
} as const;

const FALLBACK_SAMPLE_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function drawSampleBadgeBlob(): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = SAMPLE_WIDTH;
    canvas.height = SAMPLE_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas unavailable'));
      return;
    }

    const grad = ctx.createLinearGradient(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.55, '#1d4ed8');
    grad.addColorStop(1, '#06b6d4');

    // Rounded badge backdrop
    const r = 24;
    ctx.beginPath();
    ctx.moveTo(r, 4);
    ctx.lineTo(SAMPLE_WIDTH - r, 4);
    ctx.quadraticCurveTo(SAMPLE_WIDTH - 4, 4, SAMPLE_WIDTH - 4, r);
    ctx.lineTo(SAMPLE_WIDTH - 4, SAMPLE_HEIGHT - r);
    ctx.quadraticCurveTo(SAMPLE_WIDTH - 4, SAMPLE_HEIGHT - 4, SAMPLE_WIDTH - r, SAMPLE_HEIGHT - 4);
    ctx.lineTo(r, SAMPLE_HEIGHT - 4);
    ctx.quadraticCurveTo(4, SAMPLE_HEIGHT - 4, 4, SAMPLE_HEIGHT - r);
    ctx.lineTo(4, r);
    ctx.quadraticCurveTo(4, 4, r, 4);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle concentric geometric rings
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(64, 64, 42, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.38)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(64, 64, 30, -Math.PI * 0.3, Math.PI * 1.15);
    ctx.stroke();

    // Crisp center diamond prism
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(64, 28);
    ctx.lineTo(96, 64);
    ctx.lineTo(64, 100);
    ctx.lineTo(32, 64);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.moveTo(64, 42);
    ctx.lineTo(82, 64);
    ctx.lineTo(64, 86);
    ctx.lineTo(46, 64);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(64, 64, 7, 0, Math.PI * 2);
    ctx.fill();

    canvas.toBlob((blob) => {
      canvas.width = 0;
      canvas.height = 0;
      if (blob) resolve(blob);
      else reject(new Error('Sample blob failed'));
    }, 'image/png');
  });
}

function loadImageDimensions(bytes: Uint8Array, mime: string): Promise<{ width: number; height: number; img: HTMLImageElement }> {
  return new Promise((resolve, reject) => {
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const blob = new Blob([buffer], { type: mime });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({
        width: img.naturalWidth || 0,
        height: img.naturalHeight || 0,
        img,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Image decode failed'));
    };
    img.src = url;
  });
}

function makeBlobUrl(bytes: Uint8Array, mime: string): string {
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return URL.createObjectURL(new Blob([buffer], { type: mime }));
}

function formatRatioPercent(lang: string, ratio: number): string {
  const formatter = new Intl.NumberFormat(lang, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return formatter.format(Number.isFinite(ratio) ? ratio : 0);
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<ToolMode>('encode');
  const [over, setOver] = useState<boolean>(false);

  const [source, setSource] = useState<SourceAsset | null>(null);
  const [altText, setAltText] = useState<string>(ui.sampleDefaultAlt);
  const [fileError, setFileError] = useState<string>('');
  const [encodeError, setEncodeError] = useState<string>('');
  const [isEncoding, setIsEncoding] = useState<boolean>(false);

  const [optimizerEnabled, setOptimizerEnabled] = useState<boolean>(false);
  const [maxDimension, setMaxDimension] = useState<number>(256);
  const [targetFormat, setTargetFormat] = useState<OptimizeFormat>('original');
  const [qualityPct, setQualityPct] = useState<number>(82);

  const [encoded, setEncoded] = useState<EncodedAsset | null>(null);
  const [activeTab, setActiveTab] = useState<SnippetTab>('datauri');
  const [reactMode, setReactMode] = useState<ReactOutputMode>('jsx');

  const [decodeInput, setDecodeInput] = useState<string>('');
  const [decodedUrl, setDecodedUrl] = useState<string>('');

  const loadSampleAsset = useCallback(async () => {
    setFileError('');
    setEncodeError('');
    try {
      const blob = await drawSampleBadgeBlob();
      const buffer = await blob.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const previewUrl = makeBlobUrl(bytes, 'image/png');
      setSource((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return {
          name: SAMPLE_IMAGE_NAME,
          mime: 'image/png',
          bytes,
          width: SAMPLE_WIDTH,
          height: SAMPLE_HEIGHT,
          isSample: true,
          previewUrl,
        };
      });
      setAltText(ui.sampleDefaultAlt);
    } catch {
      setEncodeError(ui.errorImageLoad);
    }
  }, [ui.errorImageLoad, ui.sampleDefaultAlt]);

  // Auto-load the crisp 128×128 procedural geometric badge on first mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const blob = await drawSampleBadgeBlob();
        if (!active) return;
        const buffer = await blob.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const previewUrl = makeBlobUrl(bytes, 'image/png');
        setSource((prev) => {
          if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
          return {
            name: SAMPLE_IMAGE_NAME,
            mime: 'image/png',
            bytes,
            width: SAMPLE_WIDTH,
            height: SAMPLE_HEIGHT,
            isSample: true,
            previewUrl,
          };
        });
      } catch {
        if (active) setEncodeError(ui.errorImageLoad);
      }
    })();
    return () => {
      active = false;
    };
  }, [ui.errorImageLoad]);

  // Clean up source object URL on unmount
  useEffect(() => {
    return () => {
      if (source?.previewUrl) URL.revokeObjectURL(source.previewUrl);
    };
  }, [source?.previewUrl]);

  // Encode source image (with optional canvas resize + format conversion)
  useEffect(() => {
    if (!source) {
      setEncoded((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        if (prev?.downloadUrl) URL.revokeObjectURL(prev.downloadUrl);
        return null;
      });
      setEncodeError('');
      setIsEncoding(false);
      return;
    }

    let cancelled = false;
    let nextPreviewUrl = '';
    let nextDownloadUrl = '';
    setIsEncoding(true);
    setEncodeError('');

    const timer = window.setTimeout(async () => {
      try {
        let outBytes = source.bytes;
        let outMime = source.mime;
        let outWidth = source.width;
        let outHeight = source.height;

        const chosenMime = resolveOptimizeMime(targetFormat, source.mime);
        const shouldCanvasProcess = optimizerEnabled && chosenMime !== 'image/svg+xml';

        if (shouldCanvasProcess) {
          const loaded = await loadImageDimensions(source.bytes, source.mime);
          if (cancelled) return;
          const dims = calculateOptimizedDimensions(
            loaded.width || source.width,
            loaded.height || source.height,
            maxDimension,
          );
          const canvas = document.createElement('canvas');
          canvas.width = dims.width;
          canvas.height = dims.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Canvas 2D unavailable');
          }

          if (chosenMime === 'image/jpeg') {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, dims.width, dims.height);
          }

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(loaded.img, 0, 0, dims.width, dims.height);

          const quality = chosenMime === 'image/png' ? undefined : qualityPct / 100;
          const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, chosenMime, quality),
          );
          canvas.width = 0;
          canvas.height = 0;

          if (cancelled) return;
          if (!blob) {
            setEncodeError(ui.errorOptimize);
            setIsEncoding(false);
            return;
          }

          outBytes = new Uint8Array(await blob.arrayBuffer());
          outMime = blob.type || chosenMime;
          outWidth = dims.width;
          outHeight = dims.height;
        }

        const rawBase64 = bytesToBase64(outBytes);
        const dataUri = buildDataUri(outMime, rawBase64);
        nextPreviewUrl = makeBlobUrl(outBytes, outMime);
        nextDownloadUrl = makeBlobUrl(outBytes, outMime);
        const ext = mimeToExtension(outMime);
        const downloadName = buildDownloadFilename(source.name, ext);

        if (cancelled) {
          URL.revokeObjectURL(nextPreviewUrl);
          URL.revokeObjectURL(nextDownloadUrl);
          return;
        }

        setEncoded((prev) => {
          if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
          if (prev?.downloadUrl) URL.revokeObjectURL(prev.downloadUrl);
          return {
            mime: outMime,
            bytes: outBytes,
            rawBase64,
            dataUri,
            width: outWidth,
            height: outHeight,
            previewUrl: nextPreviewUrl,
            downloadName,
            downloadUrl: nextDownloadUrl,
          };
        });
        setIsEncoding(false);
      } catch {
        if (nextPreviewUrl) URL.revokeObjectURL(nextPreviewUrl);
        if (nextDownloadUrl) URL.revokeObjectURL(nextDownloadUrl);
        if (!cancelled) {
          setEncodeError(ui.errorOptimize);
          setIsEncoding(false);
        }
      }
    }, 80);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [source, optimizerEnabled, maxDimension, targetFormat, qualityPct, ui.errorOptimize]);

  // Clean up encoded object URLs on unmount
  useEffect(() => {
    return () => {
      if (encoded?.previewUrl) URL.revokeObjectURL(encoded.previewUrl);
      if (encoded?.downloadUrl) URL.revokeObjectURL(encoded.downloadUrl);
    };
  }, [encoded?.previewUrl, encoded?.downloadUrl]);

  const handleFile = useCallback(
    async (file: File) => {
      setFileError('');
      setEncodeError('');
      const meta = validateImageFileMeta(file.name, file.type, file.size);
      if (!meta.ok) {
        if (meta.error === 'empty') setFileError(ui.errorFileEmpty);
        else if (meta.error === 'too_large') setFileError(ui.errorFileTooLarge);
        else setFileError(ui.errorFileType);
        return;
      }

      try {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const dims = await loadImageDimensions(bytes, meta.value.mime);
        const previewUrl = makeBlobUrl(bytes, meta.value.mime);

        setSource((prev) => {
          if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
          return {
            name: file.name,
            mime: meta.value.mime,
            bytes,
            width: dims.width,
            height: dims.height,
            isSample: false,
            previewUrl,
          };
        });
        const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
        setAltText(baseName || ui.sampleDefaultAlt);
      } catch {
        setFileError(ui.errorImageLoad);
      }
    },
    [ui.errorFileEmpty, ui.errorFileTooLarge, ui.errorFileType, ui.errorImageLoad, ui.sampleDefaultAlt],
  );

  const handleClearSource = useCallback(() => {
    setFileError('');
    setEncodeError('');
    setSource((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
  }, []);

  const handleReset = useCallback(() => {
    setOptimizerEnabled(false);
    setMaxDimension(256);
    setTargetFormat('original');
    setQualityPct(82);
    setActiveTab('datauri');
    setReactMode('jsx');
    void loadSampleAsset();
  }, [loadSampleAsset]);

  const stats = useMemo(() => {
    if (!encoded || !source) return null;
    return computePayloadStats(
      encoded.bytes.length,
      encoded.rawBase64,
      encoded.dataUri,
      optimizerEnabled ? source.bytes.length : undefined,
    );
  }, [encoded, source, optimizerEnabled]);

  const activeSnippet = useMemo(() => {
    if (!encoded) return '';
    return buildSnippet(activeTab, {
      dataUri: encoded.dataUri,
      rawBase64: encoded.rawBase64,
      mime: encoded.mime,
      width: encoded.width,
      height: encoded.height,
      binaryBytes: encoded.bytes.length,
      altText,
      reactMode,
    });
  }, [encoded, activeTab, altText, reactMode]);

  const previewChunk = useMemo(() => truncateForPreview(activeSnippet), [activeSnippet]);

  const snippetTxtFilename = useMemo(() => {
    const base = source?.name ?? SAMPLE_IMAGE_NAME;
    const suffix = activeTab === 'react' ? reactMode : activeTab;
    return buildDownloadFilename(base.replace(/\.[^.]+$/, '') + '-' + suffix, 'txt');
  }, [source?.name, activeTab, reactMode]);

  const decodeResult = useMemo(() => {
    if (!decodeInput.trim()) return null;
    return decodeImageDataUri(decodeInput);
  }, [decodeInput]);

  const decoded = decodeResult && decodeResult.ok ? decodeResult.value : null;

  const decodeErrorMessage = useMemo(() => {
    if (!decodeResult || decodeResult.ok) return '';
    if (decodeResult.error === 'empty') return ui.errorDecodeEmpty;
    if (decodeResult.error === 'too_large') return ui.errorDecodeTooLarge;
    if (decodeResult.error === 'invalid_format') return ui.errorDecodeFormat;
    if (decodeResult.error === 'unsupported_mime') return ui.errorDecodeMime;
    if (decodeResult.error === 'missing_base64_flag') return ui.errorDecodeFlag;
    return ui.errorDecodeBase64;
  }, [
    decodeResult,
    ui.errorDecodeBase64,
    ui.errorDecodeEmpty,
    ui.errorDecodeFlag,
    ui.errorDecodeFormat,
    ui.errorDecodeMime,
    ui.errorDecodeTooLarge,
  ]);

  // Create safe Blob download URL for decoded image bytes
  useEffect(() => {
    if (!decoded) {
      setDecodedUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return '';
      });
      return;
    }
    const url = makeBlobUrl(decoded.bytes, decoded.mime);
    setDecodedUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [decoded]);

  const tabLabels: Record<SnippetTab, string> = {
    datauri: ui.tabDataUri,
    raw: ui.tabRaw,
    html: ui.tabHtml,
    css: ui.tabCss,
    markdown: ui.tabMarkdown,
    react: ui.tabReact,
  };

  const formatLabels: Record<OptimizeFormat, string> = {
    original: ui.formatOriginal,
    'image/webp': ui.formatWebp,
    'image/png': ui.formatPng,
    'image/jpeg': ui.formatJpeg,
  };

  const effectiveTargetMime = source
    ? resolveOptimizeMime(targetFormat, source.mime)
    : targetFormat === 'original'
      ? ui.badgeMimeFallback
      : targetFormat;

  const canShowQuality =
    optimizerEnabled &&
    (effectiveTargetMime === 'image/webp' || effectiveTargetMime === 'image/jpeg');

  const savingsMessage = useMemo(() => {
    if (!stats || !optimizerEnabled || !source) return '';
    if (stats.savingsBytes > 0) {
      return ui.savingsPositive
        .replace('{bytes}', formatByteSize(stats.savingsBytes))
        .replace('{percent}', formatRatioPercent(lang, stats.savingsRatio));
    }
    if (stats.savingsBytes < 0) {
      return ui.savingsLarger
        .replace('{bytes}', formatByteSize(Math.abs(stats.savingsBytes)))
        .replace('{percent}', formatRatioPercent(lang, Math.abs(stats.savingsRatio)));
    }
    return ui.savingsZero;
  }, [stats, optimizerEnabled, source, lang, ui.savingsLarger, ui.savingsPositive, ui.savingsZero]);

  const warningText = useMemo(() => {
    if (!stats || stats.warningLevel === 'ok') return '';
    const template = stats.warningLevel === 'critical' ? ui.warnCritical : ui.warnModerate;
    return template.replace('{size}', formatByteSize(stats.dataUriBytes));
  }, [stats, ui.warnCritical, ui.warnModerate]);

  const displayError = fileError || encodeError;

  return (
    <div className="stack">
      <div className="panel">
        <div className="actions" role="tablist" style={{ flexWrap: 'wrap' }}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'encode'}
            className={mode === 'encode' ? 'btn primary' : 'btn'}
            onClick={() => setMode('encode')}
          >
            <IconPhotoUp size={18} aria-hidden />
            {ui.modeEncode}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'decode'}
            className={mode === 'decode' ? 'btn primary' : 'btn'}
            onClick={() => setMode('decode')}
          >
            <IconArrowsExchange size={18} aria-hidden />
            {ui.modeDecode}
          </button>
        </div>
      </div>

      {mode === 'encode' ? (
        <div className="split">
          <div className="stack">
            <div className="panel stack">
              <h2>{ui.sourceHeading}</h2>
              <div
                className={'drop' + (over ? ' over' : '')}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOver(true);
                }}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setOver(false);
                  if (e.dataTransfer.files.length) void handleFile(e.dataTransfer.files[0]);
                }}
              >
                {source ? (
                  <div
                    style={{
                      ...CHECKERBOARD_STYLE,
                      width: 112,
                      height: 112,
                      marginInline: 'auto',
                      borderRadius: 12,
                      border: '1px solid var(--line, rgba(148,163,184,0.35))',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 6,
                      overflow: 'hidden',
                    }}
                  >
                    <img
                      src={source.previewUrl}
                      alt={ui.sourcePreviewAria}
                      style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                    />
                  </div>
                ) : (
                  <IconPhotoUp size={32} color="var(--blue)" aria-hidden />
                )}

                <p>
                  {source
                    ? source.isSample
                      ? ui.sampleLoaded
                      : source.name
                    : ui.dropPrompt}
                </p>

                {source && (
                  <span className="meta" dir="ltr">
                    {`${source.width} × ${source.height}${ui.pxUnit} · ${source.mime} · ${formatByteSize(source.bytes.length)}`}
                  </span>
                )}

                <div className="actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
                  <label>
                    <span className="file-btn">
                      {ui.chooseFile}
                      <input
                        type="file"
                        accept={[...ACCEPTED_IMAGE_MIMES, ...ACCEPTED_EXTENSIONS].join(',')}
                        onChange={(e) => {
                          if (e.target.files?.length) void handleFile(e.target.files[0]);
                          e.target.value = '';
                        }}
                      />
                    </span>
                  </label>
                  <button type="button" className="btn" onClick={() => void loadSampleAsset()}>
                    <IconSparkles size={17} aria-hidden />
                    {ui.loadSample}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={handleClearSource}
                    disabled={!source}
                  >
                    {ui.clearSource}
                  </button>
                </div>
                <span className="meta">{ui.formatsHint}</span>
              </div>

              {displayError && <p role="alert">{displayError}</p>}

              <label>
                {ui.altTextLabel}
                <input
                  type="text"
                  value={altText}
                  placeholder={ui.altTextPlaceholder}
                  onChange={(e) => setAltText(e.target.value)}
                />
              </label>
            </div>

            <div className="panel stack">
              <h2>{ui.optimizerHeading}</h2>
              <label className="row" style={{ justifyContent: 'flex-start', gap: 10 }}>
                <input
                  type="checkbox"
                  checked={optimizerEnabled}
                  onChange={(e) => setOptimizerEnabled(e.target.checked)}
                />
                <span>{ui.optimizerEnable}</span>
              </label>
              <p className="meta">{ui.optimizerHint}</p>

              <Range
                label={ui.maxDimensionLabel}
                min={MIN_OPTIMIZE_DIM}
                max={MAX_OPTIMIZE_DIM}
                step={16}
                value={maxDimension}
                unit={ui.pxUnit}
                onChange={setMaxDimension}
              />

              <label>
                {ui.outputFormatLabel}
                <select
                  value={targetFormat}
                  onChange={(e) => setTargetFormat(e.target.value as OptimizeFormat)}
                >
                  {OPTIMIZE_FORMATS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {formatLabels[fmt]}
                    </option>
                  ))}
                </select>
              </label>

              {canShowQuality && (
                <Range
                  label={ui.qualityLabel}
                  min={MIN_QUALITY_PCT}
                  max={MAX_QUALITY_PCT}
                  step={1}
                  value={qualityPct}
                  unit={ui.percentUnit}
                  onChange={setQualityPct}
                />
              )}

              {optimizerEnabled && effectiveTargetMime === 'image/jpeg' && (
                <p className="meta">{ui.jpegBgNote}</p>
              )}

              {optimizerEnabled && savingsMessage && (
                <p className="meta" role="status">
                  {savingsMessage}
                </p>
              )}

              <div className="actions">
                <button type="button" className="btn" onClick={handleReset}>
                  <IconRestore size={18} aria-hidden />
                  {common.reset}
                </button>
              </div>
            </div>
          </div>

          <div className="stack panel" aria-live="polite">
            <h2>{ui.outputHeading}</h2>

            {encoded && stats ? (
              <>
                {stats.warningLevel !== 'ok' && (
                  <div
                    role="status"
                    style={{
                      display: 'flex',
                      gap: 10,
                      alignItems: 'flex-start',
                      padding: 12,
                      borderRadius: 10,
                      border:
                        stats.warningLevel === 'critical'
                          ? '1px solid rgba(220, 38, 38, 0.45)'
                          : '1px solid rgba(217, 119, 6, 0.45)',
                      background:
                        stats.warningLevel === 'critical'
                          ? 'rgba(220, 38, 38, 0.08)'
                          : 'rgba(217, 119, 6, 0.08)',
                    }}
                  >
                    <IconAlertTriangle
                      size={18}
                      aria-hidden
                      style={{ flexShrink: 0, marginTop: 2 }}
                    />
                    <span className="meta" style={{ color: 'inherit' }}>
                      {warningText}
                    </span>
                  </div>
                )}

                <div className="pair">
                  <div className="stat">
                    <span>{ui.statBinaryBytes}</span>
                    <strong dir="ltr">{formatByteSize(stats.binaryBytes)}</strong>
                  </div>
                  <div className="stat">
                    <span>{ui.statBase64Bytes}</span>
                    <strong dir="ltr">{formatByteSize(stats.dataUriBytes)}</strong>
                  </div>
                  <div className="stat">
                    <span>{ui.statOverhead}</span>
                    <strong dir="ltr">
                      {`+${formatRatioPercent(lang, stats.dataUriOverheadRatio)}`}
                    </strong>
                  </div>
                  <div className="stat">
                    <span>{ui.statOutputSize}</span>
                    <strong dir="ltr">
                      {`${encoded.width} × ${encoded.height}${ui.pxUnit} · ${encoded.mime}`}
                    </strong>
                  </div>
                </div>

                <div
                  className="actions"
                  role="tablist"
                  aria-label={ui.snippetTabsAria}
                  style={{ flexWrap: 'wrap' }}
                >
                  {SNIPPET_TABS.map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === tab}
                      className={activeTab === tab ? 'btn primary' : 'btn'}
                      onClick={() => setActiveTab(tab)}
                    >
                      {tabLabels[tab]}
                    </button>
                  ))}
                </div>

                {activeTab === 'react' && (
                  <div className="actions" style={{ flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={reactMode === 'jsx' ? 'btn primary' : 'btn'}
                      aria-pressed={reactMode === 'jsx'}
                      onClick={() => setReactMode('jsx')}
                    >
                      {ui.reactModeJsx}
                    </button>
                    <button
                      type="button"
                      className={reactMode === 'json' ? 'btn primary' : 'btn'}
                      aria-pressed={reactMode === 'json'}
                      onClick={() => setReactMode('json')}
                    >
                      {ui.reactModeJson}
                    </button>
                  </div>
                )}

                <pre
                  dir="ltr"
                  className="output"
                  style={{
                    margin: 0,
                    maxHeight: 240,
                    overflow: 'auto',
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere',
                    fontSize: 12,
                  }}
                >
                  <code>{isEncoding ? ui.encodingLabel : previewChunk.text}</code>
                </pre>

                {previewChunk.truncated && (
                  <p className="meta">
                    {ui.truncatedNotice
                      .replace('{shown}', String(previewChunk.text.length))
                      .replace('{total}', String(previewChunk.totalChars))}
                  </p>
                )}

                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <Copy text={activeSnippet} common={common}>
                    {ui.copySnippet}
                  </Copy>
                  <Download
                    text={activeSnippet}
                    name={snippetTxtFilename}
                    type="text/plain"
                    common={common}
                  />
                  <a
                    href={encoded.downloadUrl}
                    download={encoded.downloadName}
                    className="btn"
                  >
                    <IconDownload size={18} aria-hidden />
                    {`${ui.downloadImage} .${mimeToExtension(encoded.mime)}`}
                  </a>
                </div>

                <div className="stack">
                  <h3>{ui.snippetDetailsHeading}</h3>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.detailMetric}</th>
                          <th>{ui.detailValue}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>{ui.detailHeaderSize}</td>
                          <td dir="ltr">{`${stats.headerBytes} B`}</td>
                        </tr>
                        <tr>
                          <td>{ui.detailRawBase64}</td>
                          <td dir="ltr">{`${stats.base64Bytes.toLocaleString(lang)} B`}</td>
                        </tr>
                        <tr>
                          <td>{ui.detailDataUriTotal}</td>
                          <td dir="ltr">{`${stats.dataUriBytes.toLocaleString(lang)} B`}</td>
                        </tr>
                        <tr>
                          <td>{ui.detailBase64Overhead}</td>
                          <td dir="ltr">
                            {`+${formatRatioPercent(lang, stats.base64OverheadRatio)}`}
                          </td>
                        </tr>
                        <tr>
                          <td>{ui.detailDimensions}</td>
                          <td dir="ltr">
                            {`${encoded.width} × ${encoded.height}${ui.pxUnit} · ${encoded.mime}`}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : (
              <div className="preview stack" style={{ alignItems: 'center', textAlign: 'center' }}>
                <p>{ui.emptyPrompt}</p>
                <button type="button" className="btn primary" onClick={() => void loadSampleAsset()}>
                  <IconSparkles size={17} aria-hidden />
                  {ui.loadSample}
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="split">
          <div className="panel stack">
            <h2>{ui.decodeInputHeading}</h2>
            <label>
              {ui.decodeLabel}
              <textarea
                dir="ltr"
                rows={10}
                spellCheck={false}
                value={decodeInput}
                placeholder={ui.decodePlaceholder}
                onChange={(e) => setDecodeInput(e.target.value)}
                style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12 }}
              />
            </label>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                disabled={!encoded?.dataUri}
                onClick={() => {
                  if (encoded?.dataUri) setDecodeInput(encoded.dataUri);
                }}
              >
                {ui.useEncodedUri}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setDecodeInput(encoded?.dataUri || FALLBACK_SAMPLE_DATA_URI)}
              >
                <IconSparkles size={17} aria-hidden />
                {ui.loadSampleUri}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!decodeInput}
                onClick={() => setDecodeInput('')}
              >
                {ui.clearSource}
              </button>
            </div>
            {decodeErrorMessage && <p role="alert">{decodeErrorMessage}</p>}
          </div>

          <div className="panel stack" aria-live="polite">
            <h2>{ui.decodeOutputHeading}</h2>

            {decoded ? (
              <>
                {!decoded.mimeMatches ? (
                  <div
                    role="alert"
                    style={{
                      display: 'flex',
                      gap: 10,
                      alignItems: 'flex-start',
                      padding: 12,
                      borderRadius: 10,
                      border: '1px solid rgba(220, 38, 38, 0.45)',
                      background: 'rgba(220, 38, 38, 0.08)',
                    }}
                  >
                    <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>
                      {ui.mimeMismatchAlert
                        .replace('{detected}', decoded.detectedMime)
                        .replace('{declared}', decoded.mime)}
                    </span>
                  </div>
                ) : (
                  <div
                    style={{
                      ...CHECKERBOARD_STYLE,
                      width: '100%',
                      maxWidth: 360,
                      minHeight: 160,
                      marginInline: 'auto',
                      borderRadius: 12,
                      border: '1px solid var(--line, rgba(148,163,184,0.35))',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 12,
                      overflow: 'hidden',
                    }}
                  >
                    <img
                      src={decoded.normalizedDataUri}
                      alt={ui.decodePreviewAria}
                      style={{ maxWidth: '100%', maxHeight: 240, objectFit: 'contain' }}
                    />
                  </div>
                )}

                <div className="pair">
                  <div className="stat">
                    <span>{ui.statDeclaredMime}</span>
                    <strong dir="ltr">{decoded.mime}</strong>
                  </div>
                  <div className="stat">
                    <span>{ui.statDetectedMime}</span>
                    <strong dir="ltr">
                      {decoded.detectedMime === 'unknown' ? ui.unknownMime : decoded.detectedMime}
                    </strong>
                  </div>
                  <div className="stat">
                    <span>{ui.statDecodedBytes}</span>
                    <strong dir="ltr">{formatByteSize(decoded.byteLength)}</strong>
                  </div>
                  <div className="stat">
                    <span>{ui.statBase64Chars}</span>
                    <strong dir="ltr">{decoded.base64Length.toLocaleString(lang)}</strong>
                  </div>
                </div>

                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  {decodedUrl && (
                    <a
                      href={decodedUrl}
                      download={decoded.suggestedFilename}
                      className="btn primary"
                    >
                      <IconDownload size={18} aria-hidden />
                      {`${ui.downloadDecoded} .${mimeToExtension(decoded.mime)}`}
                    </a>
                  )}
                  <Copy text={decoded.normalizedDataUri} common={common}>
                    {ui.copySnippet}
                  </Copy>
                </div>

                <div className="stack">
                  <h3>{ui.decodeDetailsHeading}</h3>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.detailMetric}</th>
                          <th>{ui.detailValue}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>{ui.detailHeaderPrefix}</td>
                          <td>
                            <code className="output" dir="ltr">
                              {decoded.header}
                            </code>
                          </td>
                        </tr>
                        <tr>
                          <td>{ui.detailHeaderHex}</td>
                          <td>
                            <code className="output" dir="ltr">
                              {decoded.headerHex}
                            </code>
                          </td>
                        </tr>
                        <tr>
                          <td>{ui.detailSignatureMatch}</td>
                          <td>
                            <span
                              className="row"
                              style={{ justifyContent: 'flex-start', gap: 6 }}
                            >
                              {decoded.detectedMime === 'unknown' ? (
                                ui.sigUnknown
                              ) : decoded.mimeMatches ? (
                                <>
                                  <IconCheck size={16} aria-hidden />
                                  {ui.sigMatchYes}
                                </>
                              ) : (
                                <>
                                  <IconShieldCheck size={16} aria-hidden />
                                  {ui.sigMatchNo}
                                </>
                              )}
                            </span>
                          </td>
                        </tr>
                        <tr>
                          <td>{ui.detailSuggestedFile}</td>
                          <td dir="ltr">{decoded.suggestedFilename}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : (
              <div className="preview stack" style={{ alignItems: 'center', textAlign: 'center' }}>
                <p>{ui.decodeEmptyPrompt}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
