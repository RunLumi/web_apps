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
  IconAlertTriangle,
  IconCircleCheck,
  IconDeviceMobile,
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
  ADAPTIVE_SAFE_ZONE,
  ANDROID_ADAPTIVE_SPEC,
  BOUNDS,
  buildStoredZip,
  buildXcodeContentsJson,
  computeDrawRect,
  countZipFiles,
  DEFAULT_STORE_SETTINGS,
  detectImageFormatLabel,
  estimateStoredZipSize,
  getActiveExportSpecs,
  getEffectivePaddingPct,
  hasTransparentPixels,
  IOS_SQUIRCLE_RADIUS_PCT,
  isSupportedImageInput,
  normalizeHexColor,
  PLAY_STORE_RADIUS_PCT,
  validateStoreSettings,
  type FitMode,
  type StoreErrorCode,
  type StoreIconSettings,
  type StoreIconSpec,
  type WallpaperTheme,
  type ZipEntry,
} from './storeIcons';

type SourceAsset = {
  name: string;
  formatLabel: string;
  byteSize: number;
  width: number;
  height: number;
  url: string;
  img: HTMLImageElement;
  hasTransparency: boolean;
  isSample: boolean;
};

type GeneratedAsset = {
  id: string;
  zipPath: string;
  size: number;
  bytes: Uint8Array;
  blob: Blob;
  url: string;
  opaqueOutput: boolean;
};

type GeneratedAssetMap = Record<string, GeneratedAsset>;

const ERROR_UI_KEYS: Record<StoreErrorCode, string> = {
  'padding-range': 'errPaddingRange',
  'bg-hex': 'errBgHex',
  'app-name-length': 'errAppNameLength',
  'no-platform-selected': 'errNoPlatformSelected',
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
  bgStart: string;
  bgEnd: string;
  orb: string;
  accent: string;
  foreground: string;
}> = [
  {
    bgStart: '#1D4ED8',
    bgEnd: '#0EA5E9',
    orb: 'rgba(186, 230, 253, 0.35)',
    accent: '#FDE047',
    foreground: '#FFFFFF',
  },
  {
    bgStart: '#6D28D9',
    bgEnd: '#EC4899',
    orb: 'rgba(251, 207, 232, 0.32)',
    accent: '#6EE7B7',
    foreground: '#FFFFFF',
  },
  {
    bgStart: '#0F766E',
    bgEnd: '#10B981',
    orb: 'rgba(167, 243, 208, 0.32)',
    accent: '#FDBA74',
    foreground: '#FFFFFF',
  },
];

const QUICK_BG_SWATCHES: ReadonlyArray<string> = [
  '#FFFFFF',
  '#0F172A',
  '#1D4ED8',
  '#6D28D9',
];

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

function detectImageTransparency(img: HTMLImageElement, width: number, height: number): boolean {
  try {
    const probeSize = 128;
    const scale = Math.min(1, probeSize / Math.max(width, height, 1));
    const pw = Math.max(1, Math.round(width * scale));
    const ph = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = pw;
    canvas.height = ph;
    const ctx = canvas.getContext('2d', { alpha: true, willReadFrequently: true });
    if (!ctx) return false;
    ctx.clearRect(0, 0, pw, ph);
    ctx.drawImage(img, 0, 0, pw, ph);
    const imgData = ctx.getImageData(0, 0, pw, ph);
    return hasTransparentPixels(imgData.data);
  } catch {
    return false;
  }
}

async function renderStoreIconVariant(
  img: HTMLImageElement,
  srcW: number,
  srcH: number,
  spec: StoreIconSpec,
  options: {
    fitMode: FitMode;
    paddingPct: number;
    bgHex: string;
    flattenIosAlpha: boolean;
  },
): Promise<GeneratedAsset> {
  const canvas = document.createElement('canvas');
  canvas.width = spec.size;
  canvas.height = spec.size;

  const mustBeOpaque = spec.noAlphaRequired && options.flattenIosAlpha;
  const fillOpaqueBg = !spec.adaptiveForeground && (!spec.noAlphaRequired || options.flattenIosAlpha);

  const ctx = canvas.getContext('2d', { alpha: !mustBeOpaque });
  if (!ctx) throw new Error('canvas-unavailable');

  if (fillOpaqueBg) {
    ctx.fillStyle = options.bgHex;
    ctx.fillRect(0, 0, spec.size, spec.size);
  } else {
    ctx.clearRect(0, 0, spec.size, spec.size);
  }

  const rect = computeDrawRect(srcW, srcH, spec.size, options.fitMode, options.paddingPct);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, rect.dx, rect.dy, rect.dw, rect.dh);

  const blob = await canvasToPngBlob(canvas);
  if (!blob) throw new Error('png-encode-failed');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const url = URL.createObjectURL(blob);

  return {
    id: spec.id,
    zipPath: spec.zipPath,
    size: spec.size,
    bytes,
    blob,
    url,
    opaqueOutput: fillOpaqueBg,
  };
}

/**
 * Generates an opaque 1024x1024 geometric sample app icon locally via HTML5 Canvas
 * so live phone mockups, compliance indicators, and ZIP export work immediately.
 */
async function renderSampleAppIcon(paletteIndex: number, fileName: string): Promise<File> {
  const palette = SAMPLE_PALETTES[paletteIndex % SAMPLE_PALETTES.length];
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('canvas-unavailable');

  // Strictly opaque gradient base (App Store 1024x1024 compliant)
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, palette.bgStart);
  grad.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft ambient light orbs for depth
  const topOrb = ctx.createRadialGradient(240, 200, 40, 260, 220, 560);
  topOrb.addColorStop(0, palette.orb);
  topOrb.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = topOrb;
  ctx.fillRect(0, 0, size, size);

  // Concentric subtle guide ring
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(512, 512, 336, 0, Math.PI * 2);
  ctx.stroke();

  // Layered tilted geometric cards motif
  ctx.save();
  ctx.translate(512, 512);
  ctx.rotate(-0.22);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.roundRect(-210, -210, 420, 420, 88);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(512, 512);
  ctx.fillStyle = palette.foreground;
  ctx.beginPath();
  ctx.roundRect(-195, -195, 390, 390, 84);
  ctx.fill();

  // Crisp inner emblem chevron / diamond cutout
  ctx.fillStyle = palette.bgStart;
  ctx.beginPath();
  ctx.moveTo(0, -112);
  ctx.lineTo(116, 4);
  ctx.lineTo(0, 120);
  ctx.lineTo(-116, 4);
  ctx.closePath();
  ctx.fill();

  // Floating accent dot
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(108, -108, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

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
  const appNameId = useId();

  const [source, setSource] = useState<SourceAsset | null>(null);
  const [settings, setSettings] = useState<StoreIconSettings>(DEFAULT_STORE_SETTINGS);
  const [bgHexInput, setBgHexInput] = useState(DEFAULT_STORE_SETTINGS.backgroundColor);
  const [wallpaperTheme, setWallpaperTheme] = useState<WallpaperTheme>('light');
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

  const settingsErrors = useMemo(() => validateStoreSettings(settings), [settings]);
  const hasSettingsErrors = settingsErrors.length > 0;

  const activeSpecs = useMemo(() => getActiveExportSpecs(settings), [settings]);
  const totalZipFiles = useMemo(() => countZipFiles(settings), [settings]);
  const contentsJsonText = useMemo(() => buildXcodeContentsJson(), []);
  const contentsJsonBytes = useMemo(
    () => new TextEncoder().encode(contentsJsonText),
    [contentsJsonText],
  );

  const normalizedBgHex = useMemo(
    () => normalizeHexColor(settings.backgroundColor) ?? DEFAULT_STORE_SETTINGS.backgroundColor,
    [settings.backgroundColor],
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
        const width = img.naturalWidth || img.width || 1024;
        const height = img.naturalHeight || img.height || 1024;
        const hasTransparency = detectImageTransparency(img, width, height);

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
          hasTransparency,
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
      const sampleFile = await renderSampleAppIcon(idx, ui.sampleSourceName);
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
    const bgHex = normalizeHexColor(settings.backgroundColor) ?? DEFAULT_STORE_SETTINGS.backgroundColor;

    const run = async () => {
      const nextMap: GeneratedAssetMap = {};
      const createdUrls: string[] = [];

      try {
        for (const spec of activeSpecs) {
          const paddingPct = getEffectivePaddingPct(spec, settings);
          const rendered = await renderStoreIconVariant(source.img, source.width, source.height, spec, {
            fitMode: settings.fitMode,
            paddingPct,
            bgHex,
            flattenIosAlpha: settings.flattenIosAlpha,
          });
          createdUrls.push(rendered.url);
          nextMap[rendered.id] = rendered;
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
    activeSpecs,
    settings,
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
    setSettings(DEFAULT_STORE_SETTINGS);
    setBgHexInput(DEFAULT_STORE_SETTINGS.backgroundColor);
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
    const entries: Array<{ name: string; byteLength: number }> = [];
    for (const spec of activeSpecs) {
      const rendered = assets[spec.id];
      if (rendered) {
        entries.push({
          name: spec.zipPath,
          byteLength: rendered.bytes.length,
        });
      }
    }
    if (settings.includeIos) {
      entries.push({ name: 'ios/Contents.json', byteLength: contentsJsonBytes.length });
    }
    return estimateStoredZipSize(entries);
  }, [activeSpecs, assets, settings.includeIos, contentsJsonBytes.length]);

  const handleDownloadZip = useCallback(() => {
    if (!source || hasSettingsErrors) return;
    setIsPackingZip(true);
    try {
      const entries: ZipEntry[] = [];
      for (const spec of activeSpecs) {
        const rendered = assets[spec.id];
        if (rendered) {
          entries.push({
            name: spec.zipPath,
            data: rendered.bytes,
          });
        }
      }
      if (settings.includeIos) {
        entries.push({
          name: 'ios/Contents.json',
          data: contentsJsonBytes,
        });
      }
      const zipBytes = buildStoredZip(entries);
      const zipBlob = new Blob([new Uint8Array(zipBytes)], { type: 'application/zip' });
      triggerBlobDownload(zipBlob, 'app-store-icon-pack.zip');
      setStatusMessage(ui.statusZipDone);
    } finally {
      setIsPackingZip(false);
    }
  }, [
    source,
    hasSettingsErrors,
    activeSpecs,
    assets,
    settings.includeIos,
    contentsJsonBytes,
    ui.statusZipDone,
  ]);

  const handleDownloadContentsJson = useCallback(() => {
    const blob = new Blob([new Uint8Array(contentsJsonBytes)], {
      type: 'application/json;charset=utf-8',
    });
    triggerBlobDownload(blob, 'Contents.json');
  }, [contentsJsonBytes]);

  const hasReadyPack = useMemo(() => {
    if (!source || hasSettingsErrors || activeSpecs.length === 0) return false;
    return activeSpecs.every((spec) => Boolean(assets[spec.id]));
  }, [source, hasSettingsErrors, activeSpecs, assets]);

  const ios1024Asset = assets['ios-1024'];
  const ios180Asset = assets['ios-180'];
  const play512Asset = assets['play-512'];
  const adaptive432Asset = assets[ANDROID_ADAPTIVE_SPEC.id];

  const iosAlphaRisk = Boolean(
    source && settings.includeIos && source.hasTransparency && !settings.flattenIosAlpha,
  );

  const previewAppName = settings.appName.trim() || ui.appNamePlaceholder;
  const isDarkWallpaper = wallpaperTheme === 'dark';

  const wallpaperStyle: CSSProperties = isDarkWallpaper
    ? {
        background: 'linear-gradient(160deg, #0f172a 0%, #1e293b 52%, #312e81 100%)',
        color: '#f8fafc',
        border: '1px solid #334155',
      }
    : {
        background: 'linear-gradient(160deg, #e0f2fe 0%, #ede9fe 55%, #fae8ff 100%)',
        color: '#0f172a',
        border: '1px solid #cbd5e1',
      };

  const placeholderTileStyle: CSSProperties = {
    width: '54px',
    height: '54px',
    borderRadius: `${IOS_SQUIRCLE_RADIUS_PCT}%`,
    backgroundColor: isDarkWallpaper ? 'rgba(255, 255, 255, 0.14)' : 'rgba(15, 23, 42, 0.08)',
    border: isDarkWallpaper
      ? '1px solid rgba(255, 255, 255, 0.12)'
      : '1px solid rgba(15, 23, 42, 0.08)',
  };

  return (
    <div className="stack" dir={dir}>
      <div className="split">
        {/* Left Panel: Upload, Store Sets, Framing & Compliance */}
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
                    width: '42px',
                    height: '42px',
                    objectFit: 'contain',
                    borderRadius: '9px',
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

          {/* Apple App Store Alpha Compliance Status */}
          {source && iosAlphaRisk && (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid rgba(217, 119, 6, 0.5)',
                backgroundColor: 'rgba(245, 158, 11, 0.12)',
                fontSize: '0.84rem',
              }}
            >
              <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{ui.alphaWarningOffBanner}</span>
            </div>
          )}

          {source && !iosAlphaRisk && settings.includeIos && (
            <div
              aria-live="polite"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                padding: '9px 12px',
                borderRadius: '10px',
                border: '1px solid rgba(16, 185, 129, 0.38)',
                backgroundColor: 'rgba(16, 185, 129, 0.08)',
                fontSize: '0.83rem',
              }}
            >
              <IconCircleCheck size={17} aria-hidden="true" style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>
                {source.hasTransparency ? ui.alphaDetectedBanner : ui.alphaOpaqueOkBanner}
              </span>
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
                border: '1px solid rgba(37, 99, 235, 0.28)',
                backgroundColor: 'rgba(37, 99, 235, 0.06)',
                fontSize: '0.82rem',
              }}
            >
              <IconInfoCircle size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
              <span>{statusMessage}</span>
            </div>
          )}

          {/* Store & Platform Sets */}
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
              {ui.platformsHeading}
            </h3>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem' }}>
              <input
                type="checkbox"
                checked={settings.includeIos}
                onChange={(e) => setSettings((prev) => ({ ...prev, includeIos: e.target.checked }))}
              />
              <span>{ui.includeIosLabel}</span>
            </label>

            {settings.includeIos && (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  fontSize: '0.84rem',
                  paddingInlineStart: '22px',
                }}
              >
                <input
                  type="checkbox"
                  checked={settings.flattenIosAlpha}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, flattenIosAlpha: e.target.checked }))
                  }
                />
                <span>{ui.flattenIosAlphaLabel}</span>
              </label>
            )}

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem' }}>
              <input
                type="checkbox"
                checked={settings.includePlayStore}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, includePlayStore: e.target.checked }))
                }
              />
              <span>{ui.includePlayStoreLabel}</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem' }}>
              <input
                type="checkbox"
                checked={settings.includeAndroidMipmap}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, includeAndroidMipmap: e.target.checked }))
                }
              />
              <span>{ui.includeAndroidMipmapLabel}</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem' }}>
              <input
                type="checkbox"
                checked={settings.includeAndroidAdaptive}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, includeAndroidAdaptive: e.target.checked }))
                }
              />
              <span>{ui.includeAndroidAdaptiveLabel}</span>
            </label>

            {settings.includeAndroidAdaptive && (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  fontSize: '0.84rem',
                  paddingInlineStart: '22px',
                }}
              >
                <input
                  type="checkbox"
                  checked={settings.adaptiveSafePadding}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, adaptiveSafePadding: e.target.checked }))
                  }
                />
                <span>{ui.adaptiveSafePaddingLabel}</span>
              </label>
            )}

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem' }}>
              <input
                type="checkbox"
                checked={settings.showSafeZone}
                onChange={(e) => setSettings((prev) => ({ ...prev, showSafeZone: e.target.checked }))}
              />
              <span>{ui.showSafeZoneLabel}</span>
            </label>
          </div>

          {/* Framing & Background Controls */}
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
              <div className="actions" style={{ gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                  onClick={() => setSettings((prev) => ({ ...prev, paddingPct: 0 }))}
                >
                  {ui.zeroPaddingPresetBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      paddingPct: ADAPTIVE_SAFE_ZONE.paddingPct,
                      showSafeZone: true,
                    }))
                  }
                >
                  {ui.safeZonePresetBtn}
                </button>
              </div>
            </div>

            <div className="stack" style={{ gap: '6px' }}>
              <span className="meta" style={{ fontSize: '0.82rem' }}>
                {ui.bgColorLabel}
              </span>
              <div className="row" style={{ gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  type="color"
                  aria-label={ui.bgHexLabel}
                  value={normalizedBgHex}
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
                <label htmlFor={bgHexId} style={{ flex: 1, minWidth: '110px', margin: 0 }}>
                  <input
                    id={bgHexId}
                    type="text"
                    value={bgHexInput}
                    placeholder="#FFFFFF"
                    onChange={(e) => handleHexChange(e.target.value)}
                    style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                  />
                </label>
                <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
                  {QUICK_BG_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={hex}
                      onClick={() => handleHexChange(hex)}
                      style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '6px',
                        backgroundColor: hex,
                        border:
                          normalizedBgHex === hex
                            ? '2px solid #2563eb'
                            : '1px solid rgba(100, 116, 139, 0.5)',
                        padding: 0,
                        cursor: 'pointer',
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <label
              htmlFor={appNameId}
              style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.84rem' }}
            >
              <span>{ui.appNameLabel}</span>
              <input
                id={appNameId}
                type="text"
                maxLength={BOUNDS.maxAppNameLength}
                value={settings.appName}
                placeholder={ui.appNamePlaceholder}
                onChange={(e) => setSettings((prev) => ({ ...prev, appName: e.target.value }))}
              />
            </label>
          </div>
        </section>

        {/* Right Panel: Stats, Primary ZIP Export, Live Phone Mockups, Table & Contents.json */}
        <section className="panel stack">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))',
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
              <span className="meta">{ui.statIosCompliance}</span>
              <strong>
                {!settings.includeIos
                  ? ui.complianceExcluded
                  : iosAlphaRisk
                    ? ui.complianceHasAlpha
                    : ui.complianceOpaque}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statAdaptiveSafe}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatPercent(lang, ADAPTIVE_SAFE_ZONE.safeRatio)}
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
            {settings.includeIos && (
              <button type="button" className="btn" onClick={handleDownloadContentsJson}>
                <IconDownload size={17} aria-hidden="true" />
                {ui.downloadContentsBtn}
              </button>
            )}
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
              {/* Live iOS & Android Home-Screen Mockups */}
              <div className="stack" style={{ gap: '12px' }}>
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
                      gap: '7px',
                    }}
                  >
                    <IconDeviceMobile size={20} aria-hidden="true" />
                    {ui.mockupsHeading}
                  </h2>
                  <div className="actions" style={{ gap: '6px' }}>
                    <button
                      type="button"
                      className={wallpaperTheme === 'light' ? 'btn primary' : 'btn'}
                      aria-pressed={wallpaperTheme === 'light'}
                      style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                      onClick={() => setWallpaperTheme('light')}
                    >
                      <IconSun size={15} aria-hidden="true" />
                      {ui.themeLight}
                    </button>
                    <button
                      type="button"
                      className={wallpaperTheme === 'dark' ? 'btn primary' : 'btn'}
                      aria-pressed={wallpaperTheme === 'dark'}
                      style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                      onClick={() => setWallpaperTheme('dark')}
                    >
                      <IconMoon size={15} aria-hidden="true" />
                      {ui.themeDark}
                    </button>
                  </div>
                </div>

                <div className="pair" style={{ alignItems: 'stretch' }}>
                  {/* iOS Home Screen Mockup */}
                  <div
                    className="stack"
                    style={{
                      ...wallpaperStyle,
                      borderRadius: '18px',
                      padding: '12px 14px 14px',
                      gap: '12px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '0.72rem',
                        opacity: 0.85,
                      }}
                    >
                      <span>{ui.iosHomeLabel}</span>
                      <span style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>9:41</span>
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                        gap: '10px',
                        justifyItems: 'center',
                        alignItems: 'start',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px' }}>
                        <div
                          style={{
                            position: 'relative',
                            width: '54px',
                            height: '54px',
                            borderRadius: `${IOS_SQUIRCLE_RADIUS_PCT}%`,
                            overflow: 'hidden',
                            boxShadow: '0 6px 14px rgba(15, 23, 42, 0.22)',
                            backgroundColor: normalizedBgHex,
                          }}
                        >
                          {(ios180Asset?.url ?? source.url) && (
                            <img
                              src={ios180Asset?.url ?? source.url}
                              alt={previewAppName}
                              width={54}
                              height={54}
                              style={{ width: '54px', height: '54px', objectFit: 'cover', display: 'block' }}
                            />
                          )}
                        </div>
                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 600,
                            maxWidth: '64px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            textAlign: 'center',
                          }}
                        >
                          {previewAppName}
                        </span>
                      </div>
                      <div style={placeholderTileStyle} aria-hidden="true" />
                      <div style={placeholderTileStyle} aria-hidden="true" />
                      <div style={placeholderTileStyle} aria-hidden="true" />
                    </div>

                    {/* Glass Dock Row */}
                    <div
                      style={{
                        marginTop: 'auto',
                        padding: '8px 12px',
                        borderRadius: '18px',
                        backgroundColor: isDarkWallpaper
                          ? 'rgba(15, 23, 42, 0.48)'
                          : 'rgba(255, 255, 255, 0.48)',
                        display: 'flex',
                        justifyContent: 'space-around',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <div
                        style={{
                          width: '38px',
                          height: '38px',
                          borderRadius: `${IOS_SQUIRCLE_RADIUS_PCT}%`,
                          overflow: 'hidden',
                          backgroundColor: normalizedBgHex,
                        }}
                      >
                        <img
                          src={ios180Asset?.url ?? source.url}
                          alt={previewAppName}
                          width={38}
                          height={38}
                          style={{ width: '38px', height: '38px', objectFit: 'cover', display: 'block' }}
                        />
                      </div>
                      <div
                        style={{
                          width: '38px',
                          height: '38px',
                          borderRadius: `${IOS_SQUIRCLE_RADIUS_PCT}%`,
                          backgroundColor: isDarkWallpaper ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.1)',
                        }}
                        aria-hidden="true"
                      />
                      <div
                        style={{
                          width: '38px',
                          height: '38px',
                          borderRadius: `${IOS_SQUIRCLE_RADIUS_PCT}%`,
                          backgroundColor: isDarkWallpaper ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.1)',
                        }}
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  {/* Android Adaptive Masks Mockup */}
                  <div
                    className="stack"
                    style={{
                      ...wallpaperStyle,
                      borderRadius: '18px',
                      padding: '12px 14px 14px',
                      gap: '12px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '0.72rem',
                        opacity: 0.85,
                      }}
                    >
                      <span>{ui.androidHomeLabel}</span>
                      <span style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>432px</span>
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                        gap: '10px',
                        justifyItems: 'center',
                        alignItems: 'center',
                        flex: 1,
                      }}
                    >
                      {(
                        [
                          { label: ui.maskCircle, radius: '50%' },
                          { label: ui.maskSquircle, radius: '28%' },
                          { label: ui.maskTeardrop, radius: '50% 50% 50% 10%' },
                        ] as const
                      ).map((mask) => (
                        <div
                          key={mask.label}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '6px',
                          }}
                        >
                          <div
                            style={{
                              width: '60px',
                              height: '60px',
                              borderRadius: mask.radius,
                              overflow: 'hidden',
                              backgroundColor: normalizedBgHex,
                              boxShadow: '0 6px 14px rgba(15, 23, 42, 0.22)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <img
                              src={adaptive432Asset?.url ?? play512Asset?.url ?? source.url}
                              alt={`${previewAppName} ${mask.label}`}
                              width={60}
                              height={60}
                              style={{ width: '60px', height: '60px', objectFit: 'contain', display: 'block' }}
                            />
                          </div>
                          <span style={{ fontSize: '0.7rem', opacity: 0.88 }}>{mask.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Store Listing & Safe-Zone Cards */}
                <div className="stack" style={{ gap: '6px' }}>
                  <span className="meta" style={{ fontSize: '0.82rem' }}>
                    {ui.storeCardsLabel}
                  </span>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                      gap: '10px',
                    }}
                  >
                    {/* App Store 1024 Card */}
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
                      <span className="meta" style={{ fontSize: '0.76rem' }}>
                        {ui.appStoreCardTitle}
                      </span>
                      <div
                        style={{
                          position: 'relative',
                          width: '96px',
                          height: '96px',
                          borderRadius: '8px',
                          overflow: 'hidden',
                          border: '1px solid rgba(148, 163, 184, 0.35)',
                          ...CHECKER_STYLE,
                        }}
                      >
                        <img
                          src={ios1024Asset?.url ?? source.url}
                          alt={ui.appStoreCardTitle}
                          width={96}
                          height={96}
                          style={{ width: '96px', height: '96px', objectFit: 'cover', display: 'block' }}
                        />
                        {settings.showSafeZone && (
                          <div
                            aria-hidden="true"
                            style={{
                              position: 'absolute',
                              inset: 0,
                              borderRadius: `${IOS_SQUIRCLE_RADIUS_PCT}%`,
                              border: '2px dashed #2563eb',
                              boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.75)',
                              pointerEvents: 'none',
                            }}
                          />
                        )}
                      </div>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          padding: '2px 8px',
                          borderRadius: '999px',
                          border: iosAlphaRisk
                            ? '1px solid rgba(217, 119, 6, 0.5)'
                            : '1px solid rgba(16, 185, 129, 0.45)',
                          backgroundColor: iosAlphaRisk
                            ? 'rgba(245, 158, 11, 0.12)'
                            : 'rgba(16, 185, 129, 0.1)',
                        }}
                      >
                        {iosAlphaRisk ? ui.appStoreBadgeAlphaWarn : ui.appStoreBadgeOpaque}
                      </span>
                    </div>

                    {/* Google Play 512 Card */}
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
                      <span className="meta" style={{ fontSize: '0.76rem' }}>
                        {ui.playStoreCardTitle}
                      </span>
                      <div
                        style={{
                          width: '96px',
                          height: '96px',
                          borderRadius: `${PLAY_STORE_RADIUS_PCT}%`,
                          overflow: 'hidden',
                          border: '1px solid rgba(148, 163, 184, 0.35)',
                          backgroundColor: normalizedBgHex,
                        }}
                      >
                        <img
                          src={play512Asset?.url ?? source.url}
                          alt={ui.playStoreCardTitle}
                          width={96}
                          height={96}
                          style={{ width: '96px', height: '96px', objectFit: 'cover', display: 'block' }}
                        />
                      </div>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          padding: '2px 8px',
                          borderRadius: '999px',
                          border: '1px solid rgba(37, 99, 235, 0.35)',
                          backgroundColor: 'rgba(37, 99, 235, 0.08)',
                        }}
                      >
                        {ui.playStoreBadge}
                      </span>
                    </div>

                    {/* Android Adaptive Foreground 432x432 Safe Zone Card */}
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
                      <span className="meta" style={{ fontSize: '0.76rem' }}>
                        {ui.adaptiveCardTitle}
                      </span>
                      <div
                        style={{
                          position: 'relative',
                          width: '96px',
                          height: '96px',
                          borderRadius: '8px',
                          overflow: 'hidden',
                          border: '1px solid rgba(148, 163, 184, 0.35)',
                          ...CHECKER_STYLE,
                        }}
                      >
                        <img
                          src={adaptive432Asset?.url ?? source.url}
                          alt={ui.adaptiveCardTitle}
                          width={96}
                          height={96}
                          style={{ width: '96px', height: '96px', objectFit: 'contain', display: 'block' }}
                        />
                        {settings.showSafeZone && (
                          <div
                            aria-hidden="true"
                            style={{
                              position: 'absolute',
                              top: `${ADAPTIVE_SAFE_ZONE.paddingPct}%`,
                              left: `${ADAPTIVE_SAFE_ZONE.paddingPct}%`,
                              width: `${ADAPTIVE_SAFE_ZONE.safeRatio * 100}%`,
                              height: `${ADAPTIVE_SAFE_ZONE.safeRatio * 100}%`,
                              borderRadius: '50%',
                              border: '2px dashed #10b981',
                              boxShadow: '0 0 0 1px rgba(255, 255, 255, 0.85)',
                              pointerEvents: 'none',
                            }}
                          />
                        )}
                      </div>
                      <span className="meta" style={{ fontSize: '0.71rem' }}>
                        {ui.adaptiveSafeCaption}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Generated Files Table */}
              <div className="stack" style={{ gap: '8px' }}>
                <h2 style={{ margin: 0, fontSize: '1.02rem' }}>{ui.variantsHeading}</h2>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colPreview}</th>
                        <th>{ui.colPath}</th>
                        <th>{ui.colSize}</th>
                        <th>{ui.colRole}</th>
                        <th>{ui.colBytes}</th>
                        <th>{ui.colAction}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeSpecs.map((spec) => {
                        const rendered = assets[spec.id];
                        return (
                          <tr key={spec.id}>
                            <td>
                              <div
                                style={{
                                  width: '36px',
                                  height: '36px',
                                  borderRadius: '7px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  border: '1px solid rgba(148, 163, 184, 0.25)',
                                  overflow: 'hidden',
                                  ...CHECKER_STYLE,
                                }}
                              >
                                {rendered && (
                                  <img
                                    src={rendered.url}
                                    alt={spec.zipPath}
                                    style={{
                                      width: '30px',
                                      height: '30px',
                                      objectFit: 'contain',
                                      display: 'block',
                                    }}
                                  />
                                )}
                              </div>
                            </td>
                            <td>
                              <code dir="ltr" style={{ fontSize: '0.78rem' }}>
                                {spec.zipPath}
                              </code>
                            </td>
                            <td
                              style={{
                                direction: 'ltr',
                                fontVariantNumeric: 'tabular-nums',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {spec.size}×{spec.size}
                            </td>
                            <td style={{ fontSize: '0.82rem' }}>
                              <span>{ui[spec.roleKey]}</span>{' '}
                              {spec.noAlphaRequired && rendered?.opaqueOutput && (
                                <span
                                  className="meta"
                                  style={{
                                    fontSize: '0.7rem',
                                    padding: '1px 6px',
                                    borderRadius: '999px',
                                    border: '1px solid rgba(16, 185, 129, 0.4)',
                                    marginInlineStart: '4px',
                                  }}
                                >
                                  {ui.badgeOpaque}
                                </span>
                              )}
                              {spec.adaptiveForeground && (
                                <span
                                  className="meta"
                                  style={{
                                    fontSize: '0.7rem',
                                    padding: '1px 6px',
                                    borderRadius: '999px',
                                    border: '1px solid rgba(37, 99, 235, 0.35)',
                                    marginInlineStart: '4px',
                                  }}
                                >
                                  {ui.badgeAlphaLayer}
                                </span>
                              )}
                            </td>
                            <td
                              style={{
                                direction: 'ltr',
                                fontVariantNumeric: 'tabular-nums',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {rendered ? fmtExactBytes(lang, rendered.bytes.length, ui.bytesUnit) : '—'}
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn"
                                disabled={!rendered}
                                style={{ padding: '4px 9px', fontSize: '0.78rem' }}
                                onClick={() => {
                                  if (rendered) {
                                    triggerBlobDownload(rendered.blob, spec.filename);
                                  }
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

          {/* Xcode Contents.json Output */}
          {settings.includeIos && (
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
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.02rem' }}>{ui.contentsJsonHeading}</h2>
                  <p className="meta" style={{ margin: '2px 0 0', fontSize: '0.79rem' }}>
                    {ui.contentsJsonNote}
                  </p>
                </div>
                <Copy text={contentsJsonText} common={common} />
              </div>
              <pre
                className="output"
                style={{
                  margin: 0,
                  maxHeight: '240px',
                  overflow: 'auto',
                  fontSize: '0.78rem',
                  lineHeight: 1.45,
                  direction: 'ltr',
                }}
              >
                {contentsJsonText}
              </pre>
            </div>
          )}

          <p className="meta" style={{ margin: 0, fontSize: '0.78rem' }}>
            {ui.privacyNote}
          </p>
        </section>
      </div>
    </div>
  );
}
