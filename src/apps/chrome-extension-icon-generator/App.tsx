import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
} from 'react';
import {
  IconAdjustments,
  IconCircleCheck,
  IconCode,
  IconDownload,
  IconFileDownload,
  IconInfoCircle,
  IconMoon,
  IconPhoto,
  IconRefresh,
  IconSparkles,
  IconStack2,
  IconSun,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ALL_EXT_SIZES,
  BOUNDS,
  buildActionStateSnippet,
  buildManifestV3Snippet,
  buildStoredZip,
  computeCornerRadiusPx,
  computeDisabledRgba,
  computeDrawRect,
  DEFAULT_EXT_SETTINGS,
  detectImageFormatLabel,
  DISABLED_VARIANT_SIZES,
  estimateStoredZipSize,
  getActiveExportEntries,
  iconFilename,
  iconZipPath,
  isSupportedImageInput,
  normalizeHexColor,
  STORE_SAFE_ZONE,
  validateExtSettings,
  type BackgroundMode,
  type ExtErrorCode,
  type ExtIconSize,
  type ExtIconSettings,
  type FitMode,
  type ToolbarTheme,
  type ZipEntry,
} from './extIcons';

type SourceAsset = {
  name: string;
  formatLabel: string;
  byteSize: number;
  width: number;
  height: number;
  url: string;
  img: HTMLImageElement;
  isSample: boolean;
};

type GeneratedAsset = {
  key: string;
  size: ExtIconSize;
  disabled: boolean;
  bytes: Uint8Array;
  blob: Blob;
  url: string;
};

type GeneratedAssetMap = Record<string, GeneratedAsset>;

const ERROR_UI_KEYS: Record<ExtErrorCode, string> = {
  'padding-range': 'errPaddingRange',
  'radius-range': 'errRadiusRange',
  'bg-hex': 'errBgHex',
  'disabled-opacity-range': 'errDisabledOpacityRange',
  'extension-name-length': 'errExtensionNameLength',
  'icon-dir-invalid': 'errIconDirInvalid',
};

const CHECKER_STYLE: CSSProperties = {
  backgroundColor: '#f8fafc',
  backgroundImage:
    'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), ' +
    'linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), ' +
    'linear-gradient(45deg, transparent 75%, #cbd5e1 75%), ' +
    'linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
  backgroundSize: '12px 12px',
  backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0',
};

const SAMPLE_PALETTES: ReadonlyArray<{
  primary: string;
  secondary: string;
  accent: string;
  ring: string;
}> = [
  { primary: '#2563EB', secondary: '#0EA5E9', accent: '#FDE047', ring: '#DBEAFE' },
  { primary: '#7C3AED', secondary: '#EC4899', accent: '#6EE7B7', ring: '#F3E8FF' },
  { primary: '#059669', secondary: '#0D9488', accent: '#FDBA74', ring: '#D1FAE5' },
];

function assetKey(size: ExtIconSize, disabled: boolean): string {
  return disabled ? `${size}-disabled` : String(size);
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('decode-failed'));
    img.src = src;
  });
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } catch {
      resolve(null);
    }
  });
}

function traceRoundedSquare(
  ctx: CanvasRenderingContext2D,
  size: number,
  radiusPx: number,
): void {
  const r = Math.min(size / 2, Math.max(0, radiusPx));
  ctx.beginPath();
  if (r <= 0) {
    ctx.rect(0, 0, size, size);
  } else if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(0, 0, size, size, r);
  } else {
    ctx.moveTo(r, 0);
    ctx.lineTo(size - r, 0);
    ctx.quadraticCurveTo(size, 0, size, r);
    ctx.lineTo(size, size - r);
    ctx.quadraticCurveTo(size, size, size - r, size);
    ctx.lineTo(r, size);
    ctx.quadraticCurveTo(0, size, 0, size - r);
    ctx.lineTo(0, r);
    ctx.quadraticCurveTo(0, 0, r, 0);
  }
  ctx.closePath();
}

async function renderIconVariant(
  img: HTMLImageElement,
  srcW: number,
  srcH: number,
  size: ExtIconSize,
  options: {
    fitMode: FitMode;
    paddingPct: number;
    radiusPct: number;
    bgHex: string | null;
    disabled: boolean;
    disabledOpacityPct: number;
  },
): Promise<GeneratedAsset> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', {
    alpha: options.bgHex === null || options.disabled,
    willReadFrequently: options.disabled,
  });
  if (!ctx) throw new Error('canvas-unavailable');

  ctx.clearRect(0, 0, size, size);

  const radiusPx = computeCornerRadiusPx(size, options.radiusPct);
  const clipToMask = radiusPx > 0;

  if (clipToMask) {
    ctx.save();
    traceRoundedSquare(ctx, size, radiusPx);
    ctx.clip();
  }

  if (options.bgHex) {
    ctx.fillStyle = options.bgHex;
    ctx.fillRect(0, 0, size, size);
  }

  const rect = computeDrawRect(srcW, srcH, size, options.fitMode, options.paddingPct);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, rect.dx, rect.dy, rect.dw, rect.dh);

  if (clipToMask) {
    ctx.restore();
  }

  if (options.disabled) {
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      const [gr, gg, gb, ga] = computeDisabledRgba(
        data[i],
        data[i + 1],
        data[i + 2],
        data[i + 3],
        options.disabledOpacityPct,
      );
      data[i] = gr;
      data[i + 1] = gg;
      data[i + 2] = gb;
      data[i + 3] = ga;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const blob = await canvasToPngBlob(canvas);
  if (!blob) throw new Error('png-encode-failed');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const url = URL.createObjectURL(blob);
  return {
    key: assetKey(size, options.disabled),
    size,
    disabled: options.disabled,
    bytes,
    blob,
    url,
  };
}

/**
 * Generates a crisp 512x512 geometric sample extension emblem locally on Canvas
 * so live Chrome toolbar mockups and ZIP export work immediately on page load.
 */
async function renderSampleExtensionEmblem(
  paletteIndex: number,
  fileName: string,
): Promise<File> {
  const palette = SAMPLE_PALETTES[paletteIndex % SAMPLE_PALETTES.length];
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) throw new Error('canvas-unavailable');

  ctx.clearRect(0, 0, size, size);

  // Bold rounded hexagon-like shield container that reads cleanly even at 16x16
  const bgGrad = ctx.createLinearGradient(48, 32, 464, 480);
  bgGrad.addColorStop(0, palette.primary);
  bgGrad.addColorStop(1, palette.secondary);

  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.roundRect(24, 24, 464, 464, 112);
  ctx.fill();

  // Top gloss sheen
  const sheen = ctx.createRadialGradient(170, 96, 20, 200, 140, 320);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.roundRect(24, 24, 464, 464, 112);
  ctx.fill();

  // Subtle inner rim
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.roundRect(54, 54, 404, 404, 88);
  ctx.stroke();

  // Puzzle-piece / modular extension block motif (3 interlocking tiles + spark)
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(124, 124, 120, 120, 28);
  ctx.fill();

  ctx.beginPath();
  ctx.roundRect(268, 268, 120, 120, 28);
  ctx.fill();

  ctx.beginPath();
  ctx.roundRect(124, 268, 120, 120, 28);
  ctx.fill();

  // Highlighted top-right detached extension module dot
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(328, 184, 62, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = palette.ring;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(328, 184, 62, 0, Math.PI * 2);
  ctx.stroke();

  const blob = await canvasToPngBlob(canvas);
  if (!blob) throw new Error('sample-encode-failed');
  return new File([blob], fileName, { type: 'image/png', lastModified: Date.now() });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}

function revokeAssetMap(map: GeneratedAssetMap | null): void {
  if (!map) return;
  for (const item of Object.values(map)) {
    if (item.url) URL.revokeObjectURL(item.url);
  }
}

function fmtExactBytes(lang: AppProps['lang'], bytes: number, bytesUnit: string): string {
  if (bytes < 1024) {
    return `${formatNumber(lang, bytes, { maximumFractionDigits: 0 })} ${bytesUnit}`;
  }
  return formatBytes(lang, bytes);
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const fileInputId = useId();
  const bgHexId = useId();
  const extNameId = useId();
  const iconDirId = useId();

  const [source, setSource] = useState<SourceAsset | null>(null);
  const [settings, setSettings] = useState<ExtIconSettings>(DEFAULT_EXT_SETTINGS);
  const [bgHexInput, setBgHexInput] = useState(DEFAULT_EXT_SETTINGS.backgroundColor);
  const [toolbarTheme, setToolbarTheme] = useState<ToolbarTheme>('light');
  const [isDragging, setIsDragging] = useState(false);
  const [isGeneratingSample, setIsGeneratingSample] = useState(false);
  const [isPackingZip, setIsPackingZip] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [assets, setAssets] = useState<GeneratedAssetMap>({});

  const sampleIndexRef = useRef(0);
  const sourceRef = useRef<SourceAsset | null>(null);
  const assetsRef = useRef<GeneratedAssetMap>({});
  const renderSeqRef = useRef(0);
  const autoSampledRef = useRef(false);

  sourceRef.current = source;
  assetsRef.current = assets;

  useEffect(() => {
    return () => {
      if (sourceRef.current?.url) {
        URL.revokeObjectURL(sourceRef.current.url);
      }
      revokeAssetMap(assetsRef.current);
    };
  }, []);

  const settingsErrors = useMemo(() => validateExtSettings(settings), [settings]);
  const hasSettingsErrors = settingsErrors.length > 0;

  const activeEntries = useMemo(() => getActiveExportEntries(settings), [settings]);

  const manifestSnippet = useMemo(() => buildManifestV3Snippet(settings), [settings]);
  const actionStateSnippet = useMemo(() => buildActionStateSnippet(settings), [settings]);
  const manifestBytes = useMemo(
    () => new TextEncoder().encode(manifestSnippet),
    [manifestSnippet],
  );

  const ingestFile = useCallback(
    async (file: File, isSample = false) => {
      if (!isSupportedImageInput(file.type, file.name)) {
        setErrorBanner(ui.rejectedUnsupported);
        return;
      }
      if (file.size > BOUNDS.maxFileBytes) {
        setErrorBanner(ui.rejectedTooLarge);
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      try {
        const img = await loadImageElement(objectUrl);
        const width = img.naturalWidth || img.width || 512;
        const height = img.naturalHeight || img.height || 512;

        if (sourceRef.current?.url) {
          URL.revokeObjectURL(sourceRef.current.url);
        }

        setErrorBanner('');
        setSource({
          name: file.name,
          formatLabel: detectImageFormatLabel(file.type, file.name),
          byteSize: file.size,
          width,
          height,
          url: objectUrl,
          img,
          isSample,
        });
        setStatusMessage(isSample ? ui.statusSampleLoaded : ui.statusReady);
      } catch {
        URL.revokeObjectURL(objectUrl);
        setErrorBanner(ui.decodeError);
      }
    },
    [
      ui.decodeError,
      ui.rejectedTooLarge,
      ui.rejectedUnsupported,
      ui.statusReady,
      ui.statusSampleLoaded,
    ],
  );

  const handleGenerateSample = useCallback(async () => {
    setIsGeneratingSample(true);
    try {
      const idx = sampleIndexRef.current;
      sampleIndexRef.current += 1;
      const sampleFile = await renderSampleExtensionEmblem(idx, ui.sampleSourceName);
      await ingestFile(sampleFile, true);
    } catch {
      setErrorBanner(ui.decodeError);
    } finally {
      setIsGeneratingSample(false);
    }
  }, [ingestFile, ui.decodeError, ui.sampleSourceName]);

  useEffect(() => {
    if (autoSampledRef.current) return;
    autoSampledRef.current = true;
    void handleGenerateSample();
  }, [handleGenerateSample]);

  useEffect(() => {
    if (!source || hasSettingsErrors) {
      if (!source && Object.keys(assetsRef.current).length > 0) {
        revokeAssetMap(assetsRef.current);
        setAssets({});
      }
      return;
    }

    const seq = ++renderSeqRef.current;
    const bgHex =
      settings.backgroundMode === 'solid'
        ? normalizeHexColor(settings.backgroundColor)
        : null;

    const run = async () => {
      const nextMap: GeneratedAssetMap = {};
      const createdUrls: string[] = [];

      try {
        const sizesToRender: ExtIconSize[] = ALL_EXT_SIZES.filter((size) => {
          if (size === 256) return settings.include256;
          if (size === 512) return settings.include512;
          return true;
        });

        for (const size of sizesToRender) {
          const item = await renderIconVariant(source.img, source.width, source.height, size, {
            fitMode: settings.fitMode,
            paddingPct: settings.paddingPct,
            radiusPct: settings.radiusPct,
            bgHex,
            disabled: false,
            disabledOpacityPct: 100,
          });
          createdUrls.push(item.url);
          nextMap[item.key] = item;
        }

        if (settings.includeDisabled) {
          for (const size of DISABLED_VARIANT_SIZES) {
            const disabledItem = await renderIconVariant(
              source.img,
              source.width,
              source.height,
              size,
              {
                fitMode: settings.fitMode,
                paddingPct: settings.paddingPct,
                radiusPct: settings.radiusPct,
                bgHex,
                disabled: true,
                disabledOpacityPct: settings.disabledOpacityPct,
              },
            );
            createdUrls.push(disabledItem.url);
            nextMap[disabledItem.key] = disabledItem;
          }
        }

        if (seq !== renderSeqRef.current) {
          for (const u of createdUrls) URL.revokeObjectURL(u);
          return;
        }

        revokeAssetMap(assetsRef.current);
        setAssets(nextMap);
      } catch {
        for (const u of createdUrls) URL.revokeObjectURL(u);
        if (seq === renderSeqRef.current) {
          setErrorBanner(ui.decodeError);
        }
      }
    };

    void run();
  }, [
    source,
    hasSettingsErrors,
    settings.fitMode,
    settings.paddingPct,
    settings.radiusPct,
    settings.backgroundMode,
    settings.backgroundColor,
    settings.include256,
    settings.include512,
    settings.includeDisabled,
    settings.disabledOpacityPct,
    ui.decodeError,
  ]);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      const first = e.dataTransfer.files[0];
      if (first) void ingestFile(first, false);
    },
    [ingestFile],
  );

  const handleClearSource = useCallback(() => {
    if (sourceRef.current?.url) {
      URL.revokeObjectURL(sourceRef.current.url);
    }
    revokeAssetMap(assetsRef.current);
    setSource(null);
    setAssets({});
    setStatusMessage('');
    setErrorBanner('');
  }, []);

  const handleResetSettings = useCallback(() => {
    setSettings(DEFAULT_EXT_SETTINGS);
    setBgHexInput(DEFAULT_EXT_SETTINGS.backgroundColor);
  }, []);

  const handleHexChange = useCallback((raw: string) => {
    setBgHexInput(raw);
    const normalized = normalizeHexColor(raw);
    setSettings((prev) => ({
      ...prev,
      backgroundColor: normalized ?? raw.trim(),
    }));
  }, []);

  const zipEstimateBytes = useMemo(() => {
    const entries: Array<{ name: string; byteLength: number }> = [
      { name: 'manifest.json', byteLength: manifestBytes.length },
    ];
    for (const spec of activeEntries) {
      const rendered = assets[assetKey(spec.size, spec.disabled)];
      if (rendered) {
        entries.push({
          name: iconZipPath(settings.iconDir, spec.filename),
          byteLength: rendered.bytes.length,
        });
      }
    }
    return estimateStoredZipSize(entries);
  }, [activeEntries, assets, manifestBytes.length, settings.iconDir]);

  const handleDownloadZip = useCallback(() => {
    if (!source || hasSettingsErrors) return;
    setIsPackingZip(true);
    try {
      const entries: ZipEntry[] = [
        { name: 'manifest.json', data: manifestBytes },
      ];
      for (const spec of activeEntries) {
        const rendered = assets[assetKey(spec.size, spec.disabled)];
        if (rendered) {
          entries.push({
            name: iconZipPath(settings.iconDir, spec.filename),
            data: rendered.bytes,
          });
        }
      }
      const zipBytes = buildStoredZip(entries);
      const zipBlob = new Blob([new Uint8Array(zipBytes)], { type: 'application/zip' });
      triggerBlobDownload(zipBlob, 'chrome-extension-icons.zip');
      setStatusMessage(ui.statusZipDone);
    } finally {
      setIsPackingZip(false);
    }
  }, [
    source,
    hasSettingsErrors,
    activeEntries,
    assets,
    manifestBytes,
    settings.iconDir,
    ui.statusZipDone,
  ]);

  const icon16 = assets[assetKey(16, false)];
  const icon32 = assets[assetKey(32, false)];
  const icon48 = assets[assetKey(48, false)];
  const icon128 = assets[assetKey(128, false)];
  const icon16Disabled = assets[assetKey(16, true)];
  const icon32Disabled = assets[assetKey(32, true)];

  const isDarkToolbar = toolbarTheme === 'dark';
  const toolbarShellStyle: CSSProperties = isDarkToolbar
    ? {
        backgroundColor: '#202124',
        border: '1px solid #3c4043',
        color: '#e8eaed',
      }
    : {
        backgroundColor: '#f1f3f4',
        border: '1px solid #dadce0',
        color: '#202124',
      };

  const omniboxStyle: CSSProperties = isDarkToolbar
    ? {
        backgroundColor: '#303134',
        border: '1px solid #5f6368',
        color: '#bdc1c6',
      }
    : {
        backgroundColor: '#ffffff',
        border: '1px solid #dadce0',
        color: '#3c4043',
      };

  const totalZipFiles = activeEntries.length + 1; // PNGs + manifest.json
  const hasReadyPack = Boolean(source && icon16 && icon32 && icon48 && icon128 && !hasSettingsErrors);

  return (
    <div className="stack" dir={dir}>
      <div className="split">
        {/* Left Panel: Upload, Framing & Export Controls */}
        <section className="panel stack">
          <div
            className="row"
            style={{
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
            }}
          >
            <h2
              style={{
                margin: 0,
                fontSize: '1.05rem',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <IconPhoto size={20} aria-hidden="true" />
              {ui.sourceHeading}
            </h2>
            <button
              type="button"
              className="btn"
              style={{ padding: '5px 10px', fontSize: '0.82rem' }}
              onClick={handleResetSettings}
            >
              <IconRefresh size={15} aria-hidden="true" />
              {ui.resetSettingsBtn}
            </button>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            style={{
              border: isDragging
                ? '2px dashed #2563eb'
                : '2px dashed rgba(100, 116, 139, 0.45)',
              backgroundColor: isDragging
                ? 'rgba(37, 99, 235, 0.08)'
                : 'rgba(148, 163, 184, 0.05)',
              borderRadius: '12px',
              padding: '18px 14px',
              textAlign: 'center',
              transition: 'border-color 0.15s ease, background-color 0.15s ease',
            }}
          >
            <input
              id={fileInputId}
              type="file"
              accept=".png,.svg,.webp,.jpg,.jpeg,image/png,image/svg+xml,image/webp,image/jpeg"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void ingestFile(file, false);
                e.target.value = '';
              }}
              style={{ display: 'none' }}
            />
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <IconUpload size={26} aria-hidden="true" style={{ opacity: 0.78 }} />
              <div style={{ fontWeight: 600, fontSize: '0.94rem' }}>{ui.dropzonePrompt}</div>
              <div className="meta" style={{ fontSize: '0.8rem' }}>
                {ui.dropzoneHint}
              </div>
              <div className="actions" style={{ justifyContent: 'center', marginTop: '4px' }}>
                <label htmlFor={fileInputId} className="btn primary" style={{ cursor: 'pointer' }}>
                  <IconUpload size={16} aria-hidden="true" />
                  {ui.browseBtn}
                </label>
                <button
                  type="button"
                  className="btn"
                  disabled={isGeneratingSample}
                  onClick={() => void handleGenerateSample()}
                >
                  <IconSparkles size={16} aria-hidden="true" />
                  {isGeneratingSample ? ui.generatingLabel : ui.generateSampleBtn}
                </button>
              </div>
            </div>
          </div>

          {source && (
            <div
              className="row"
              style={{
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid rgba(148, 163, 184, 0.3)',
                backgroundColor: 'rgba(148, 163, 184, 0.05)',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <img
                  src={source.url}
                  alt={source.name}
                  style={{
                    width: '40px',
                    height: '40px',
                    objectFit: 'contain',
                    borderRadius: '8px',
                    flexShrink: 0,
                    ...CHECKER_STYLE,
                  }}
                />
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: '0.86rem',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      direction: 'ltr',
                    }}
                  >
                    {source.name}
                  </div>
                  <div
                    className="meta"
                    style={{
                      fontSize: '0.78rem',
                      direction: 'ltr',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {source.formatLabel} · {source.width}×{source.height} ·{' '}
                    {fmtExactBytes(lang, source.byteSize, ui.bytesUnit)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn"
                style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                onClick={handleClearSource}
              >
                {ui.removeSourceBtn}
              </button>
            </div>
          )}

          {errorBanner && (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid rgba(220, 38, 38, 0.45)',
                backgroundColor: 'rgba(220, 38, 38, 0.08)',
                fontSize: '0.86rem',
              }}
            >
              <IconInfoCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{errorBanner}</span>
            </div>
          )}

          {!errorBanner && hasSettingsErrors && (
            <div
              role="alert"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid rgba(220, 38, 38, 0.45)',
                backgroundColor: 'rgba(220, 38, 38, 0.08)',
                fontSize: '0.84rem',
              }}
            >
              {settingsErrors.map((code) => (
                <div key={code} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <IconInfoCircle size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
                  <span>{ui[ERROR_UI_KEYS[code]]}</span>
                </div>
              ))}
            </div>
          )}

          {!errorBanner && !hasSettingsErrors && statusMessage && (
            <div
              aria-live="polite"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 12px',
                borderRadius: '10px',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                backgroundColor: 'rgba(16, 185, 129, 0.07)',
                fontSize: '0.83rem',
              }}
            >
              <IconCircleCheck size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
              <span>{statusMessage}</span>
            </div>
          )}

          {/* Framing & Polish */}
          <div className="stack" style={{ gap: '10px' }}>
            <h3
              style={{
                margin: 0,
                fontSize: '0.94rem',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <IconAdjustments size={18} aria-hidden="true" />
              {ui.framingHeading}
            </h3>

            <div className="stack" style={{ gap: '6px' }}>
              <span className="meta" style={{ fontSize: '0.82rem' }}>
                {ui.fitModeLabel}
              </span>
              <div className="actions" style={{ gap: '6px' }}>
                {(['contain', 'cover'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={settings.fitMode === mode ? 'btn primary' : 'btn'}
                    aria-pressed={settings.fitMode === mode}
                    onClick={() => setSettings((prev) => ({ ...prev, fitMode: mode }))}
                  >
                    {mode === 'contain' ? ui.fitContain : ui.fitCover}
                  </button>
                ))}
              </div>
            </div>

            <div className="stack" style={{ gap: '6px' }}>
              <Range
                label={ui.paddingLabel}
                value={settings.paddingPct}
                min={BOUNDS.paddingMin}
                max={BOUNDS.paddingMax}
                step={0.5}
                unit="%"
                onChange={(paddingPct) => setSettings((prev) => ({ ...prev, paddingPct }))}
              />
              <button
                type="button"
                className="btn"
                style={{ alignSelf: 'flex-start', padding: '4px 10px', fontSize: '0.78rem' }}
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    paddingPct: STORE_SAFE_ZONE.paddingPct,
                    showSafeZone: true,
                  }))
                }
              >
                {ui.safeZonePresetBtn}
              </button>
            </div>

            <Range
              label={ui.radiusLabel}
              value={settings.radiusPct}
              min={BOUNDS.radiusMin}
              max={BOUNDS.radiusMax}
              step={1}
              unit="%"
              onChange={(radiusPct) => setSettings((prev) => ({ ...prev, radiusPct }))}
            />

            <div className="stack" style={{ gap: '6px' }}>
              <span className="meta" style={{ fontSize: '0.82rem' }}>
                {ui.backgroundLabel}
              </span>
              <div className="actions" style={{ gap: '6px' }}>
                {(['transparent', 'solid'] as const).map((mode: BackgroundMode) => (
                  <button
                    key={mode}
                    type="button"
                    className={settings.backgroundMode === mode ? 'btn primary' : 'btn'}
                    aria-pressed={settings.backgroundMode === mode}
                    onClick={() => setSettings((prev) => ({ ...prev, backgroundMode: mode }))}
                  >
                    {mode === 'transparent' ? ui.bgTransparent : ui.bgSolid}
                  </button>
                ))}
              </div>
              {settings.backgroundMode === 'solid' && (
                <div className="row" style={{ gap: '8px', alignItems: 'center' }}>
                  <input
                    type="color"
                    aria-label={ui.bgHexLabel}
                    value={normalizeHexColor(settings.backgroundColor) ?? '#FFFFFF'}
                    onChange={(e) => handleHexChange(e.target.value)}
                    style={{
                      width: '40px',
                      height: '36px',
                      padding: '2px',
                      borderRadius: '8px',
                      border: '1px solid rgba(148, 163, 184, 0.4)',
                      cursor: 'pointer',
                    }}
                  />
                  <label htmlFor={bgHexId} style={{ flex: 1, margin: 0 }}>
                    <input
                      id={bgHexId}
                      type="text"
                      value={bgHexInput}
                      placeholder="#FFFFFF"
                      onChange={(e) => handleHexChange(e.target.value)}
                      style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                    />
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Optional Exports */}
          <div className="stack" style={{ gap: '8px' }}>
            <h3
              style={{
                margin: 0,
                fontSize: '0.94rem',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <IconStack2 size={18} aria-hidden="true" />
              {ui.exportsHeading}
            </h3>

            <label
              style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem' }}
            >
              <input
                type="checkbox"
                checked={settings.showSafeZone}
                onChange={(e) => setSettings((prev) => ({ ...prev, showSafeZone: e.target.checked }))}
              />
              <span>{ui.showSafeZoneLabel}</span>
            </label>

            <label
              style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem' }}
            >
              <input
                type="checkbox"
                checked={settings.includeDisabled}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, includeDisabled: e.target.checked }))
                }
              />
              <span>{ui.includeDisabledLabel}</span>
            </label>

            {settings.includeDisabled && (
              <div style={{ paddingInlineStart: '20px' }}>
                <Range
                  label={ui.disabledOpacityLabel}
                  value={settings.disabledOpacityPct}
                  min={BOUNDS.disabledOpacityMin}
                  max={BOUNDS.disabledOpacityMax}
                  step={5}
                  unit="%"
                  onChange={(disabledOpacityPct) =>
                    setSettings((prev) => ({ ...prev, disabledOpacityPct }))
                  }
                />
              </div>
            )}

            <label
              style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem' }}
            >
              <input
                type="checkbox"
                checked={settings.include256}
                onChange={(e) => setSettings((prev) => ({ ...prev, include256: e.target.checked }))}
              />
              <span>{ui.include256Label}</span>
            </label>

            <label
              style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem' }}
            >
              <input
                type="checkbox"
                checked={settings.include512}
                onChange={(e) => setSettings((prev) => ({ ...prev, include512: e.target.checked }))}
              />
              <span>{ui.include512Label}</span>
            </label>
          </div>

          {/* Manifest V3 Options */}
          <div className="stack" style={{ gap: '8px' }}>
            <h3
              style={{
                margin: 0,
                fontSize: '0.94rem',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <IconCode size={18} aria-hidden="true" />
              {ui.manifestSettingsHeading}
            </h3>

            <div className="pair">
              <label htmlFor={extNameId} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.84rem' }}>
                <span>{ui.extensionNameLabel}</span>
                <input
                  id={extNameId}
                  type="text"
                  maxLength={BOUNDS.maxExtensionNameLength}
                  value={settings.extensionName}
                  placeholder={ui.extensionNamePlaceholder}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, extensionName: e.target.value }))
                  }
                />
              </label>

              <label htmlFor={iconDirId} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.84rem' }}>
                <span>{ui.iconDirLabel}</span>
                <input
                  id={iconDirId}
                  type="text"
                  maxLength={BOUNDS.maxIconDirLength}
                  value={settings.iconDir}
                  placeholder={ui.iconDirPlaceholder}
                  style={{ direction: 'ltr' }}
                  onChange={(e) => setSettings((prev) => ({ ...prev, iconDir: e.target.value }))}
                />
                <span className="meta" style={{ fontSize: '0.75rem' }}>
                  {ui.iconDirHint}
                </span>
              </label>
            </div>
          </div>
        </section>

        {/* Right Panel: Live Chrome Mockups, Stats, Downloads & Snippets */}
        <section className="panel stack">
          {/* Stats & Primary Download */}
          <div
            className="row"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
              gap: '8px',
            }}
          >
            <div className="stat">
              <span className="meta">{ui.statTotalFiles}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, totalZipFiles)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statZipEstimate}</span>
              <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {hasReadyPack ? fmtExactBytes(lang, zipEstimateBytes, ui.bytesUnit) : '—'}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statSafeCoverage}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatPercent(lang, STORE_SAFE_ZONE.areaRatio)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statActiveMode}</span>
              <strong>
                {settings.fitMode === 'contain' ? ui.fitContain : ui.fitCover}
              </strong>
            </div>
          </div>

          <div className="actions" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn primary"
              disabled={!hasReadyPack || isPackingZip}
              onClick={handleDownloadZip}
            >
              <IconFileDownload size={18} aria-hidden="true" />
              {isPackingZip ? ui.packingZipLabel : ui.downloadZipBtn}
            </button>
          </div>

          {!source ? (
            <div
              className="meta"
              style={{
                padding: '28px 16px',
                borderRadius: '12px',
                border: '1px dashed rgba(148, 163, 184, 0.45)',
                textAlign: 'center',
              }}
            >
              {ui.emptyPreviewPrompt}
            </div>
          ) : (
            <>
              {/* Live Chrome Toolbar & Store Mockups */}
              <div className="stack" style={{ gap: '10px' }}>
                <div
                  className="row"
                  style={{
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '8px',
                  }}
                >
                  <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.mockupsHeading}</h2>
                  <div className="actions" style={{ gap: '6px' }}>
                    <button
                      type="button"
                      className={toolbarTheme === 'light' ? 'btn primary' : 'btn'}
                      aria-pressed={toolbarTheme === 'light'}
                      style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                      onClick={() => setToolbarTheme('light')}
                    >
                      <IconSun size={15} aria-hidden="true" />
                      {ui.themeLight}
                    </button>
                    <button
                      type="button"
                      className={toolbarTheme === 'dark' ? 'btn primary' : 'btn'}
                      aria-pressed={toolbarTheme === 'dark'}
                      style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                      onClick={() => setToolbarTheme('dark')}
                    >
                      <IconMoon size={15} aria-hidden="true" />
                      {ui.themeDark}
                    </button>
                  </div>
                </div>

                {/* Chrome Address Bar / Toolbar Mockup */}
                <div className="stack" style={{ gap: '6px' }}>
                  <span className="meta" style={{ fontSize: '0.8rem' }}>
                    {ui.toolbarMockupLabel}
                  </span>
                  <div
                    style={{
                      ...toolbarShellStyle,
                      borderRadius: '12px',
                      padding: '10px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      flexWrap: 'wrap',
                      direction: 'ltr',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
                      <span
                        style={{
                          width: '9px',
                          height: '9px',
                          borderRadius: '50%',
                          backgroundColor: isDarkToolbar ? '#5f6368' : '#cbd5e1',
                          display: 'inline-block',
                        }}
                      />
                      <span
                        style={{
                          width: '9px',
                          height: '9px',
                          borderRadius: '50%',
                          backgroundColor: isDarkToolbar ? '#5f6368' : '#cbd5e1',
                          display: 'inline-block',
                        }}
                      />
                      <span
                        style={{
                          width: '9px',
                          height: '9px',
                          borderRadius: '50%',
                          backgroundColor: isDarkToolbar ? '#5f6368' : '#cbd5e1',
                          display: 'inline-block',
                        }}
                      />
                    </div>

                    <div
                      style={{
                        ...omniboxStyle,
                        borderRadius: '999px',
                        padding: '5px 12px',
                        fontSize: '0.78rem',
                        flex: 1,
                        minWidth: '120px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {ui.toolbarAddressSample}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                      {/* Active 16px toolbar icon slot */}
                      <div
                        title={ui.toolbarActiveTag}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '4px 7px',
                          borderRadius: '8px',
                          backgroundColor: isDarkToolbar ? '#303134' : '#e8eaed',
                        }}
                      >
                        {icon16 && (
                          <img
                            src={icon16.url}
                            alt={iconFilename(16, false)}
                            width={16}
                            height={16}
                            style={{ width: '16px', height: '16px', display: 'block' }}
                          />
                        )}
                        <span style={{ fontSize: '0.68rem', opacity: 0.8 }}>16</span>
                      </div>

                      {/* Retina 32px scaled to crisp 20px preview */}
                      <div
                        title={ui.toolbarActiveTag}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '3px 7px',
                          borderRadius: '8px',
                          backgroundColor: isDarkToolbar ? '#303134' : '#e8eaed',
                        }}
                      >
                        {icon32 && (
                          <img
                            src={icon32.url}
                            alt={iconFilename(32, false)}
                            width={20}
                            height={20}
                            style={{ width: '20px', height: '20px', display: 'block' }}
                          />
                        )}
                        <span style={{ fontSize: '0.68rem', opacity: 0.8 }}>2×</span>
                      </div>

                      {/* Inactive grayscale toolbar preview */}
                      {settings.includeDisabled && icon16Disabled && (
                        <div
                          title={ui.toolbarDisabledTag}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '4px 7px',
                            borderRadius: '8px',
                            border: isDarkToolbar
                              ? '1px dashed #5f6368'
                              : '1px dashed #9aa0a6',
                          }}
                        >
                          <img
                            src={icon16Disabled.url}
                            alt={iconFilename(16, true)}
                            width={16}
                            height={16}
                            style={{ width: '16px', height: '16px', display: 'block' }}
                          />
                          {icon32Disabled && (
                            <img
                              src={icon32Disabled.url}
                              alt={iconFilename(32, true)}
                              width={18}
                              height={18}
                              style={{ width: '18px', height: '18px', display: 'block' }}
                            />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* chrome://extensions 48px Card + Chrome Web Store 128px Card */}
                <div className="pair" style={{ alignItems: 'stretch' }}>
                  {/* 48x48 Extensions Manager Card */}
                  <div
                    className="stack"
                    style={{
                      gap: '8px',
                      padding: '12px',
                      borderRadius: '12px',
                      border: '1px solid rgba(148, 163, 184, 0.3)',
                      backgroundColor: 'rgba(148, 163, 184, 0.04)',
                    }}
                  >
                    <span className="meta" style={{ fontSize: '0.78rem' }}>
                      {ui.extensionsCardLabel}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                      <div
                        style={{
                          width: '56px',
                          height: '56px',
                          borderRadius: '10px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          border: '1px solid rgba(148, 163, 184, 0.25)',
                          ...CHECKER_STYLE,
                        }}
                      >
                        {icon48 && (
                          <img
                            src={icon48.url}
                            alt={iconFilename(48, false)}
                            width={48}
                            height={48}
                            style={{ width: '48px', height: '48px', display: 'block' }}
                          />
                        )}
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'baseline',
                            gap: '6px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <strong style={{ fontSize: '0.92rem' }}>
                            {settings.extensionName.trim() || DEFAULT_EXT_SETTINGS.extensionName}
                          </strong>
                          <span className="meta" style={{ fontSize: '0.76rem', direction: 'ltr' }}>
                            {ui.extensionsVersion}
                          </span>
                        </div>
                        <p className="meta" style={{ margin: '4px 0 8px', fontSize: '0.78rem' }}>
                          {ui.extensionsDescription}
                        </p>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            fontSize: '0.75rem',
                            padding: '2px 8px',
                            borderRadius: '999px',
                            border: '1px solid rgba(16, 185, 129, 0.4)',
                            backgroundColor: 'rgba(16, 185, 129, 0.08)',
                          }}
                        >
                          <IconCircleCheck size={13} aria-hidden="true" />
                          {ui.extensionsEnabledLabel}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 128x128 Chrome Web Store Card with 96x96 Safe-Zone Guide */}
                  <div
                    className="stack"
                    style={{
                      gap: '8px',
                      padding: '12px',
                      borderRadius: '12px',
                      border: '1px solid rgba(148, 163, 184, 0.3)',
                      backgroundColor: 'rgba(148, 163, 184, 0.04)',
                      alignItems: 'center',
                      textAlign: 'center',
                    }}
                  >
                    <div
                      className="row"
                      style={{
                        width: '100%',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <span className="meta" style={{ fontSize: '0.78rem' }}>
                        {ui.storeCardLabel}
                      </span>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          padding: '2px 7px',
                          borderRadius: '999px',
                          border: '1px solid rgba(37, 99, 235, 0.35)',
                          backgroundColor: 'rgba(37, 99, 235, 0.08)',
                        }}
                      >
                        {settings.showSafeZone ? ui.safeZoneBadge : ui.storeBadge}
                      </span>
                    </div>

                    <div
                      style={{
                        position: 'relative',
                        width: '128px',
                        height: '128px',
                        borderRadius: '10px',
                        border: '1px solid rgba(148, 163, 184, 0.4)',
                        overflow: 'hidden',
                        flexShrink: 0,
                        ...CHECKER_STYLE,
                      }}
                    >
                      {icon128 && (
                        <img
                          src={icon128.url}
                          alt={iconFilename(128, false)}
                          width={128}
                          height={128}
                          style={{ width: '128px', height: '128px', display: 'block' }}
                        />
                      )}
                      {settings.showSafeZone && (
                        <div
                          aria-hidden="true"
                          style={{
                            position: 'absolute',
                            top: `${STORE_SAFE_ZONE.insetPx}px`,
                            left: `${STORE_SAFE_ZONE.insetPx}px`,
                            width: `${STORE_SAFE_ZONE.innerSize}px`,
                            height: `${STORE_SAFE_ZONE.innerSize}px`,
                            border: '2px dashed #2563eb',
                            borderRadius: '6px',
                            boxShadow: '0 0 0 1px rgba(255, 255, 255, 0.85)',
                            pointerEvents: 'none',
                          }}
                        />
                      )}
                    </div>

                    <span className="meta" style={{ fontSize: '0.74rem' }}>
                      {ui.safeZoneCaption}
                    </span>
                  </div>
                </div>
              </div>

              {/* Generated PNG Variants Table */}
              <div className="stack" style={{ gap: '8px' }}>
                <h2 style={{ margin: 0, fontSize: '1.02rem' }}>{ui.variantsHeading}</h2>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colPreview}</th>
                        <th>{ui.colFile}</th>
                        <th>{ui.colSize}</th>
                        <th>{ui.colRole}</th>
                        <th>{ui.colBytes}</th>
                        <th>{ui.colAction}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeEntries.map((spec) => {
                        const rendered = assets[assetKey(spec.size, spec.disabled)];
                        return (
                          <tr key={spec.filename}>
                            <td>
                              <div
                                style={{
                                  width: '36px',
                                  height: '36px',
                                  borderRadius: '6px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  border: '1px solid rgba(148, 163, 184, 0.25)',
                                  ...CHECKER_STYLE,
                                }}
                              >
                                {rendered && (
                                  <img
                                    src={rendered.url}
                                    alt={spec.filename}
                                    style={{
                                      maxWidth: '30px',
                                      maxHeight: '30px',
                                      width: spec.size <= 30 ? `${spec.size}px` : '30px',
                                      height: spec.size <= 30 ? `${spec.size}px` : '30px',
                                      display: 'block',
                                    }}
                                  />
                                )}
                              </div>
                            </td>
                            <td>
                              <code dir="ltr" style={{ fontSize: '0.8rem' }}>
                                {iconZipPath(settings.iconDir, spec.filename)}
                              </code>
                            </td>
                            <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                              {spec.size}×{spec.size}
                            </td>
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                <span style={{ fontSize: '0.84rem' }}>{ui[spec.roleKey]}</span>
                                <span className="meta" style={{ fontSize: '0.73rem' }}>
                                  {spec.disabled
                                    ? ui.badgeDisabled
                                    : spec.required
                                      ? ui.badgeRequired
                                      : ui.badgeOptional}
                                </span>
                              </div>
                            </td>
                            <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                              {rendered ? fmtExactBytes(lang, rendered.bytes.length, ui.bytesUnit) : '—'}
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn"
                                disabled={!rendered}
                                style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                                onClick={() => {
                                  if (rendered) triggerBlobDownload(rendered.blob, spec.filename);
                                }}
                              >
                                <IconDownload size={14} aria-hidden="true" />
                                {ui.downloadOneBtn}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* Manifest V3 Snippet */}
          <div className="stack" style={{ gap: '8px' }}>
            <div
              className="row"
              style={{
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '0.96rem' }}>{ui.manifestHeading}</h3>
              <Copy text={manifestSnippet} common={common} />
            </div>
            <pre
              className="output"
              dir="ltr"
              style={{
                margin: 0,
                overflowX: 'auto',
                fontSize: '0.8rem',
                lineHeight: 1.5,
                textAlign: 'left',
              }}
            >
              {manifestSnippet}
            </pre>
          </div>

          {/* Optional chrome.action.setIcon Snippet when disabled variants are enabled */}
          {settings.includeDisabled && (
            <div className="stack" style={{ gap: '8px' }}>
              <div
                className="row"
                style={{
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px',
                }}
              >
                <div className="stack" style={{ gap: '2px' }}>
                  <h3 style={{ margin: 0, fontSize: '0.94rem' }}>{ui.actionStateHeading}</h3>
                  <span className="meta" style={{ fontSize: '0.78rem' }}>
                    {ui.actionStateNote}
                  </span>
                </div>
                <Copy text={actionStateSnippet} common={common} />
              </div>
              <pre
                className="output"
                dir="ltr"
                style={{
                  margin: 0,
                  overflowX: 'auto',
                  fontSize: '0.8rem',
                  lineHeight: 1.5,
                  textAlign: 'left',
                }}
              >
                {actionStateSnippet}
              </pre>
            </div>
          )}

          <p
            className="meta"
            style={{
              margin: 0,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.8rem',
            }}
          >
            <IconInfoCircle size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
            {ui.privacyNote}
          </p>
        </section>
      </div>
    </div>
  );
}
