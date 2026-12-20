import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconCheck,
  IconCopy,
  IconDownload,
  IconPhotoUp,
  IconRestore,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  ACCEPTED_MIME_TYPES,
  buildContrastMatrix,
  buildExportFilename,
  computePaletteStats,
  computeSampleDimensions,
  DEFAULT_SWATCHES,
  exportPalette,
  extractPaletteFromRgba,
  formatHsl,
  formatOklch,
  formatRgb,
  getExportExtension,
  getExportMimeType,
  MAX_SWATCHES,
  MIN_SWATCHES,
  recomputeSwatchFromHex,
  sortSwatches,
  validateImageDimensions,
  validateImageFileMeta,
  type ExportFormat,
  type PaletteStats,
  type SortMode,
  type Swatch,
  type WcagGrade,
} from './palette';

type SampleId = 'bauhaus' | 'coastal';

type SourceAsset = {
  source: CanvasImageSource;
  width: number;
  height: number;
  name: string;
  sampleId: SampleId | null;
  bitmap?: ImageBitmap;
};

type ContrastView = 'quick' | 'matrix';

const SAMPLE_WIDTH = 640;
const SAMPLE_HEIGHT = 400;

function createBauhausCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SAMPLE_WIDTH;
  canvas.height = SAMPLE_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const w = SAMPLE_WIDTH;
  const h = SAMPLE_HEIGHT;

  // Base deep navy field
  ctx.fillStyle = '#1D3557';
  ctx.fillRect(0, 0, w, h);

  // Subtle top-right plum panel
  ctx.fillStyle = '#5B3758';
  ctx.fillRect(w * 0.56, 0, w * 0.44, h * 0.52);

  // Large golden ochre sun disc
  ctx.fillStyle = '#E9C46A';
  ctx.beginPath();
  ctx.arc(w * 0.34, h * 0.36, 108, 0, Math.PI * 2);
  ctx.fill();

  // Warm cream half-circle overlapping upper right
  ctx.fillStyle = '#F4F1DE';
  ctx.beginPath();
  ctx.arc(w * 0.72, h * 0.32, 76, Math.PI * 0.5, Math.PI * 1.5);
  ctx.closePath();
  ctx.fill();

  // Cream geometric pillar accent
  ctx.fillStyle = '#F4F1DE';
  ctx.fillRect(w * 0.72, h * 0.13, w * 0.12, h * 0.39);

  // Aegean teal geometric sea band & arc
  ctx.fillStyle = '#2A9D8F';
  ctx.fillRect(0, h * 0.56, w * 0.62, h * 0.44);

  ctx.beginPath();
  ctx.moveTo(0, h * 0.56);
  ctx.lineTo(w * 0.24, h * 0.36);
  ctx.lineTo(w * 0.44, h * 0.56);
  ctx.closePath();
  ctx.fillStyle = '#2A9D8F';
  ctx.fill();

  // Terracotta coral bold block & arch
  ctx.fillStyle = '#E76F51';
  ctx.fillRect(w * 0.56, h * 0.52, w * 0.44, h * 0.48);

  ctx.beginPath();
  ctx.arc(w * 0.78, h * 0.78, 86, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = '#E9C46A';
  ctx.fill();

  // Deep plum mountain triangle anchoring left foreground
  ctx.fillStyle = '#5B3758';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.64);
  ctx.lineTo(w * 0.3, h);
  ctx.closePath();
  ctx.fill();

  // Crisp navy vertical rhythm bars
  ctx.fillStyle = '#1D3557';
  ctx.fillRect(w * 0.44, h * 0.56, 26, h * 0.44);

  // Cream sun reflection stripe
  ctx.fillStyle = '#F4F1DE';
  ctx.fillRect(w * 0.16, h * 0.74, w * 0.22, 16);
  ctx.fillRect(w * 0.21, h * 0.82, w * 0.14, 12);

  // Coral accent circle inside teal zone
  ctx.fillStyle = '#E76F51';
  ctx.beginPath();
  ctx.arc(w * 0.16, h * 0.64, 34, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

function createCoastalDuskCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SAMPLE_WIDTH;
  canvas.height = SAMPLE_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const w = SAMPLE_WIDTH;
  const h = SAMPLE_HEIGHT;

  // Dusk twilight sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  sky.addColorStop(0, '#2B2D42');
  sky.addColorStop(0.52, '#D96B84');
  sky.addColorStop(1, '#F4A261');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h * 0.62);

  // Glowing cream sun sitting low on the horizon
  ctx.fillStyle = '#F8EDEB';
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.58, 72, Math.PI, 0);
  ctx.closePath();
  ctx.fill();

  // Soft horizon cloud bands
  ctx.fillStyle = 'rgba(248, 237, 235, 0.42)';
  ctx.fillRect(w * 0.08, h * 0.26, 150, 14);
  ctx.fillRect(w * 0.64, h * 0.2, 168, 12);
  ctx.fillRect(w * 0.72, h * 0.34, 120, 10);

  // Distant slate ridge
  ctx.fillStyle = '#264653';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.62);
  ctx.lineTo(w * 0.16, h * 0.44);
  ctx.lineTo(w * 0.34, h * 0.57);
  ctx.lineTo(w * 0.66, h * 0.58);
  ctx.lineTo(w * 0.84, h * 0.43);
  ctx.lineTo(w, h * 0.54);
  ctx.lineTo(w, h * 0.64);
  ctx.lineTo(0, h * 0.64);
  ctx.closePath();
  ctx.fill();

  // Sea gradient
  const sea = ctx.createLinearGradient(0, h * 0.62, 0, h);
  sea.addColorStop(0, '#4895A3');
  sea.addColorStop(0.55, '#264653');
  sea.addColorStop(1, '#1D2538');
  ctx.fillStyle = sea;
  ctx.fillRect(0, h * 0.62, w, h * 0.38);

  // Amber & cream shimmer ripples
  for (let i = 0; i < 8; i += 1) {
    const ry = h * 0.65 + i * 16;
    const half = Math.max(22, 118 - i * 12);
    ctx.fillStyle = i < 3 ? '#F8EDEB' : '#F4A261';
    ctx.fillRect(w * 0.5 - half, ry, half * 2, 5);
  }

  return canvas;
}

function getGradeBadgeStyle(grade: WcagGrade): {
  background: string;
  color: string;
  border: string;
} {
  if (grade === 'AAA') {
    return {
      background: 'rgba(16, 185, 129, 0.16)',
      color: '#047857',
      border: '1px solid rgba(16, 185, 129, 0.4)',
    };
  }
  if (grade === 'AA') {
    return {
      background: 'rgba(37, 99, 235, 0.14)',
      color: '#1d4ed8',
      border: '1px solid rgba(37, 99, 235, 0.35)',
    };
  }
  if (grade === 'AA-large') {
    return {
      background: 'rgba(245, 158, 11, 0.18)',
      color: '#b45309',
      border: '1px solid rgba(245, 158, 11, 0.4)',
    };
  }
  return {
    background: 'rgba(220, 38, 38, 0.12)',
    color: '#b91c1c',
    border: '1px solid rgba(220, 38, 38, 0.32)',
  };
}

function renderSwatchCardCanvas(
  swatches: readonly Swatch[],
  stats: PaletteStats,
  title: string,
  subtitle: string,
  footer: string,
  hueLabel: string,
): HTMLCanvasElement {
  const width = 1200;
  const height = 675;
  const pad = 48;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const fontStack = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const monoStack = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

  // Crisp studio canvas background
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, height);

  // Subtle card frame
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, width - 36, height - 36);

  // Header
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 34px ${fontStack}`;
  ctx.fillText(title, pad, 76);

  ctx.fillStyle = '#475569';
  ctx.font = `500 18px ${fontStack}`;
  ctx.fillText(subtitle, pad, 108);

  // Right header metric
  ctx.textAlign = 'right';
  ctx.fillStyle = '#334155';
  ctx.font = `600 18px ${fontStack}`;
  ctx.fillText(`${hueLabel}: ${stats.hueSpreadDeg}°`, width - pad, 76);
  ctx.fillStyle = '#64748B';
  ctx.font = `500 16px ${monoStack}`;
  ctx.fillText(stats.dominantHex, width - pad, 108);
  ctx.textAlign = 'left';

  // Proportion strip
  const barX = pad;
  const barY = 132;
  const barW = width - pad * 2;
  const barH = 28;
  let cursor = barX;
  for (let i = 0; i < swatches.length; i += 1) {
    const segW = i === swatches.length - 1 ? barX + barW - cursor : Math.max(2, barW * swatches[i].share);
    ctx.fillStyle = swatches[i].hex;
    ctx.fillRect(cursor, barY, segW, barH);
    cursor += segW;
  }

  // Swatch columns
  const gridTop = 186;
  const gridH = 406;
  const gap = 14;
  const cols = swatches.length;
  const cardW = (barW - gap * Math.max(0, cols - 1)) / Math.max(1, cols);
  const showCompact = cols >= 8;

  for (let i = 0; i < cols; i += 1) {
    const s = swatches[i];
    const x = barX + i * (cardW + gap);
    const swatchH = 258;

    // Color block
    ctx.fillStyle = s.hex;
    ctx.fillRect(x, gridTop, cardW, swatchH);

    // Subtle border for very light colors
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.1)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, gridTop, cardW, gridH);

    // Share badge inside color block
    ctx.fillStyle = s.bestTextHex;
    ctx.font = `700 ${showCompact ? 13 : 16}px ${fontStack}`;
    ctx.fillText(`${(s.share * 100).toFixed(1)}%`, x + 12, gridTop + 28);

    // White info footer inside swatch card
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x, gridTop + swatchH, cardW, gridH - swatchH);

    ctx.fillStyle = '#0F172A';
    ctx.font = `700 ${showCompact ? 14 : 18}px ${monoStack}`;
    ctx.fillText(s.hex, x + 10, gridTop + swatchH + 34);

    ctx.fillStyle = '#334155';
    ctx.font = `600 ${showCompact ? 11 : 13}px ${fontStack}`;
    const trimmedLabel = s.label.length > (showCompact ? 11 : 18) ? `${s.label.slice(0, showCompact ? 10 : 17)}…` : s.label;
    ctx.fillText(trimmedLabel, x + 10, gridTop + swatchH + 58);

    if (!showCompact) {
      ctx.fillStyle = '#64748B';
      ctx.font = `500 12px ${monoStack}`;
      ctx.fillText(`${s.rgb.r}, ${s.rgb.g}, ${s.rgb.b}`, x + 10, gridTop + swatchH + 86);
      ctx.fillText(`${s.hsl.h}° ${s.hsl.s}% ${s.hsl.l}%`, x + 10, gridTop + swatchH + 108);
      ctx.fillStyle = '#0F172A';
      ctx.font = `600 12px ${monoStack}`;
      ctx.fillText(`${s.bestContrast.toFixed(2)}:1`, x + 10, gridTop + swatchH + 132);
    }
  }

  // Footer
  ctx.fillStyle = '#64748B';
  ctx.font = `500 15px ${fontStack}`;
  ctx.fillText(footer, pad, height - 38);

  return canvas;
}

export default function App({ lang, ui, common }: AppProps) {
  const [asset, setAsset] = useState<SourceAsset | null>(null);
  const [over, setOver] = useState(false);
  const [fileError, setFileError] = useState('');
  const [extractError, setExtractError] = useState('');

  const [colorCount, setColorCount] = useState(DEFAULT_SWATCHES);
  const [sortBy, setSortBy] = useState<SortMode>('dominance');
  const [ignoreExtremes, setIgnoreExtremes] = useState(false);

  const [swatches, setSwatches] = useState<Swatch[]>([]);
  const [pixelStats, setPixelStats] = useState<{ sampledPixels: number; skippedPixels: number }>({
    sampledPixels: 0,
    skippedPixels: 0,
  });

  const [hexDrafts, setHexDrafts] = useState<Record<string, string>>({});
  const [hexErrors, setHexErrors] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [contrastView, setContrastView] = useState<ContrastView>('quick');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('css');
  const [exportPrefix, setExportPrefix] = useState('color');

  const sourcePreviewRef = useRef<HTMLCanvasElement | null>(null);
  const assetRef = useRef<SourceAsset | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  assetRef.current = asset;

  const pctFmt = useMemo(
    () =>
      new Intl.NumberFormat(lang, {
        style: 'percent',
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    [lang],
  );
  const ratioFmt = useMemo(
    () => new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [lang],
  );
  const intFmt = useMemo(() => new Intl.NumberFormat(lang), [lang]);

  const disposeAsset = useCallback((current: SourceAsset | null) => {
    current?.bitmap?.close();
  }, []);

  const loadSample = useCallback(
    (sampleId: SampleId) => {
      setFileError('');
      setExtractError('');
      const sampleCanvas = sampleId === 'coastal' ? createCoastalDuskCanvas() : createBauhausCanvas();
      const sampleName = sampleId === 'coastal' ? ui.sampleCoastalName : ui.sampleBauhausName;
      setAsset((prev) => {
        disposeAsset(prev);
        return {
          source: sampleCanvas,
          width: sampleCanvas.width,
          height: sampleCanvas.height,
          name: sampleName,
          sampleId,
        };
      });
    },
    [disposeAsset, ui.sampleBauhausName, ui.sampleCoastalName],
  );

  useEffect(() => {
    loadSample('bauhaus');
    return () => {
      disposeAsset(assetRef.current);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, [disposeAsset, loadSample]);

  const handleFile = useCallback(
    async (file: File) => {
      setFileError('');
      setExtractError('');
      const metaCheck = validateImageFileMeta(file.type, file.size);
      if (!metaCheck.ok) {
        setFileError(metaCheck.error === 'invalid_type' ? ui.errorType : ui.errorSize);
        return;
      }

      let bmp: ImageBitmap | undefined;
      try {
        bmp = await createImageBitmap(file);
        const dimCheck = validateImageDimensions(bmp.width, bmp.height);
        if (!dimCheck.ok) {
          bmp.close();
          setFileError(dimCheck.error === 'too_many_pixels' ? ui.errorPixels : ui.errorDimensions);
          return;
        }
        const loaded: SourceAsset = {
          source: bmp,
          width: dimCheck.value.width,
          height: dimCheck.value.height,
          name: file.name,
          sampleId: null,
          bitmap: bmp,
        };
        bmp = undefined;
        setAsset((prev) => {
          disposeAsset(prev);
          return loaded;
        });
      } catch {
        bmp?.close();
        setFileError(ui.errorDecode);
      }
    },
    [disposeAsset, ui.errorDecode, ui.errorDimensions, ui.errorPixels, ui.errorSize, ui.errorType],
  );

  // Render preview thumbnail of loaded source image
  useEffect(() => {
    const canvas = sourcePreviewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!asset) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const maxW = 420;
    const maxH = 260;
    const scale = Math.min(maxW / asset.width, maxH / asset.height, 1);
    const dw = Math.max(1, Math.round(asset.width * scale));
    const dh = Math.max(1, Math.round(asset.height * scale));
    canvas.width = dw;
    canvas.height = dh;
    ctx.clearRect(0, 0, dw, dh);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(asset.source, 0, 0, dw, dh);
  }, [asset]);

  // Run Median-Cut extraction whenever asset or quantization options change
  useEffect(() => {
    if (!asset) {
      setSwatches([]);
      setPixelStats({ sampledPixels: 0, skippedPixels: 0 });
      setHexDrafts({});
      setHexErrors({});
      setExtractError('');
      return;
    }

    try {
      const sampleDims = computeSampleDimensions(asset.width, asset.height);
      const canvas = document.createElement('canvas');
      canvas.width = sampleDims.width;
      canvas.height = sampleDims.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        setExtractError(ui.errorExtract);
        return;
      }

      ctx.clearRect(0, 0, sampleDims.width, sampleDims.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(asset.source, 0, 0, sampleDims.width, sampleDims.height);
      const imgData = ctx.getImageData(0, 0, sampleDims.width, sampleDims.height);
      canvas.width = 0;
      canvas.height = 0;

      const res = extractPaletteFromRgba(imgData.data, sampleDims.width, sampleDims.height, {
        count: colorCount,
        ignoreExtremes,
        sortBy,
      });

      if (!res.ok) {
        setSwatches([]);
        setPixelStats({ sampledPixels: 0, skippedPixels: 0 });
        setExtractError(res.error === 'no_usable_pixels' ? ui.errorNoPixels : ui.errorExtract);
        return;
      }

      setExtractError('');
      setSwatches(res.value.swatches);
      setPixelStats({
        sampledPixels: res.value.stats.sampledPixels,
        skippedPixels: res.value.stats.skippedPixels,
      });
      const drafts: Record<string, string> = {};
      for (const s of res.value.swatches) {
        drafts[s.id] = s.hex;
      }
      setHexDrafts(drafts);
      setHexErrors({});
    } catch {
      setSwatches([]);
      setExtractError(ui.errorExtract);
    }
  }, [asset, colorCount, ignoreExtremes, sortBy, ui.errorExtract, ui.errorNoPixels]);

  // Re-sort in place without wiping inline label/hex edits when only sort mode changes?
  // Note: the extraction effect already runs when sortBy changes, keeping deterministic fresh extraction.
  const displayedSwatches = useMemo(() => sortSwatches(swatches, sortBy), [swatches, sortBy]);

  const stats = useMemo(
    () => computePaletteStats(displayedSwatches, pixelStats.sampledPixels, pixelStats.skippedPixels),
    [displayedSwatches, pixelStats.sampledPixels, pixelStats.skippedPixels],
  );

  const contrastMatrix = useMemo(() => buildContrastMatrix(displayedSwatches), [displayedSwatches]);

  const exportText = useMemo(
    () =>
      exportPalette(displayedSwatches, exportFormat, {
        prefix: exportPrefix || 'color',
        paletteName: asset?.name || 'image-palette',
      }),
    [asset?.name, displayedSwatches, exportFormat, exportPrefix],
  );

  const exportFilename = useMemo(
    () => buildExportFilename(asset?.name || 'image', getExportExtension(exportFormat)),
    [asset?.name, exportFormat],
  );

  const exportMime = useMemo(() => getExportMimeType(exportFormat), [exportFormat]);

  const handleCopyHex = useCallback(async (id: string, hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedId(id);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      setCopiedId(null);
    }
  }, []);

  const handleLabelChange = (id: string, nextLabel: string) => {
    setSwatches((prev) => prev.map((s) => (s.id === id ? { ...s, label: nextLabel } : s)));
  };

  const handleHexInputChange = (id: string, value: string) => {
    setHexDrafts((prev) => ({ ...prev, [id]: value }));
    const target = swatches.find((s) => s.id === id);
    if (!target) return;

    const updated = recomputeSwatchFromHex(target, value);
    if (!updated.ok) {
      setHexErrors((prev) => ({ ...prev, [id]: true }));
      return;
    }

    setHexErrors((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setSwatches((prev) => prev.map((s) => (s.id === id ? updated.value : s)));
  };

  const handleHexInputBlur = (id: string) => {
    const target = swatches.find((s) => s.id === id);
    if (!target) return;
    setHexDrafts((prev) => ({ ...prev, [id]: target.hex }));
    setHexErrors((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleDownloadCard = async () => {
    if (!displayedSwatches.length) return;
    try {
      const cardCanvas = renderSwatchCardCanvas(
        displayedSwatches,
        stats,
        ui.cardTitle,
        `${asset?.name || ui.sampleBauhausName} · ${displayedSwatches.length}`,
        ui.cardFooter,
        ui.statHueSpread,
      );
      const blob = await new Promise<Blob | null>((resolve) =>
        cardCanvas.toBlob(resolve, 'image/png'),
      );
      cardCanvas.width = 0;
      cardCanvas.height = 0;
      if (!blob) {
        setExtractError(ui.errorCardExport);
        return;
      }
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = buildExportFilename(asset?.name || 'image', 'png');
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
    } catch {
      setExtractError(ui.errorCardExport);
    }
  };

  const handleReset = () => {
    setColorCount(DEFAULT_SWATCHES);
    setSortBy('dominance');
    setIgnoreExtremes(false);
    setExportFormat('css');
    setExportPrefix('color');
    setContrastView('quick');
  };

  const handleClear = () => {
    setFileError('');
    setExtractError('');
    setAsset((prev) => {
      disposeAsset(prev);
      return null;
    });
  };

  const gradeLabel = (grade: WcagGrade): string => {
    if (grade === 'AAA') return ui.gradeAaa;
    if (grade === 'AA') return ui.gradeAa;
    if (grade === 'AA-large') return ui.gradeAaLarge;
    return ui.gradeFail;
  };

  const activeError = fileError || extractError;
  const displayName = asset
    ? asset.sampleId === 'bauhaus'
      ? ui.sampleBauhaus
      : asset.sampleId === 'coastal'
        ? ui.sampleCoastal
        : asset.name
    : ui.dropPrompt;

  return (
    <div className="split">
      <div className="stack" style={{ minWidth: 0 }}>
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
            <IconPhotoUp size={32} color="var(--blue)" aria-hidden />
            <p>{displayName}</p>
            <div className="actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
              <label>
                <span className="file-btn">
                  {asset && !asset.sampleId ? ui.replaceImage : ui.chooseImage}
                  <input
                    type="file"
                    accept={ACCEPTED_MIME_TYPES.join(',')}
                    onChange={(e) => {
                      if (e.target.files?.length) void handleFile(e.target.files[0]);
                      e.target.value = '';
                    }}
                  />
                </span>
              </label>
            </div>
            <span className="meta">{ui.formatsHint}</span>
          </div>

          <div className="stack" style={{ gap: 8 }}>
            <span className="meta">{ui.sampleHeading}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className={'btn' + (asset?.sampleId === 'bauhaus' ? ' primary' : '')}
                aria-pressed={asset?.sampleId === 'bauhaus'}
                onClick={() => loadSample('bauhaus')}
              >
                <IconSparkles size={16} aria-hidden />
                {ui.sampleBauhaus}
              </button>
              <button
                type="button"
                className={'btn' + (asset?.sampleId === 'coastal' ? ' primary' : '')}
                aria-pressed={asset?.sampleId === 'coastal'}
                onClick={() => loadSample('coastal')}
              >
                <IconSparkles size={16} aria-hidden />
                {ui.sampleCoastal}
              </button>
            </div>
          </div>

          {asset && (
            <div className="stack" style={{ alignItems: 'center', gap: 6 }}>
              <canvas
                ref={sourcePreviewRef}
                aria-label={ui.sourceCanvasAria}
                style={{
                  display: 'block',
                  width: '100%',
                  maxWidth: 420,
                  height: 'auto',
                  borderRadius: 10,
                  border: '1px solid var(--line, rgba(148,163,184,0.35))',
                }}
              />
              <span className="meta" dir="ltr">
                {`${asset.width} × ${asset.height} px`}
              </span>
            </div>
          )}
        </div>

        <div className="panel stack">
          <h2>{ui.settingsHeading}</h2>
          <Range
            label={ui.colorCount}
            min={MIN_SWATCHES}
            max={MAX_SWATCHES}
            step={1}
            value={colorCount}
            onChange={setColorCount}
          />

          <label>
            {ui.sortBy}
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as SortMode)}>
              <option value="dominance">{ui.sortDominance}</option>
              <option value="hue">{ui.sortHue}</option>
              <option value="lightness">{ui.sortLightness}</option>
              <option value="saturation">{ui.sortSaturation}</option>
            </select>
          </label>

          <label className="row" style={{ cursor: 'pointer', gap: 10, alignItems: 'flex-start' }}>
            <input
              type="checkbox"
              checked={ignoreExtremes}
              onChange={(e) => setIgnoreExtremes(e.target.checked)}
              style={{ marginTop: 3 }}
            />
            <span className="stack" style={{ gap: 2, flex: 1 }}>
              <span>{ui.ignoreExtremes}</span>
              <span className="meta">{ui.ignoreExtremesHint}</span>
            </span>
          </label>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn primary"
              disabled={!displayedSwatches.length}
              onClick={() => void handleDownloadCard()}
            >
              <IconDownload size={17} aria-hidden />
              {ui.downloadCard}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={17} aria-hidden />
              {ui.resetControls}
            </button>
            {asset && (
              <button type="button" className="btn" onClick={handleClear}>
                {ui.clearImage}
              </button>
            )}
          </div>

          {displayedSwatches.length > 0 && (
            <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
              <span className="meta">
                {ui.pixelsSummary}: <strong dir="ltr">{intFmt.format(stats.sampledPixels)}</strong>
              </span>
              <span className="meta">
                {ui.skippedSummary}: <strong dir="ltr">{intFmt.format(stats.skippedPixels)}</strong>
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="stack" style={{ minWidth: 0 }} aria-live="polite">
        <div className="panel stack" style={{ minWidth: 0 }}>
          <h2>{ui.paletteHeading}</h2>
          {activeError && <p role="alert">{activeError}</p>}

          {displayedSwatches.length > 0 ? (
            <>
              <div className="pair">
                <div className="stat">
                  <span>{ui.statSwatches}</span>
                  <strong>{intFmt.format(stats.swatchCount)}</strong>
                </div>
                <div className="stat">
                  <span>{ui.statDominant}</span>
                  <strong dir="ltr" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: 14,
                        height: 14,
                        borderRadius: 4,
                        background: stats.dominantHex,
                        border: '1px solid rgba(15,23,42,0.2)',
                        display: 'inline-block',
                        flexShrink: 0,
                      }}
                    />
                    {stats.dominantHex}
                  </strong>
                </div>
                <div className="stat">
                  <span>{ui.statBestContrast}</span>
                  <strong dir="ltr">{`${ratioFmt.format(stats.bestLightDarkContrast)}:1`}</strong>
                  <span className="meta">
                    {stats.bestLightDarkAgainst === '#FFFFFF' ? ui.onWhite : ui.onBlack}
                  </span>
                </div>
                <div className="stat">
                  <span>{ui.statHueSpread}</span>
                  <strong dir="ltr">{`${stats.hueSpreadDeg}${ui.degreeUnit}`}</strong>
                </div>
              </div>

              <div className="stack" style={{ gap: 6 }}>
                <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <span className="meta">{ui.proportionLabel}</span>
                  {copiedId && (
                    <span className="meta" role="status" style={{ fontWeight: 600 }}>
                      <IconCheck size={14} aria-hidden style={{ verticalAlign: 'middle', marginInlineEnd: 4 }} />
                      {ui.copiedNotice}
                    </span>
                  )}
                </div>
                <div
                  style={{
                    display: 'flex',
                    width: '100%',
                    height: 36,
                    borderRadius: 10,
                    overflow: 'hidden',
                    border: '1px solid var(--line, rgba(148,163,184,0.35))',
                  }}
                >
                  {displayedSwatches.map((swatch) => (
                    <button
                      key={`bar-${swatch.id}`}
                      type="button"
                      aria-label={`${ui.copyHexAria} ${swatch.hex} (${pctFmt.format(swatch.share)})`}
                      onClick={() => void handleCopyHex(`bar-${swatch.id}`, swatch.hex)}
                      style={{
                        flexGrow: Math.max(0.01, swatch.share),
                        flexBasis: 0,
                        minWidth: 6,
                        border: 0,
                        padding: 0,
                        cursor: 'pointer',
                        background: swatch.hex,
                      }}
                    />
                  ))}
                </div>
                <span className="meta">{ui.proportionHint}</span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 168px), 1fr))',
                  gap: 12,
                }}
              >
                {displayedSwatches.map((swatch) => {
                  const isCopied = copiedId === swatch.id;
                  const draftHex = hexDrafts[swatch.id] ?? swatch.hex;
                  const hasHexErr = Boolean(hexErrors[swatch.id]);
                  const bestRatio = swatch.bestContrast;
                  const bestGrade = bestRatio >= 7 ? 'AAA' : bestRatio >= 4.5 ? 'AA' : bestRatio >= 3 ? 'AA-large' : 'fail';

                  return (
                    <article
                      key={swatch.id}
                      style={{
                        borderRadius: 10,
                        overflow: 'hidden',
                        border: '1px solid var(--line, rgba(148,163,184,0.35))',
                        display: 'flex',
                        flexDirection: 'column',
                        minWidth: 0,
                      }}
                    >
                      <button
                        type="button"
                        aria-label={`${ui.copyHexAria} ${swatch.hex}`}
                        onClick={() => void handleCopyHex(swatch.id, swatch.hex)}
                        style={{
                          width: '100%',
                          height: 92,
                          border: 0,
                          cursor: 'pointer',
                          background: swatch.hex,
                          color: swatch.bestTextHex,
                          padding: 10,
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          alignItems: 'stretch',
                          textAlign: 'start',
                        }}
                      >
                        <span className="row" style={{ justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                          <strong dir="ltr" style={{ fontSize: 13 }}>
                            {pctFmt.format(swatch.share)}
                          </strong>
                          <span
                            dir="ltr"
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              padding: '2px 6px',
                              borderRadius: 999,
                              background:
                                swatch.bestTextHex === '#FFFFFF'
                                  ? 'rgba(255,255,255,0.2)'
                                  : 'rgba(15,23,42,0.14)',
                            }}
                          >
                            {gradeLabel(bestGrade)}
                          </span>
                        </span>
                        <span className="row" style={{ justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                          <span style={{ fontSize: 12, fontWeight: 600 }}>
                            {isCopied ? ui.copiedNotice : ui.swatchCopyHex}
                          </span>
                          {isCopied ? <IconCheck size={15} aria-hidden /> : <IconCopy size={15} aria-hidden />}
                        </span>
                      </button>

                      <div className="stack" style={{ padding: 10, gap: 6, minWidth: 0 }}>
                        <input
                          type="text"
                          value={swatch.label}
                          placeholder={ui.swatchLabelPlaceholder}
                          aria-label={ui.swatchLabelAria}
                          onChange={(e) => handleLabelChange(swatch.id, e.target.value)}
                          style={{
                            width: '100%',
                            fontSize: 13,
                            fontWeight: 600,
                            padding: '4px 8px',
                          }}
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={draftHex}
                          aria-label={ui.swatchHexAria}
                          aria-invalid={hasHexErr}
                          onChange={(e) => handleHexInputChange(swatch.id, e.target.value)}
                          onBlur={() => handleHexInputBlur(swatch.id)}
                          style={{
                            width: '100%',
                            fontSize: 13,
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                            padding: '4px 8px',
                          }}
                        />
                        {hasHexErr && (
                          <span role="alert" className="meta" style={{ color: '#b91c1c', fontSize: 11 }}>
                            {ui.swatchInvalidHex}
                          </span>
                        )}
                        <div className="stack" style={{ gap: 2, fontSize: 11 }}>
                          <code dir="ltr" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {formatRgb(swatch.rgb)}
                          </code>
                          <code dir="ltr" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {formatHsl(swatch.hsl)}
                          </code>
                          <code dir="ltr" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {formatOklch(swatch.oklch)}
                          </code>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="meta">{ui.emptyPrompt}</p>
          )}
        </div>

        {displayedSwatches.length > 0 && (
          <div className="panel stack" style={{ minWidth: 0 }}>
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <h2>{ui.contrastHeading}</h2>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={'btn' + (contrastView === 'quick' ? ' primary' : '')}
                  aria-pressed={contrastView === 'quick'}
                  onClick={() => setContrastView('quick')}
                >
                  {ui.contrastViewQuick}
                </button>
                <button
                  type="button"
                  className={'btn' + (contrastView === 'matrix' ? ' primary' : '')}
                  aria-pressed={contrastView === 'matrix'}
                  onClick={() => setContrastView('matrix')}
                >
                  {ui.contrastViewMatrix}
                </button>
              </div>
            </div>
            <p className="meta">{ui.contrastHint}</p>

            <div className="table-scroll">
              {contrastView === 'quick' ? (
                <table>
                  <thead>
                    <tr>
                      <th>{ui.contrastColColor}</th>
                      <th>{ui.contrastColWhite}</th>
                      <th>{ui.contrastColBlack}</th>
                      <th>{ui.contrastColRecommended}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contrastMatrix.rows.map((row) => {
                      const whiteStyle = getGradeBadgeStyle(row.vsWhite.grade);
                      const blackStyle = getGradeBadgeStyle(row.vsBlack.grade);
                      const recHex = row.vsWhite.ratio >= row.vsBlack.ratio ? '#FFFFFF' : '#000000';
                      const recRatio = Math.max(row.vsWhite.ratio, row.vsBlack.ratio);
                      return (
                        <tr key={`cw-${row.id}`}>
                          <td>
                            <span className="row" style={{ gap: 8, alignItems: 'center', whiteSpace: 'nowrap' }}>
                              <span
                                aria-hidden="true"
                                style={{
                                  width: 16,
                                  height: 16,
                                  borderRadius: 4,
                                  background: row.hex,
                                  border: '1px solid rgba(15,23,42,0.2)',
                                  display: 'inline-block',
                                  flexShrink: 0,
                                }}
                              />
                              <code dir="ltr">{row.hex}</code>
                              <span className="meta">{row.label}</span>
                            </span>
                          </td>
                          <td>
                            <span className="row" style={{ gap: 6, alignItems: 'center', whiteSpace: 'nowrap' }}>
                              <strong dir="ltr">{`${ratioFmt.format(row.vsWhite.ratio)}:1`}</strong>
                              <span
                                style={{
                                  ...whiteStyle,
                                  fontSize: 11,
                                  fontWeight: 700,
                                  padding: '2px 6px',
                                  borderRadius: 999,
                                }}
                              >
                                {gradeLabel(row.vsWhite.grade)}
                              </span>
                            </span>
                          </td>
                          <td>
                            <span className="row" style={{ gap: 6, alignItems: 'center', whiteSpace: 'nowrap' }}>
                              <strong dir="ltr">{`${ratioFmt.format(row.vsBlack.ratio)}:1`}</strong>
                              <span
                                style={{
                                  ...blackStyle,
                                  fontSize: 11,
                                  fontWeight: 700,
                                  padding: '2px 6px',
                                  borderRadius: 999,
                                }}
                              >
                                {gradeLabel(row.vsBlack.grade)}
                              </span>
                            </span>
                          </td>
                          <td>
                            <span
                              dir="ltr"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                padding: '3px 9px',
                                borderRadius: 6,
                                background: row.hex,
                                color: recHex,
                                fontWeight: 700,
                                fontSize: 12,
                                border: '1px solid rgba(15,23,42,0.16)',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {recHex} · {`${ratioFmt.format(recRatio)}:1`}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>{ui.contrastColColor}</th>
                      {contrastMatrix.headers.map((header) => (
                        <th key={`mh-${header.id}`}>
                          <span className="row" style={{ gap: 4, alignItems: 'center', whiteSpace: 'nowrap' }}>
                            <span
                              aria-hidden="true"
                              style={{
                                width: 12,
                                height: 12,
                                borderRadius: 3,
                                background: header.hex,
                                border: '1px solid rgba(15,23,42,0.2)',
                                display: 'inline-block',
                              }}
                            />
                            <code dir="ltr" style={{ fontSize: 11 }}>{header.hex}</code>
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {contrastMatrix.rows.map((row) => (
                      <tr key={`mr-${row.id}`}>
                        <td>
                          <span className="row" style={{ gap: 6, alignItems: 'center', whiteSpace: 'nowrap' }}>
                            <span
                              aria-hidden="true"
                              style={{
                                width: 14,
                                height: 14,
                                borderRadius: 3,
                                background: row.hex,
                                border: '1px solid rgba(15,23,42,0.2)',
                                display: 'inline-block',
                              }}
                            />
                            <code dir="ltr" style={{ fontSize: 12 }}>{row.hex}</code>
                          </span>
                        </td>
                        {row.cells.map((cell) => {
                          const isSame = cell.id === row.id;
                          const badge = getGradeBadgeStyle(cell.grade);
                          return (
                            <td key={`mc-${row.id}-${cell.id}`} style={{ whiteSpace: 'nowrap' }}>
                              {isSame ? (
                                <span className="meta">—</span>
                              ) : (
                                <span className="stack" style={{ gap: 2 }}>
                                  <strong dir="ltr" style={{ fontSize: 12 }}>
                                    {`${ratioFmt.format(cell.ratio)}:1`}
                                  </strong>
                                  <span
                                    style={{
                                      ...badge,
                                      fontSize: 10,
                                      fontWeight: 700,
                                      padding: '1px 5px',
                                      borderRadius: 999,
                                      width: 'fit-content',
                                    }}
                                  >
                                    {gradeLabel(cell.grade)}
                                  </span>
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {displayedSwatches.length > 0 && (
          <div className="panel stack" style={{ minWidth: 0 }}>
            <h2>{ui.exportHeading}</h2>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {(
                [
                  ['css', ui.tabCss],
                  ['tailwind', ui.tabTailwind],
                  ['json', ui.tabJson],
                  ['scss', ui.tabScss],
                  ['csv', ui.tabCsv],
                ] as const
              ).map(([fmt, label]) => (
                <button
                  key={fmt}
                  type="button"
                  className={'btn' + (exportFormat === fmt ? ' primary' : '')}
                  aria-pressed={exportFormat === fmt}
                  onClick={() => setExportFormat(fmt)}
                >
                  {label}
                </button>
              ))}
            </div>

            {(exportFormat === 'css' || exportFormat === 'tailwind' || exportFormat === 'scss') && (
              <label style={{ maxWidth: 260 }}>
                {ui.prefixLabel}
                <input
                  type="text"
                  dir="ltr"
                  value={exportPrefix}
                  placeholder={ui.prefixPlaceholder}
                  onChange={(e) => setExportPrefix(e.target.value)}
                />
              </label>
            )}

            <pre
              className="output"
              dir="ltr"
              aria-label={ui.exportPreviewAria}
              style={{
                maxHeight: 280,
                overflow: 'auto',
                whiteSpace: 'pre',
              }}
            >
              {exportText}
            </pre>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <Copy text={exportText} common={common} />
              <Download
                common={common}
                text={exportText}
                name={exportFilename}
                type={exportMime}
              />
              <button
                type="button"
                className="btn"
                onClick={() => void handleDownloadCard()}
              >
                <IconDownload size={17} aria-hidden />
                {ui.downloadCard}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
