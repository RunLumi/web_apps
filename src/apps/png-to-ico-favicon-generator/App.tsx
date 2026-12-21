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
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatBytes, formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  buildHeadSnippet,
  buildStoredZip,
  buildWebManifest,
  computeCornerRadiusPx,
  computeDrawRect,
  DEFAULT_PACK_SETTINGS,
  detectImageFormatLabel,
  encodeIco,
  estimateStoredZipSize,
  ICO_SIZES,
  isSupportedImageInput,
  normalizeHexColor,
  PACK_FILENAMES,
  PACK_PNG_SIZES,
  PREVIEW_SIZES,
  validatePackSettings,
  type BackdropMode,
  type BackgroundMode,
  type FitMode,
  type IcoSize,
  type PackErrorCode,
  type PackPngSize,
  type PackSettings,
  type ZipEntry,
} from './icoPack';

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

type GeneratedPngAsset = {
  size: number;
  bytes: Uint8Array;
  blob: Blob;
  url: string;
};

type GeneratedPack = {
  icoBytes: Uint8Array;
  icoBlob: Blob;
  icoHeaderBytes: number;
  icoIncludedSizes: number[];
  pngBySize: Partial<Record<PackPngSize, GeneratedPngAsset>>;
  extraIcoBySize: Partial<Record<IcoSize, GeneratedPngAsset>>;
};

const ERROR_UI_KEYS: Record<PackErrorCode, string> = {
  'no-ico-sizes': 'errNoIcoSizes',
  'padding-range': 'errPaddingRange',
  'radius-range': 'errRadiusRange',
  'bg-hex': 'errBgHex',
  'apple-bg-hex': 'errAppleBgHex',
  'theme-hex': 'errThemeHex',
  'manifest-bg-hex': 'errManifestBgHex',
  'app-name-length': 'errAppNameLength',
  'short-name-length': 'errShortNameLength',
  'base-path-length': 'errBasePathLength',
};

const ROLE_UI_KEYS: Record<PackPngSize, string> = {
  16: 'rolePng16',
  32: 'rolePng32',
  48: 'rolePng48',
  180: 'roleApple',
  192: 'roleAndroid192',
  512: 'roleAndroid512',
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

const SAMPLE_PALETTES: ReadonlyArray<{ c1: string; c2: string; c3: string; accent: string }> = [
  { c1: '#2563EB', c2: '#4F46E5', c3: '#0D9488', accent: '#38BDF8' },
  { c1: '#EA580C', c2: '#E11D48', c3: '#7C3AED', accent: '#FBBF24' },
  { c1: '#059669', c2: '#0284C7', c3: '#1D4ED8', accent: '#6EE7B7' },
];

function getBackdropStyle(mode: BackdropMode): CSSProperties {
  if (mode === 'light') {
    return { backgroundColor: '#ffffff', color: '#0f172a' };
  }
  if (mode === 'dark') {
    return { backgroundColor: '#0f172a', color: '#f8fafc' };
  }
  return { ...CHECKER_STYLE, color: '#0f172a' };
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
  size: number,
  options: {
    fitMode: FitMode;
    paddingPct: number;
    radiusPct: number;
    bgHex: string | null;
  },
): Promise<GeneratedPngAsset> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { alpha: options.bgHex === null });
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

  const blob = await canvasToPngBlob(canvas);
  if (!blob) throw new Error('png-encode-failed');
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const url = URL.createObjectURL(blob);
  return { size, bytes, blob, url };
}

async function renderSampleEmblem(paletteIndex: number, fileName: string): Promise<File> {
  const palette = SAMPLE_PALETTES[paletteIndex % SAMPLE_PALETTES.length];
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) throw new Error('canvas-unavailable');

  ctx.clearRect(0, 0, size, size);

  // Outer transparent-friendly rounded diamond badge
  const bgGrad = ctx.createLinearGradient(56, 48, 456, 464);
  bgGrad.addColorStop(0, palette.c1);
  bgGrad.addColorStop(0.55, palette.c2);
  bgGrad.addColorStop(1, palette.c3);

  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.roundRect(44, 44, 424, 424, 108);
  ctx.fill();

  // Inner soft sheen arc
  const sheen = ctx.createRadialGradient(170, 120, 20, 180, 160, 280);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.roundRect(44, 44, 424, 424, 108);
  ctx.fill();

  // Crisp subtle inner border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(68, 68, 376, 376, 86);
  ctx.stroke();

  // Center crisp geometric emblem (bold enough to remain sharp at 16x16)
  const cx = 256;
  const cy = 256;

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx, 128);
  ctx.lineTo(378, cy);
  ctx.lineTo(cx, 384);
  ctx.lineTo(134, cy);
  ctx.closePath();
  ctx.fill();

  // Cutout inner prism core
  const innerGrad = ctx.createLinearGradient(196, 196, 316, 316);
  innerGrad.addColorStop(0, palette.c3);
  innerGrad.addColorStop(1, palette.c1);
  ctx.fillStyle = innerGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.fill();

  // Bright star dot highlight
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(cx - 16, cy - 16, 18, 0, Math.PI * 2);
  ctx.fill();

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

function revokePackUrls(pack: GeneratedPack | null): void {
  if (!pack) return;
  for (const asset of Object.values(pack.pngBySize)) {
    if (asset?.url) URL.revokeObjectURL(asset.url);
  }
  for (const asset of Object.values(pack.extraIcoBySize)) {
    if (asset?.url) URL.revokeObjectURL(asset.url);
  }
}

function fmtExactBytes(lang: AppProps['lang'], bytes: number, unit: string): string {
  if (bytes < 1024) {
    return `${formatNumber(lang, bytes, { maximumFractionDigits: 0 })} ${unit}`;
  }
  return formatBytes(lang, bytes);
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const fileInputId = useId();
  const bgHexId = useId();
  const appleBgHexId = useId();
  const appNameId = useId();
  const shortNameId = useId();
  const themeHexId = useId();
  const manifestBgHexId = useId();
  const basePathId = useId();

  const [source, setSource] = useState<SourceAsset | null>(null);
  const [settings, setSettings] = useState<PackSettings>(DEFAULT_PACK_SETTINGS);
  const [bgHexInput, setBgHexInput] = useState(DEFAULT_PACK_SETTINGS.backgroundColor);
  const [appleBgHexInput, setAppleBgHexInput] = useState(DEFAULT_PACK_SETTINGS.appleBackgroundColor);
  const [themeHexInput, setThemeHexInput] = useState(DEFAULT_PACK_SETTINGS.themeColor);
  const [manifestBgHexInput, setManifestBgHexInput] = useState(DEFAULT_PACK_SETTINGS.manifestBgColor);
  const [backdrop, setBackdrop] = useState<BackdropMode>('checker');
  const [isDragging, setIsDragging] = useState(false);
  const [isGeneratingSample, setIsGeneratingSample] = useState(false);
  const [isPackingZip, setIsPackingZip] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [pack, setPack] = useState<GeneratedPack | null>(null);

  const sampleIndexRef = useRef(0);
  const sourceRef = useRef<SourceAsset | null>(null);
  const packRef = useRef<GeneratedPack | null>(null);
  const renderSeqRef = useRef(0);
  const autoSampledRef = useRef(false);

  sourceRef.current = source;
  packRef.current = pack;

  useEffect(() => {
    return () => {
      if (sourceRef.current?.url) {
        URL.revokeObjectURL(sourceRef.current.url);
      }
      revokePackUrls(packRef.current);
    };
  }, []);

  const settingsErrors = useMemo(() => validatePackSettings(settings), [settings]);
  const hasSettingsErrors = settingsErrors.length > 0;

  const manifestJson = useMemo(
    () =>
      buildWebManifest({
        name: settings.appName,
        shortName: settings.shortName,
        themeColor: settings.themeColor,
        backgroundColor: settings.manifestBgColor,
        basePath: settings.basePath,
      }),
    [settings.appName, settings.shortName, settings.themeColor, settings.manifestBgColor, settings.basePath],
  );

  const headSnippet = useMemo(
    () =>
      buildHeadSnippet({
        icoSizes: settings.icoSizes,
        themeColor: settings.themeColor,
        basePath: settings.basePath,
        include48Png: true,
      }),
    [settings.icoSizes, settings.themeColor, settings.basePath],
  );

  const manifestBytes = useMemo(() => new TextEncoder().encode(manifestJson), [manifestJson]);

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
    [ui.decodeError, ui.rejectedTooLarge, ui.rejectedUnsupported, ui.statusReady, ui.statusSampleLoaded],
  );

  const handleGenerateSample = useCallback(async () => {
    setIsGeneratingSample(true);
    try {
      const idx = sampleIndexRef.current;
      sampleIndexRef.current += 1;
      const sampleFile = await renderSampleEmblem(idx, ui.sampleSourceName);
      await ingestFile(sampleFile, true);
    } catch {
      setErrorBanner(ui.decodeError);
    } finally {
      setIsGeneratingSample(false);
    }
  }, [ingestFile, ui.decodeError, ui.sampleSourceName]);

  // Populate a crisp geometric sample emblem on initial client mount so visitors can inspect & download immediately.
  useEffect(() => {
    if (autoSampledRef.current) return;
    autoSampledRef.current = true;
    void handleGenerateSample();
  }, [handleGenerateSample]);

  // Re-encode PNG variants and binary favicon.ico whenever source or visual framing settings change.
  useEffect(() => {
    if (!source || hasSettingsErrors) {
      if (!source && packRef.current) {
        revokePackUrls(packRef.current);
        setPack(null);
      }
      return;
    }

    const seq = ++renderSeqRef.current;
    const baseBgHex =
      settings.backgroundMode === 'solid'
        ? normalizeHexColor(settings.backgroundColor)
        : null;
    const appleBgHex =
      settings.backgroundMode === 'solid'
        ? baseBgHex
        : settings.appleSolidBg
          ? normalizeHexColor(settings.appleBackgroundColor)
          : null;

    const run = async () => {
      const pngBySize: Partial<Record<PackPngSize, GeneratedPngAsset>> = {};
      const extraIcoBySize: Partial<Record<IcoSize, GeneratedPngAsset>> = {};
      const createdUrls: string[] = [];

      try {
        // Render standard pack PNG sizes
        for (const size of PACK_PNG_SIZES) {
          const isApple = size === 180;
          const variant = await renderIconVariant(source.img, source.width, source.height, size, {
            fitMode: settings.fitMode,
            paddingPct: settings.paddingPct,
            radiusPct: isApple && appleBgHex !== null ? Math.min(settings.radiusPct, 0) : settings.radiusPct,
            bgHex: isApple ? appleBgHex : baseBgHex,
          });
          createdUrls.push(variant.url);
          pngBySize[size] = variant;
        }

        // Render any extra ICO-only sizes (64, 128, 256) selected by the user
        const sortedIcoSizes = [...new Set(settings.icoSizes)].sort((a, b) => a - b) as IcoSize[];
        const icoEntries: Array<{ size: number; pngBytes: Uint8Array }> = [];

        for (const size of sortedIcoSizes) {
          const reused = (pngBySize as Partial<Record<number, GeneratedPngAsset>>)[size];
          if (reused) {
            icoEntries.push({ size, pngBytes: reused.bytes });
          } else {
            const extra = await renderIconVariant(source.img, source.width, source.height, size, {
              fitMode: settings.fitMode,
              paddingPct: settings.paddingPct,
              radiusPct: settings.radiusPct,
              bgHex: baseBgHex,
            });
            createdUrls.push(extra.url);
            extraIcoBySize[size] = extra;
            icoEntries.push({ size, pngBytes: extra.bytes });
          }
        }

        if (seq !== renderSeqRef.current) {
          for (const url of createdUrls) URL.revokeObjectURL(url);
          return;
        }

        const icoBytes = encodeIco(icoEntries);
        const icoBlob = new Blob([new Uint8Array(icoBytes)], { type: 'image/x-icon' });
        const icoHeaderBytes = 6 + icoEntries.length * 16;

        revokePackUrls(packRef.current);
        setPack({
          icoBytes,
          icoBlob,
          icoHeaderBytes,
          icoIncludedSizes: sortedIcoSizes,
          pngBySize,
          extraIcoBySize,
        });
      } catch {
        for (const url of createdUrls) URL.revokeObjectURL(url);
        if (seq === renderSeqRef.current) {
          setErrorBanner(ui.decodeError);
        }
      }
    };

    void run();
  }, [
    source,
    hasSettingsErrors,
    settings.icoSizes,
    settings.fitMode,
    settings.paddingPct,
    settings.radiusPct,
    settings.backgroundMode,
    settings.backgroundColor,
    settings.appleSolidBg,
    settings.appleBackgroundColor,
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
    revokePackUrls(packRef.current);
    setSource(null);
    setPack(null);
    setStatusMessage('');
    setErrorBanner('');
  }, []);

  const handleResetSettings = useCallback(() => {
    setSettings(DEFAULT_PACK_SETTINGS);
    setBgHexInput(DEFAULT_PACK_SETTINGS.backgroundColor);
    setAppleBgHexInput(DEFAULT_PACK_SETTINGS.appleBackgroundColor);
    setThemeHexInput(DEFAULT_PACK_SETTINGS.themeColor);
    setManifestBgHexInput(DEFAULT_PACK_SETTINGS.manifestBgColor);
  }, []);

  const toggleIcoSize = useCallback((size: IcoSize) => {
    setSettings((prev) => {
      const exists = prev.icoSizes.includes(size);
      const next = exists
        ? prev.icoSizes.filter((s) => s !== size)
        : [...prev.icoSizes, size].sort((a, b) => a - b);
      return { ...prev, icoSizes: next };
    });
  }, []);

  const handleHexField = useCallback(
    (
      raw: string,
      setInput: (v: string) => void,
      field: 'backgroundColor' | 'appleBackgroundColor' | 'themeColor' | 'manifestBgColor',
    ) => {
      setInput(raw);
      const normalized = normalizeHexColor(raw);
      setSettings((prev) => ({
        ...prev,
        [field]: normalized ?? raw.trim(),
      }));
    },
    [],
  );

  const zipEstimateBytes = useMemo(() => {
    if (!pack) return 0;
    const entries: Array<{ name: string; byteLength: number }> = [
      { name: 'favicon.ico', byteLength: pack.icoBytes.length },
      { name: 'site.webmanifest', byteLength: manifestBytes.length },
    ];
    for (const size of PACK_PNG_SIZES) {
      const asset = pack.pngBySize[size];
      if (asset) {
        entries.push({ name: PACK_FILENAMES[size], byteLength: asset.bytes.length });
      }
    }
    return estimateStoredZipSize(entries);
  }, [pack, manifestBytes.length]);

  const handleDownloadIco = useCallback(() => {
    if (!pack) return;
    triggerBlobDownload(pack.icoBlob, 'favicon.ico');
  }, [pack]);

  const handleDownloadManifest = useCallback(() => {
    const blob = new Blob([new Uint8Array(manifestBytes)], {
      type: 'application/manifest+json;charset=utf-8',
    });
    triggerBlobDownload(blob, 'site.webmanifest');
  }, [manifestBytes]);

  const handleDownloadZip = useCallback(() => {
    if (!pack || hasSettingsErrors) return;
    setIsPackingZip(true);
    try {
      const entries: ZipEntry[] = [
        { name: 'favicon.ico', data: pack.icoBytes },
      ];
      for (const size of PACK_PNG_SIZES) {
        const asset = pack.pngBySize[size];
        if (asset) {
          entries.push({ name: PACK_FILENAMES[size], data: asset.bytes });
        }
      }
      entries.push({ name: 'site.webmanifest', data: manifestBytes });
      const zipBytes = buildStoredZip(entries);
      const zipBlob = new Blob([new Uint8Array(zipBytes)], { type: 'application/zip' });
      triggerBlobDownload(zipBlob, 'favicon-pack.zip');
      setStatusMessage(ui.statusZipDone);
    } finally {
      setIsPackingZip(false);
    }
  }, [pack, hasSettingsErrors, manifestBytes, ui.statusZipDone]);

  const getPreviewAsset = (size: (typeof PREVIEW_SIZES)[number]): GeneratedPngAsset | undefined => {
    if (!pack) return undefined;
    if (size === 64) {
      return pack.extraIcoBySize[64] ?? pack.pngBySize[192];
    }
    return pack.pngBySize[size];
  };

  const totalAssetsCount = PACK_PNG_SIZES.length + 2; // 6 PNGs + favicon.ico + site.webmanifest

  return (
    <div className="stack" dir={dir}>
      <div className="split">
        {/* Left panel: Source image + ICO/framing controls */}
        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <IconPhoto size={20} aria-hidden="true" />
              {ui.sourceHeading}
            </h2>
            <button
              type="button"
              className="btn"
              style={{ padding: '5px 10px', fontSize: '0.8rem' }}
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
              border: isDragging ? '2px dashed #2563eb' : '2px dashed rgba(100, 116, 139, 0.45)',
              backgroundColor: isDragging ? 'rgba(37, 99, 235, 0.06)' : 'rgba(148, 163, 184, 0.05)',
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
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
              <IconUpload size={26} aria-hidden="true" style={{ opacity: 0.75 }} />
              <div style={{ fontWeight: 600, fontSize: '0.94rem' }}>{ui.dropzonePrompt}</div>
              <div className="meta" style={{ fontSize: '0.8rem' }}>{ui.dropzoneHint}</div>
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
                border: '1px solid rgba(148, 163, 184, 0.28)',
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
                    style={{ fontSize: '0.78rem', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                  >
                    {source.formatLabel} · {source.width}×{source.height} ·{' '}
                    {fmtExactBytes(lang, source.byteSize, ui.bytesUnit)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn"
                style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                onClick={handleClearSource}
              >
                <IconTrash size={14} aria-hidden="true" />
                {ui.clearSourceBtn}
              </button>
            </div>
          )}

          {errorBanner && (
            <div
              role="alert"
              style={{
                border: '1px solid rgba(220, 38, 38, 0.45)',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                borderRadius: '10px',
                padding: '10px 12px',
              }}
            >
              <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', fontWeight: 600 }}>
                  <IconAlertTriangle size={16} aria-hidden="true" />
                  {errorBanner}
                </span>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '3px 8px', fontSize: '0.76rem' }}
                  onClick={() => setErrorBanner('')}
                >
                  {ui.dismissAlert}
                </button>
              </div>
            </div>
          )}

          {/* ICO Sizes Selector */}
          <div className="stack" style={{ gap: '8px' }}>
            <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{ui.icoSizesHeading}</div>
            <div
              className="actions"
              role="group"
              aria-label={ui.icoSizesHeading}
              style={{ gap: '6px', flexWrap: 'wrap' }}
            >
              {ICO_SIZES.map((size) => {
                const selected = settings.icoSizes.includes(size);
                return (
                  <button
                    key={size}
                    type="button"
                    aria-pressed={selected}
                    className={selected ? 'btn primary' : 'btn'}
                    style={{
                      padding: '6px 10px',
                      fontSize: '0.82rem',
                      direction: 'ltr',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                    onClick={() => toggleIcoSize(size)}
                  >
                    {size}×{size}
                  </button>
                );
              })}
            </div>
            <div className="meta" style={{ fontSize: '0.78rem' }}>{ui.icoSizesHint}</div>
            {settings.icoSizes.includes(256) && (
              <div
                className="meta"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.78rem',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(148, 163, 184, 0.08)',
                }}
              >
                <IconInfoCircle size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>{ui.ico256SpecNote}</span>
              </div>
            )}
          </div>

          {/* Framing & Shape */}
          <div className="stack" style={{ gap: '10px' }}>
            <div style={{ fontWeight: 600, fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <IconAdjustments size={17} aria-hidden="true" />
              {ui.framingHeading}
            </div>

            <div className="actions" role="group" aria-label={ui.fitModeLabel}>
              {(['contain', 'cover'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={settings.fitMode === mode}
                  className={settings.fitMode === mode ? 'btn primary' : 'btn'}
                  style={{ fontSize: '0.84rem' }}
                  onClick={() => setSettings((prev) => ({ ...prev, fitMode: mode }))}
                >
                  {mode === 'contain' ? ui.fitContain : ui.fitCover}
                </button>
              ))}
            </div>

            <Range
              label={ui.paddingLabel}
              value={settings.paddingPct}
              min={BOUNDS.minPaddingPct}
              max={BOUNDS.maxPaddingPct}
              step={1}
              unit="%"
              onChange={(paddingPct) => setSettings((prev) => ({ ...prev, paddingPct }))}
            />

            <Range
              label={ui.radiusLabel}
              value={settings.radiusPct}
              min={BOUNDS.minRadiusPct}
              max={BOUNDS.maxRadiusPct}
              step={1}
              unit="%"
              onChange={(radiusPct) => setSettings((prev) => ({ ...prev, radiusPct }))}
            />

            {/* Background mode */}
            <div className="stack" style={{ gap: '8px' }}>
              <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{ui.bgModeLabel}</div>
              <div className="actions" role="group" aria-label={ui.bgModeLabel}>
                {(['transparent', 'solid'] as BackgroundMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={settings.backgroundMode === mode}
                    className={settings.backgroundMode === mode ? 'btn primary' : 'btn'}
                    style={{ fontSize: '0.84rem' }}
                    onClick={() => setSettings((prev) => ({ ...prev, backgroundMode: mode }))}
                  >
                    {mode === 'transparent' ? ui.bgTransparent : ui.bgSolid}
                  </button>
                ))}
              </div>

              {settings.backgroundMode === 'solid' ? (
                <label htmlFor={bgHexId} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem' }}>
                  <span>{ui.bgHexLabel}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="color"
                      aria-label={ui.bgHexLabel}
                      value={normalizeHexColor(settings.backgroundColor) ?? '#FFFFFF'}
                      onChange={(e) => handleHexField(e.target.value.toUpperCase(), setBgHexInput, 'backgroundColor')}
                      style={{ width: '40px', height: '36px', padding: '2px', borderRadius: '6px', cursor: 'pointer' }}
                    />
                    <input
                      id={bgHexId}
                      type="text"
                      value={bgHexInput}
                      onChange={(e) => handleHexField(e.target.value, setBgHexInput, 'backgroundColor')}
                      placeholder="#FFFFFF"
                      style={{ width: '100%', fontFamily: 'monospace', direction: 'ltr' }}
                    />
                  </div>
                </label>
              ) : (
                <div
                  className="stack"
                  style={{
                    gap: '8px',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    backgroundColor: 'rgba(148, 163, 184, 0.04)',
                  }}
                >
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={settings.appleSolidBg}
                      onChange={(e) => setSettings((prev) => ({ ...prev, appleSolidBg: e.target.checked }))}
                    />
                    <span>{ui.appleBgToggleLabel}</span>
                  </label>
                  {settings.appleSolidBg && (
                    <label htmlFor={appleBgHexId} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.8rem' }}>
                      <span>{ui.appleBgHexLabel}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input
                          type="color"
                          aria-label={ui.appleBgHexLabel}
                          value={normalizeHexColor(settings.appleBackgroundColor) ?? '#FFFFFF'}
                          onChange={(e) =>
                            handleHexField(e.target.value.toUpperCase(), setAppleBgHexInput, 'appleBackgroundColor')
                          }
                          style={{ width: '36px', height: '32px', padding: '2px', borderRadius: '6px', cursor: 'pointer' }}
                        />
                        <input
                          id={appleBgHexId}
                          type="text"
                          value={appleBgHexInput}
                          onChange={(e) => handleHexField(e.target.value, setAppleBgHexInput, 'appleBackgroundColor')}
                          placeholder="#FFFFFF"
                          style={{ width: '100%', fontFamily: 'monospace', direction: 'ltr' }}
                        />
                      </div>
                    </label>
                  )}
                  <div className="meta" style={{ fontSize: '0.76rem' }}>{ui.appleBgTip}</div>
                </div>
              )}
            </div>
          </div>

          {hasSettingsErrors && (
            <div
              role="alert"
              style={{
                border: '1px solid rgba(220, 38, 38, 0.45)',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                borderRadius: '10px',
                padding: '10px 12px',
                fontSize: '0.82rem',
              }}
            >
              <ul style={{ margin: 0, paddingInlineStart: '18px' }}>
                {settingsErrors.map((code) => (
                  <li key={code}>{ui[ERROR_UI_KEYS[code]]}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Right panel: Live preview & primary exports */}
        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <IconStack2 size={20} aria-hidden="true" />
              {ui.previewHeading}
            </h2>
            <div className="actions" role="group" aria-label={ui.backdropLabel} style={{ gap: '4px' }}>
              <button
                type="button"
                aria-pressed={backdrop === 'checker'}
                className={backdrop === 'checker' ? 'btn primary' : 'btn'}
                style={{ padding: '4px 8px', fontSize: '0.78rem' }}
                onClick={() => setBackdrop('checker')}
              >
                <IconStack2 size={14} aria-hidden="true" />
                {ui.backdropChecker}
              </button>
              <button
                type="button"
                aria-pressed={backdrop === 'light'}
                className={backdrop === 'light' ? 'btn primary' : 'btn'}
                style={{ padding: '4px 8px', fontSize: '0.78rem' }}
                onClick={() => setBackdrop('light')}
              >
                <IconSun size={14} aria-hidden="true" />
                {ui.backdropLight}
              </button>
              <button
                type="button"
                aria-pressed={backdrop === 'dark'}
                className={backdrop === 'dark' ? 'btn primary' : 'btn'}
                style={{ padding: '4px 8px', fontSize: '0.78rem' }}
                onClick={() => setBackdrop('dark')}
              >
                <IconMoon size={14} aria-hidden="true" />
                {ui.backdropDark}
              </button>
            </div>
          </div>

          {!source || !pack ? (
            <div
              className="meta"
              style={{
                padding: '32px 16px',
                textAlign: 'center',
                borderRadius: '12px',
                border: '1px dashed rgba(148, 163, 184, 0.4)',
              }}
            >
              {ui.emptyPreviewText}
            </div>
          ) : (
            <>
              {/* Multi-size inspection grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(92px, 1fr))',
                  gap: '10px',
                }}
              >
                {PREVIEW_SIZES.map((size) => {
                  const asset = getPreviewAsset(size);
                  const displayPx = size <= 48 ? size : size === 64 ? 64 : 76;
                  const showPixelated = size === 16 || size === 32;
                  return (
                    <div
                      key={size}
                      style={{
                        borderRadius: '10px',
                        border: '1px solid rgba(148, 163, 184, 0.28)',
                        padding: '10px 8px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        minHeight: '132px',
                        ...getBackdropStyle(backdrop),
                      }}
                    >
                      <div
                        style={{
                          height: '76px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {asset && (
                          <img
                            src={asset.url}
                            alt={`${size}×${size}`}
                            style={{
                              width: `${displayPx}px`,
                              height: `${displayPx}px`,
                              objectFit: 'contain',
                              imageRendering: showPixelated ? 'pixelated' : 'auto',
                            }}
                          />
                        )}
                      </div>
                      <div style={{ textAlign: 'center', lineHeight: 1.25 }}>
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            direction: 'ltr',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {size}×{size}
                        </div>
                        <div
                          style={{
                            fontSize: '0.72rem',
                            opacity: 0.78,
                            direction: 'ltr',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {asset ? fmtExactBytes(lang, asset.bytes.length, ui.bytesUnit) : '—'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pixel-grid zoom strip for 16px & 32px legibility check */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  border: '1px solid rgba(148, 163, 184, 0.24)',
                  ...getBackdropStyle(backdrop),
                }}
              >
                <div style={{ fontSize: '0.8rem', fontWeight: 600 }}>{ui.pixelGridLabel}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  {([16, 32] as const).map((sz) => {
                    const asset = pack.pngBySize[sz];
                    return (
                      <div key={sz} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {asset && (
                          <img
                            src={asset.url}
                            alt={`${sz}×${sz}`}
                            style={{
                              width: '48px',
                              height: '48px',
                              imageRendering: 'pixelated',
                              border: '1px solid rgba(148, 163, 184, 0.4)',
                            }}
                          />
                        )}
                        <span
                          style={{
                            fontSize: '0.74rem',
                            fontWeight: 600,
                            direction: 'ltr',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {sz}px
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="meta" style={{ fontSize: '0.78rem' }}>{ui.actualSizeNote}</div>

              {/* Stats summary */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                  gap: '8px',
                }}
              >
                <div className="stat">
                  <span className="meta" style={{ fontSize: '0.76rem' }}>{ui.statIcoSize}</span>
                  <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {fmtExactBytes(lang, pack.icoBytes.length, ui.bytesUnit)}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta" style={{ fontSize: '0.76rem' }}>{ui.statIcoHeader}</span>
                  <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {fmtExactBytes(lang, pack.icoHeaderBytes, ui.bytesUnit)}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta" style={{ fontSize: '0.76rem' }}>{ui.statAssetsCount}</span>
                  <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, totalAssetsCount, { maximumFractionDigits: 0 })}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta" style={{ fontSize: '0.76rem' }}>{ui.statZipSize}</span>
                  <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {fmtExactBytes(lang, zipEstimateBytes, ui.bytesUnit)}
                  </strong>
                </div>
              </div>

              {/* Primary export buttons */}
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={hasSettingsErrors}
                  onClick={handleDownloadIco}
                >
                  <IconDownload size={18} aria-hidden="true" />
                  {ui.downloadIcoBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={hasSettingsErrors || isPackingZip}
                  onClick={handleDownloadZip}
                >
                  <IconFileDownload size={18} aria-hidden="true" />
                  {isPackingZip ? ui.buildingZipLabel : ui.downloadZipBtn}
                </button>
              </div>

              {statusMessage && (
                <div className="meta" role="status" aria-live="polite" style={{ fontSize: '0.8rem' }}>
                  {statusMessage}
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* Pack Assets Table */}
      {pack && (
        <section className="panel stack">
          <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <IconFileDownload size={20} aria-hidden="true" />
            {ui.assetsHeading}
          </h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colFile}</th>
                  <th>{ui.colDimensions}</th>
                  <th>{ui.colRole}</th>
                  <th>{ui.colSize}</th>
                  <th>{ui.colAction}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <code dir="ltr" style={{ fontWeight: 600 }}>favicon.ico</code>
                  </td>
                  <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {pack.icoIncludedSizes.map((s) => `${s}`).join(', ')} px
                  </td>
                  <td className="meta">
                    {ui.roleIco} ({ui.headerTagLabel}: {pack.icoHeaderBytes} {ui.bytesUnit})
                  </td>
                  <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    {fmtExactBytes(lang, pack.icoBytes.length, ui.bytesUnit)}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                      onClick={handleDownloadIco}
                    >
                      <IconDownload size={14} aria-hidden="true" />
                      {ui.downloadOneBtn}
                    </button>
                  </td>
                </tr>

                {PACK_PNG_SIZES.map((size) => {
                  const asset = pack.pngBySize[size];
                  const filename = PACK_FILENAMES[size];
                  if (!asset) return null;
                  return (
                    <tr key={size}>
                      <td>
                        <code dir="ltr">{filename}</code>
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {size}×{size}
                      </td>
                      <td className="meta">{ui[ROLE_UI_KEYS[size]]}</td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {fmtExactBytes(lang, asset.bytes.length, ui.bytesUnit)}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn"
                          style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                          onClick={() => triggerBlobDownload(asset.blob, filename)}
                        >
                          <IconDownload size={14} aria-hidden="true" />
                          {ui.downloadOneBtn}
                        </button>
                      </td>
                    </tr>
                  );
                })}

                <tr>
                  <td>
                    <code dir="ltr">site.webmanifest</code>
                  </td>
                  <td style={{ direction: 'ltr' }}>JSON</td>
                  <td className="meta">{ui.roleManifest}</td>
                  <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    {fmtExactBytes(lang, manifestBytes.length, ui.bytesUnit)}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                      onClick={handleDownloadManifest}
                    >
                      <IconDownload size={14} aria-hidden="true" />
                      {ui.downloadOneBtn}
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Webmanifest Editor & HTML Snippet Panel */}
      <section className="panel stack">
        <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <IconCode size={20} aria-hidden="true" />
          {ui.manifestHeading}
        </h2>

        <div className="pair">
          <label htmlFor={appNameId} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.84rem' }}>
            <span>{ui.appNameLabel}</span>
            <input
              id={appNameId}
              type="text"
              maxLength={BOUNDS.maxAppNameLength}
              value={settings.appName}
              placeholder={ui.placeholderAppName}
              onChange={(e) => setSettings((prev) => ({ ...prev, appName: e.target.value }))}
            />
          </label>
          <label htmlFor={shortNameId} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.84rem' }}>
            <span>{ui.shortNameLabel}</span>
            <input
              id={shortNameId}
              type="text"
              maxLength={BOUNDS.maxShortNameLength}
              value={settings.shortName}
              placeholder={ui.placeholderShortName}
              onChange={(e) => setSettings((prev) => ({ ...prev, shortName: e.target.value }))}
            />
          </label>
        </div>

        <div className="pair">
          <label htmlFor={themeHexId} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.84rem' }}>
            <span>{ui.themeColorLabel}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input
                type="color"
                aria-label={ui.themeColorLabel}
                value={normalizeHexColor(settings.themeColor) ?? '#2563EB'}
                onChange={(e) => handleHexField(e.target.value.toUpperCase(), setThemeHexInput, 'themeColor')}
                style={{ width: '40px', height: '36px', padding: '2px', borderRadius: '6px', cursor: 'pointer' }}
              />
              <input
                id={themeHexId}
                type="text"
                value={themeHexInput}
                onChange={(e) => handleHexField(e.target.value, setThemeHexInput, 'themeColor')}
                placeholder="#2563EB"
                style={{ width: '100%', fontFamily: 'monospace', direction: 'ltr' }}
              />
            </div>
          </label>

          <label htmlFor={manifestBgHexId} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.84rem' }}>
            <span>{ui.manifestBgLabel}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input
                type="color"
                aria-label={ui.manifestBgLabel}
                value={normalizeHexColor(settings.manifestBgColor) ?? '#FFFFFF'}
                onChange={(e) =>
                  handleHexField(e.target.value.toUpperCase(), setManifestBgHexInput, 'manifestBgColor')
                }
                style={{ width: '40px', height: '36px', padding: '2px', borderRadius: '6px', cursor: 'pointer' }}
              />
              <input
                id={manifestBgHexId}
                type="text"
                value={manifestBgHexInput}
                onChange={(e) => handleHexField(e.target.value, setManifestBgHexInput, 'manifestBgColor')}
                placeholder="#FFFFFF"
                style={{ width: '100%', fontFamily: 'monospace', direction: 'ltr' }}
              />
            </div>
          </label>
        </div>

        <label htmlFor={basePathId} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.84rem' }}>
          <span>{ui.basePathLabel}</span>
          <input
            id={basePathId}
            type="text"
            maxLength={BOUNDS.maxBasePathLength}
            value={settings.basePath}
            placeholder={ui.placeholderBasePath}
            onChange={(e) => setSettings((prev) => ({ ...prev, basePath: e.target.value }))}
            style={{ fontFamily: 'monospace', direction: 'ltr' }}
          />
          <span className="meta" style={{ fontSize: '0.78rem' }}>{ui.basePathHint}</span>
        </label>

        <div className="split">
          <div className="stack" style={{ gap: '8px', minWidth: 0 }}>
            <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <strong style={{ fontSize: '0.9rem' }}>{ui.snippetHeading}</strong>
              <Copy text={headSnippet} common={common}>
                {ui.copySnippetBtn}
              </Copy>
            </div>
            <pre
              className="output"
              dir="ltr"
              style={{
                margin: 0,
                overflowX: 'auto',
                whiteSpace: 'pre',
                fontSize: '0.78rem',
                lineHeight: 1.5,
              }}
            >
              {headSnippet}
            </pre>
          </div>

          <div className="stack" style={{ gap: '8px', minWidth: 0 }}>
            <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <strong style={{ fontSize: '0.9rem' }}>{ui.manifestJsonHeading}</strong>
              <div className="actions" style={{ gap: '6px' }}>
                <Copy text={manifestJson} common={common}>
                  {ui.copyManifestBtn}
                </Copy>
                <button type="button" className="btn" onClick={handleDownloadManifest}>
                  <IconDownload size={16} aria-hidden="true" />
                  {ui.downloadManifestBtn}
                </button>
              </div>
            </div>
            <pre
              className="output"
              dir="ltr"
              style={{
                margin: 0,
                overflowX: 'auto',
                whiteSpace: 'pre',
                fontSize: '0.78rem',
                lineHeight: 1.5,
              }}
            >
              {manifestJson}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
