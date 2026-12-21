import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconDownload,
  IconEye,
  IconPalette,
  IconPhotoUp,
  IconRefresh,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  ACCEPTED_MIME_TYPES,
  buildHalftonePlates,
  buildHalftoneSvg,
  CMYK_SCREEN_ANGLES,
  computeHalftoneStats,
  DEFAULT_SETTINGS,
  DOT_SHAPES,
  MAX_ANGLE_DEG,
  MAX_BRIGHTNESS,
  MAX_CELL_SIZE,
  MAX_CONTRAST,
  MAX_GAMMA,
  MAX_MISREGISTER_PX,
  MAX_PROCESS_DIMENSION,
  MAX_RADIUS_RATIO_CAP,
  MIN_ANGLE_DEG,
  MIN_BRIGHTNESS,
  MIN_CELL_SIZE,
  MIN_CONTRAST,
  MIN_GAMMA,
  MIN_MISREGISTER_PX,
  MIN_RADIUS_RATIO,
  PALETTE_PRESETS,
  PRINT_MODES,
  renderBayerDitherPixels,
  validateImageDimensions,
  validateImageFileMeta,
  type DotShape,
  type HalftoneDot,
  type HalftonePlate,
  type HalftoneSettings,
  type PalettePreset,
  type PalettePresetId,
  type PlateKey,
  type PrintMode,
} from './halftone';

type LoadedSource = {
  width: number;
  height: number;
  pixels: Uint8ClampedArray;
  originalCanvas: HTMLCanvasElement;
  name: string;
  isDemo: boolean;
};

const DEMO_WIDTH = 720;
const DEMO_HEIGHT = 540;

/**
 * Generates a high-contrast mid-century geometric mountain & sunlit sphere poster
 * with smooth tonal gradients so halftone rosettes, duotones, and engraving lines
 * shine immediately on load.
 */
function createDemoPosterCanvas(): HTMLCanvasElement {
  const w = DEMO_WIDTH;
  const h = DEMO_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Deep cobalt-to-warm-apricot atmospheric sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  sky.addColorStop(0, '#0f2957');
  sky.addColorStop(0.32, '#1f4e8c');
  sky.addColorStop(0.62, '#5c8ab8');
  sky.addColorStop(0.84, '#e6b89c');
  sky.addColorStop(1, '#fff3db');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle diagonal sunbeam wash
  const beam = ctx.createRadialGradient(w * 0.56, h * 0.34, 24, w * 0.56, h * 0.34, w * 0.58);
  beam.addColorStop(0, 'rgba(255, 244, 200, 0.72)');
  beam.addColorStop(0.45, 'rgba(251, 146, 60, 0.25)');
  beam.addColorStop(1, 'rgba(15, 41, 87, 0)');
  ctx.fillStyle = beam;
  ctx.fillRect(0, 0, w, h);

  // Large vermilion-to-gold geometric sun disc
  const sunX = w * 0.56;
  const sunY = h * 0.34;
  const sunR = h * 0.22;
  const sunGrad = ctx.createLinearGradient(sunX - sunR, sunY - sunR, sunX + sunR, sunY + sunR);
  sunGrad.addColorStop(0, '#fef08a');
  sunGrad.addColorStop(0.48, '#fb923c');
  sunGrad.addColorStop(1, '#dc2626');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Horizontal printmaker cloud bands across the sky
  const cloudBands = [
    { x: w * 0.08, y: h * 0.19, bw: 180, bh: 14, color: 'rgba(255, 247, 237, 0.55)' },
    { x: w * 0.71, y: h * 0.26, bw: 155, bh: 12, color: 'rgba(255, 247, 237, 0.45)' },
    { x: w * 0.18, y: h * 0.41, bw: 130, bh: 10, color: 'rgba(254, 215, 170, 0.48)' },
  ];
  for (const band of cloudBands) {
    ctx.fillStyle = band.color;
    ctx.fillRect(band.x, band.y, band.bw, band.bh);
  }

  // Far shaded mountain ridge
  const farGrad = ctx.createLinearGradient(0, h * 0.36, 0, h * 0.76);
  farGrad.addColorStop(0, '#2e4a7d');
  farGrad.addColorStop(1, '#122240');
  ctx.fillStyle = farGrad;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.68);
  ctx.lineTo(w * 0.16, h * 0.44);
  ctx.lineTo(w * 0.33, h * 0.61);
  ctx.lineTo(w * 0.48, h * 0.48);
  ctx.lineTo(w * 0.69, h * 0.64);
  ctx.lineTo(w * 0.87, h * 0.41);
  ctx.lineTo(w, h * 0.56);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Sunlit left-facing facet on the tall right peak
  const litFacet = ctx.createLinearGradient(w * 0.73, h * 0.41, w * 0.87, h * 0.68);
  litFacet.addColorStop(0, '#fde68a');
  litFacet.addColorStop(0.55, '#f97316');
  litFacet.addColorStop(1, '#9a3412');
  ctx.fillStyle = litFacet;
  ctx.beginPath();
  ctx.moveTo(w * 0.87, h * 0.41);
  ctx.lineTo(w * 0.69, h * 0.64);
  ctx.lineTo(w * 0.82, h * 0.69);
  ctx.closePath();
  ctx.fill();

  // Bold foreground geometric mountain silhouette with sunlit ridge
  const midGrad = ctx.createLinearGradient(0, h * 0.52, w * 0.5, h);
  midGrad.addColorStop(0, '#0f766e');
  midGrad.addColorStop(0.5, '#0b3b49');
  midGrad.addColorStop(1, '#091926');
  ctx.fillStyle = midGrad;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.58);
  ctx.lineTo(w * 0.25, h * 0.49);
  ctx.lineTo(w * 0.52, h * 0.76);
  ctx.lineTo(w * 0.74, h * 0.59);
  ctx.lineTo(w, h * 0.73);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Sunlit turquoise-gold right slope of foreground peak
  const slopeGrad = ctx.createLinearGradient(w * 0.25, h * 0.49, w * 0.52, h * 0.78);
  slopeGrad.addColorStop(0, '#fef3c7');
  slopeGrad.addColorStop(0.35, '#2dd4bf');
  slopeGrad.addColorStop(1, '#0f766e');
  ctx.fillStyle = slopeGrad;
  ctx.beginPath();
  ctx.moveTo(w * 0.25, h * 0.49);
  ctx.lineTo(w * 0.52, h * 0.76);
  ctx.lineTo(w * 0.31, h * 0.79);
  ctx.closePath();
  ctx.fill();

  // Shaded geometric foreground sphere (incredible test subject for rosette & stipple!)
  const spX = w * 0.31;
  const spY = h * 0.73;
  const spR = h * 0.145;
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(spX + 18, spY + spR * 0.92, spR * 1.15, spR * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  const sphereGrad = ctx.createRadialGradient(
    spX - spR * 0.34,
    spY - spR * 0.34,
    spR * 0.08,
    spX,
    spY,
    spR,
  );
  sphereGrad.addColorStop(0, '#fffbeb');
  sphereGrad.addColorStop(0.32, '#f9a8d4');
  sphereGrad.addColorStop(0.68, '#be185d');
  sphereGrad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = sphereGrad;
  ctx.beginPath();
  ctx.arc(spX, spY, spR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Crisp terraced horizon foreground band
  const waterGrad = ctx.createLinearGradient(0, h * 0.84, w, h);
  waterGrad.addColorStop(0, '#f5efe2');
  waterGrad.addColorStop(0.45, '#e8dac2');
  waterGrad.addColorStop(1, '#c8b498');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, h * 0.86, w, h * 0.14);

  // Bold dark accent bars evoking vintage woodblock poster registration
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, h * 0.86, w, 4);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(w * 0.52, h * 0.91, w * 0.36, 7);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(w * 0.52, h * 0.945, w * 0.22, 5);

  // Crisp white printmaker frame inset
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  return canvas;
}

function sourceToLoadedData(
  image: CanvasImageSource,
  rawWidth: number,
  rawHeight: number,
  name: string,
  isDemo: boolean,
): LoadedSource | null {
  const scale = Math.min(1, MAX_PROCESS_DIMENSION / Math.max(rawWidth, rawHeight));
  const width = Math.max(1, Math.round(rawWidth * scale));
  const height = Math.max(1, Math.round(rawHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, width, height);
  const imgData = ctx.getImageData(0, 0, width, height);

  return {
    width,
    height,
    pixels: imgData.data,
    originalCanvas: canvas,
    name,
    isDemo,
  };
}

function drawDotOnCanvas(
  ctx: CanvasRenderingContext2D,
  dot: HalftoneDot,
  shape: DotShape,
  cellSize: number,
): void {
  const r = dot.radius;
  switch (shape) {
    case 'circle': {
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, r, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    case 'square': {
      const size = r * 1.72;
      const half = size / 2;
      ctx.save();
      ctx.translate(dot.x, dot.y);
      ctx.rotate((dot.angleDeg * Math.PI) / 180);
      ctx.fillRect(-half, -half, size, size);
      ctx.restore();
      return;
    }
    case 'diamond': {
      const d = r * 1.28;
      ctx.save();
      ctx.translate(dot.x, dot.y);
      ctx.rotate((dot.angleDeg * Math.PI) / 180);
      ctx.beginPath();
      ctx.moveTo(0, -d);
      ctx.lineTo(d, 0);
      ctx.lineTo(0, d);
      ctx.lineTo(-d, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }
    case 'line': {
      const halfLen = cellSize * 0.56;
      const thickness = Math.max(0.6, r * 1.45);
      ctx.save();
      ctx.translate(dot.x, dot.y);
      ctx.rotate((dot.angleDeg * Math.PI) / 180);
      ctx.lineWidth = thickness;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(-halfLen, 0);
      ctx.lineTo(halfLen, 0);
      ctx.stroke();
      ctx.restore();
      return;
    }
    case 'cross': {
      const arm = r * 1.22;
      const thickness = Math.max(0.6, r * 0.58);
      ctx.save();
      ctx.translate(dot.x, dot.y);
      ctx.rotate((dot.angleDeg * Math.PI) / 180);
      ctx.lineWidth = thickness;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-arm, 0);
      ctx.lineTo(arm, 0);
      ctx.moveTo(0, -arm);
      ctx.lineTo(0, arm);
      ctx.stroke();
      ctx.restore();
      return;
    }
  }
}

function renderHalftoneCanvas(
  canvas: HTMLCanvasElement,
  source: LoadedSource,
  plates: readonly HalftonePlate[],
  settings: HalftoneSettings,
): void {
  if (canvas.width !== source.width || canvas.height !== source.height) {
    canvas.width = source.width;
    canvas.height = source.height;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  if (settings.mode === 'bayer') {
    const dithered = renderBayerDitherPixels(
      source.pixels,
      source.width,
      source.height,
      settings,
    );
    const imgData = new ImageData(
      new Uint8ClampedArray(dithered),
      source.width,
      source.height,
    );
    ctx.putImageData(imgData, 0, 0);
    ctx.restore();
    return;
  }

  ctx.fillStyle = settings.paperHex;
  ctx.fillRect(0, 0, source.width, source.height);

  const useMultiply = plates.length > 1;
  const isStroked = settings.shape === 'line' || settings.shape === 'cross';

  for (const plate of plates) {
    ctx.save();
    ctx.globalCompositeOperation = useMultiply ? 'multiply' : 'source-over';
    ctx.globalAlpha = plate.opacity;
    if (isStroked) {
      ctx.strokeStyle = plate.colorHex;
    } else {
      ctx.fillStyle = plate.colorHex;
    }
    for (const dot of plate.dots) {
      drawDotOnCanvas(ctx, dot, settings.shape, settings.cellSize);
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawCompareProof(
  target: HTMLCanvasElement,
  originalCanvas: HTMLCanvasElement,
  halftoneCanvas: HTMLCanvasElement,
  compareEnabled: boolean,
  splitPct: number,
  originalLabel: string,
  halftoneLabel: string,
): void {
  const w = halftoneCanvas.width;
  const h = halftoneCanvas.height;
  if (w <= 0 || h <= 0) return;

  if (target.width !== w || target.height !== h) {
    target.width = w;
    target.height = h;
  }
  const ctx = target.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(halftoneCanvas, 0, 0);

  if (!compareEnabled) return;

  const splitX = Math.max(0, Math.min(w, Math.round((w * splitPct) / 100)));
  if (splitX > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, splitX, h);
    ctx.clip();
    ctx.drawImage(originalCanvas, 0, 0, w, h);
    ctx.restore();
  }

  // Crisp high-contrast split divider line
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fillRect(splitX - 2, 0, 4, h);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(splitX - 1, 0, 2, h);

  // Corner pill labels
  const fontSize = Math.max(12, Math.round(Math.min(w, h) * 0.028));
  ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textBaseline = 'middle';

  const drawBadge = (text: string, x: number, align: 'left' | 'right') => {
    const padX = 10;
    const bh = fontSize + 10;
    const bw = ctx.measureText(text).width + padX * 2;
    const bx = align === 'left' ? x : x - bw;
    const by = 14;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 999);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    ctx.fillText(text, bx + padX, by + bh / 2 + 0.5);
  };

  if (splitX > 84) drawBadge(originalLabel, 14, 'left');
  if (w - splitX > 84) drawBadge(halftoneLabel, w - 14, 'right');
  ctx.restore();
}

function getPlateLabel(key: PlateKey, ui: Record<string, string>): string {
  switch (key) {
    case 'mono':
      return ui.plateMono;
    case 'duo-a':
      return ui.plateDuoA;
    case 'duo-b':
      return ui.plateDuoB;
    case 'c':
      return ui.plateCyan;
    case 'm':
      return ui.plateMagenta;
    case 'y':
      return ui.plateYellow;
    case 'k':
      return ui.plateKey;
  }
}

function getPresetLabel(id: PalettePresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'newsprint':
      return ui.presetNewsprint;
    case 'riso-pink-blue':
      return ui.presetRiso;
    case 'blueprint':
      return ui.presetBlueprint;
    case 'pop-yellow-black':
      return ui.presetPopArt;
    case 'sage-cream':
      return ui.presetSage;
    case 'classic-bw':
      return ui.presetClassicBw;
  }
}

function getModeLabel(mode: PrintMode, ui: Record<string, string>): string {
  switch (mode) {
    case 'mono':
      return ui.modeMono;
    case 'duotone':
      return ui.modeDuotone;
    case 'cmyk':
      return ui.modeCmyk;
    case 'bayer':
      return ui.modeBayer;
  }
}

function getShapeLabel(shape: DotShape, ui: Record<string, string>): string {
  switch (shape) {
    case 'circle':
      return ui.shapeCircle;
    case 'diamond':
      return ui.shapeDiamond;
    case 'square':
      return ui.shapeSquare;
    case 'line':
      return ui.shapeLine;
    case 'cross':
      return ui.shapeCross;
  }
}

function formatSpecsText(
  lang: AppProps['lang'],
  ui: Record<string, string>,
  source: LoadedSource,
  settings: HalftoneSettings,
  plates: readonly HalftonePlate[],
  totalDots: number,
  coverageFraction: number,
): string {
  const lines = [
    ui.specsHeader,
    `${ui.statDimensions}: ${source.width} × ${source.height} ${ui.unitPx}`,
    `${ui.modeLabel}: ${getModeLabel(settings.mode, ui)}`,
  ];
  if (settings.mode !== 'bayer') {
    lines.push(`${ui.shapeLabel}: ${getShapeLabel(settings.shape, ui)}`);
    lines.push(`${ui.statDots}: ${formatNumber(lang, totalDots)}`);
    lines.push(`${ui.statPlates}: ${plates.length}`);
    lines.push(`${ui.statCoverage}: ${formatPercent(lang, coverageFraction)}`);
  }
  lines.push(`${ui.cellSizeLabel}: ${settings.cellSize} ${ui.unitPx}`);
  if (settings.mode === 'cmyk') {
    lines.push(
      `${ui.angleLabel}: C ${CMYK_SCREEN_ANGLES.c}${ui.unitDeg}, M ${CMYK_SCREEN_ANGLES.m}${ui.unitDeg}, Y ${CMYK_SCREEN_ANGLES.y}${ui.unitDeg}, K ${CMYK_SCREEN_ANGLES.k}${ui.unitDeg}`,
    );
  } else if (settings.mode !== 'bayer') {
    lines.push(`${ui.angleLabel}: ${settings.angleDeg}${ui.unitDeg}`);
  }
  lines.push(`${ui.paperColorLabel}: ${settings.paperHex}`);
  if (settings.mode === 'mono' || settings.mode === 'duotone' || settings.mode === 'bayer') {
    lines.push(`${ui.inkColorLabel}: ${settings.inkHex}`);
  }
  if (settings.mode === 'duotone') {
    lines.push(`${ui.secondaryInkLabel}: ${settings.secondaryInkHex}`);
  }
  return lines.join('\n');
}

export default function App({ lang, ui, common }: AppProps) {
  const [source, setSource] = useState<LoadedSource | null>(null);
  const [settings, setSettings] = useState<HalftoneSettings>(DEFAULT_SETTINGS);
  const [compareEnabled, setCompareEnabled] = useState<boolean>(false);
  const [splitPct, setSplitPct] = useState<number>(50);
  const [over, setOver] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [rendering, setRendering] = useState<boolean>(false);
  const [svgOutput, setSvgOutput] = useState<{
    svg: string;
    elementCount: number;
    truncated: boolean;
  } | null>(null);

  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const halftoneBufferRef = useRef<HTMLCanvasElement | null>(null);

  const updateSetting = useCallback(
    <K extends keyof HalftoneSettings>(key: K, value: HalftoneSettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const loadDemo = useCallback(() => {
    setError('');
    const demoCanvas = createDemoPosterCanvas();
    const loaded = sourceToLoadedData(
      demoCanvas,
      demoCanvas.width,
      demoCanvas.height,
      'halftone-demo-poster.png',
      true,
    );
    if (loaded) setSource(loaded);
  }, []);

  useEffect(() => {
    loadDemo();
  }, [loadDemo]);

  const handleFile = useCallback(
    async (file: File) => {
      setError('');
      const meta = validateImageFileMeta(file.type, file.size);
      if (!meta.ok) {
        setError(meta.error === 'invalid_type' ? ui.errorType : ui.errorSize);
        return;
      }

      let bitmap: ImageBitmap | null = null;
      try {
        bitmap = await createImageBitmap(file);
        const dims = validateImageDimensions(bitmap.width, bitmap.height);
        if (!dims.ok) {
          bitmap.close();
          setError(dims.error === 'too_many_pixels' ? ui.errorPixels : ui.errorDimensions);
          return;
        }
        const loaded = sourceToLoadedData(
          bitmap,
          dims.value.width,
          dims.value.height,
          file.name,
          false,
        );
        bitmap.close();
        bitmap = null;
        if (!loaded) {
          setError(ui.errorDecode);
          return;
        }
        setSource(loaded);
      } catch {
        bitmap?.close();
        setError(ui.errorDecode);
      }
    },
    [ui.errorDecode, ui.errorDimensions, ui.errorPixels, ui.errorSize, ui.errorType],
  );

  const applyPreset = useCallback((preset: PalettePreset) => {
    setSettings((prev) => ({
      ...prev,
      paperHex: preset.paperHex,
      inkHex: preset.inkHex,
      secondaryInkHex: preset.secondaryInkHex,
      mode: prev.mode === 'cmyk' ? preset.recommendedMode : prev.mode,
    }));
  }, []);

  const plates = useMemo(() => {
    if (!source || settings.mode === 'bayer') return [];
    return buildHalftonePlates(source.pixels, source.width, source.height, settings);
  }, [source, settings]);

  const stats = useMemo(() => {
    if (!source) return { totalDots: 0, plateCount: 0, avgDensity: 0, inkCoverageFraction: 0 };
    return computeHalftoneStats(plates, source.width, source.height);
  }, [plates, source]);

  // Render crisp halftone proof into an offscreen buffer canvas
  useEffect(() => {
    if (!source) {
      setSvgOutput(null);
      return;
    }

    setRendering(true);
    const frameId = window.requestAnimationFrame(() => {
      let buffer = halftoneBufferRef.current;
      if (!buffer) {
        buffer = document.createElement('canvas');
        halftoneBufferRef.current = buffer;
      }

      renderHalftoneCanvas(buffer, source, plates, settings);

      if (displayCanvasRef.current) {
        drawCompareProof(
          displayCanvasRef.current,
          source.originalCanvas,
          buffer,
          compareEnabled,
          splitPct,
          ui.originalBadge,
          ui.halftoneBadge,
        );
      }

      if (settings.mode === 'bayer') {
        setSvgOutput(null);
      } else {
        setSvgOutput(buildHalftoneSvg(plates, source.width, source.height, settings));
      }
      setRendering(false);
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [source, plates, settings, compareEnabled, splitPct, ui.originalBadge, ui.halftoneBadge]);

  // Fast compare slider redraw without re-running halftone dot math
  useEffect(() => {
    if (!source || !displayCanvasRef.current || !halftoneBufferRef.current) return;
    drawCompareProof(
      displayCanvasRef.current,
      source.originalCanvas,
      halftoneBufferRef.current,
      compareEnabled,
      splitPct,
      ui.originalBadge,
      ui.halftoneBadge,
    );
  }, [source, compareEnabled, splitPct, ui.originalBadge, ui.halftoneBadge]);

  const handleDownloadPng = useCallback(() => {
    const buffer = halftoneBufferRef.current;
    if (!buffer || !source) return;
    buffer.toBlob((blob) => {
      if (!blob) {
        setError(ui.errorDecode);
        return;
      }
      const a = document.createElement('a');
      const objUrl = URL.createObjectURL(blob);
      a.href = objUrl;
      a.download = `halftone-${settings.mode}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(objUrl), 30000);
    }, 'image/png');
  }, [settings.mode, source, ui.errorDecode]);

  const handleDownloadSvg = useCallback(() => {
    if (!svgOutput) return;
    const a = document.createElement('a');
    const objUrl = URL.createObjectURL(
      new Blob([svgOutput.svg], { type: 'image/svg+xml;charset=utf-8' }),
    );
    a.href = objUrl;
    a.download = `halftone-${settings.mode}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(objUrl), 30000);
  }, [settings.mode, svgOutput]);

  const specsText = useMemo(() => {
    if (!source) return '';
    return formatSpecsText(
      lang,
      ui,
      source,
      settings,
      plates,
      stats.totalDots,
      stats.inkCoverageFraction,
    );
  }, [lang, plates, settings, source, stats.inkCoverageFraction, stats.totalDots, ui]);

  const showInkPickers =
    settings.mode === 'mono' || settings.mode === 'duotone' || settings.mode === 'bayer';
  const showSecondaryInk = settings.mode === 'duotone';
  const showScreenAngle = settings.mode === 'mono' || settings.mode === 'duotone';
  const showMisregister = settings.mode === 'duotone' || settings.mode === 'cmyk';
  const showDotControls = settings.mode !== 'bayer';
  const sourceLabel = source ? (source.isDemo ? ui.demoLoaded : source.name) : ui.dropPrompt;

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
            <IconPhotoUp size={18} aria-hidden />
            <h2>{ui.sourceHeading}</h2>
          </div>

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
            <IconPhotoUp size={30} color="var(--blue)" aria-hidden />
            <p>{sourceLabel}</p>
            <div className="actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
              <label>
                <span className="file-btn">
                  {source && !source.isDemo ? ui.replaceImage : ui.chooseImage}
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
              <button type="button" className="btn" onClick={loadDemo}>
                <IconSparkles size={17} aria-hidden />
                {ui.loadDemo}
              </button>
            </div>
            <span className="meta">{ui.formatsHint}</span>
          </div>

          {error && (
            <div className="row" role="alert" style={{ color: 'var(--red)', gap: '0.4rem' }}>
              <IconAlertTriangle size={18} aria-hidden />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="panel stack">
          <div className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
            <IconPalette size={18} aria-hidden />
            <h2>{ui.modeHeading}</h2>
          </div>

          <label>
            {ui.modeLabel}
            <select
              value={settings.mode}
              onChange={(e) => updateSetting('mode', e.target.value as PrintMode)}
            >
              {PRINT_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {getModeLabel(mode, ui)}
                </option>
              ))}
            </select>
          </label>

          {showDotControls ? (
            <label>
              {ui.shapeLabel}
              <select
                value={settings.shape}
                onChange={(e) => updateSetting('shape', e.target.value as DotShape)}
              >
                {DOT_SHAPES.map((shape) => (
                  <option key={shape} value={shape}>
                    {getShapeLabel(shape, ui)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="meta">{ui.bayerNote}</p>
          )}

          {settings.mode === 'cmyk' && <p className="meta">{ui.cmykAnglesNote}</p>}

          <div className="stack" style={{ gap: '0.45rem' }}>
            <span className="meta">{ui.presetsHeading}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {PALETTE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="btn"
                  onClick={() => applyPreset(preset)}
                  style={{ gap: '0.45rem' }}
                >
                  <span
                    aria-hidden
                    style={{
                      display: 'inline-block',
                      width: 14,
                      height: 14,
                      borderRadius: '999px',
                      border: '1px solid rgba(15, 23, 42, 0.28)',
                      background: `linear-gradient(135deg, ${preset.paperHex} 50%, ${preset.inkHex} 50%)`,
                    }}
                  />
                  {getPresetLabel(preset.id, ui)}
                </button>
              ))}
            </div>
          </div>

          <div className="pair">
            <label>
              {ui.paperColorLabel}
              <input
                type="color"
                value={settings.paperHex}
                onChange={(e) => updateSetting('paperHex', e.target.value)}
              />
            </label>

            {showInkPickers && (
              <label>
                {ui.inkColorLabel}
                <input
                  type="color"
                  value={settings.inkHex}
                  onChange={(e) => updateSetting('inkHex', e.target.value)}
                />
              </label>
            )}
          </div>

          {showSecondaryInk && (
            <label>
              {ui.secondaryInkLabel}
              <input
                type="color"
                value={settings.secondaryInkHex}
                onChange={(e) => updateSetting('secondaryInkHex', e.target.value)}
              />
            </label>
          )}
        </div>

        <div className="panel stack">
          <div className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
            <IconAdjustments size={18} aria-hidden />
            <h2>{ui.controlsHeading}</h2>
          </div>

          <Range
            label={ui.cellSizeLabel}
            value={settings.cellSize}
            min={MIN_CELL_SIZE}
            max={MAX_CELL_SIZE}
            step={1}
            unit={` ${ui.unitPx}`}
            onChange={(v) => updateSetting('cellSize', v)}
          />

          {showScreenAngle && (
            <Range
              label={ui.angleLabel}
              value={settings.angleDeg}
              min={MIN_ANGLE_DEG}
              max={MAX_ANGLE_DEG}
              step={1}
              unit={ui.unitDeg}
              onChange={(v) => updateSetting('angleDeg', v)}
            />
          )}

          {showMisregister && (
            <Range
              label={ui.misregisterLabel}
              value={settings.misregisterPx}
              min={MIN_MISREGISTER_PX}
              max={MAX_MISREGISTER_PX}
              step={0.5}
              unit={` ${ui.unitPx}`}
              onChange={(v) => updateSetting('misregisterPx', v)}
            />
          )}

          <Range
            label={ui.contrastLabel}
            value={settings.contrast}
            min={MIN_CONTRAST}
            max={MAX_CONTRAST}
            step={1}
            onChange={(v) => updateSetting('contrast', v)}
          />

          <Range
            label={ui.brightnessLabel}
            value={settings.brightness}
            min={MIN_BRIGHTNESS}
            max={MAX_BRIGHTNESS}
            step={1}
            onChange={(v) => updateSetting('brightness', v)}
          />

          <Range
            label={ui.gammaLabel}
            value={settings.gamma}
            min={MIN_GAMMA}
            max={MAX_GAMMA}
            step={0.05}
            onChange={(v) => updateSetting('gamma', v)}
          />

          {showDotControls && (
            <div className="pair">
              <Range
                label={ui.minRadiusLabel}
                value={Math.round(settings.minRadiusRatio * 100)}
                min={MIN_RADIUS_RATIO}
                max={45}
                step={1}
                unit={ui.unitPct}
                onChange={(v) => updateSetting('minRadiusRatio', v / 100)}
              />
              <Range
                label={ui.maxRadiusLabel}
                value={Math.round(settings.maxRadiusRatio * 100)}
                min={25}
                max={Math.round(MAX_RADIUS_RATIO_CAP * 100)}
                step={1}
                unit={ui.unitPct}
                onChange={(v) => updateSetting('maxRadiusRatio', v / 100)}
              />
            </div>
          )}

          <label className="row" style={{ justifyContent: 'flex-start', gap: '0.6rem' }}>
            <input
              type="checkbox"
              checked={settings.invert}
              onChange={(e) => updateSetting('invert', e.target.checked)}
            />
            <span>{ui.invertLabel}</span>
          </label>

          <div className="actions">
            <button type="button" className="btn" onClick={() => setSettings(DEFAULT_SETTINGS)}>
              <IconRefresh size={17} aria-hidden />
              {ui.resetControls}
            </button>
          </div>
        </div>
      </div>

      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.previewHeading}</h2>
            <button
              type="button"
              className={'btn' + (compareEnabled ? ' primary' : '')}
              onClick={() => setCompareEnabled((prev) => !prev)}
            >
              <IconEye size={17} aria-hidden />
              {ui.compareToggle}
            </button>
          </div>

          {compareEnabled && (
            <Range
              label={ui.compareSliderLabel}
              value={splitPct}
              min={0}
              max={100}
              step={1}
              unit={ui.unitPct}
              onChange={setSplitPct}
            />
          )}

          <div
            style={{
              position: 'relative',
              width: '100%',
              overflow: 'hidden',
              borderRadius: '0.75rem',
              border: '1px solid rgba(15, 23, 42, 0.14)',
              background: settings.paperHex,
            }}
          >
            <canvas
              ref={displayCanvasRef}
              aria-label={ui.canvasAria}
              style={{ display: 'block', width: '100%', height: 'auto' }}
            />
          </div>

          {rendering && (
            <p className="meta" aria-live="polite">
              {ui.renderingStatus}
            </p>
          )}

          <div className="pair">
            <div className="stat">
              <span className="meta">{ui.statDots}</span>
              <strong>
                {settings.mode === 'bayer'
                  ? ui.statModeDither
                  : formatNumber(lang, stats.totalDots)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statCoverage}</span>
              <strong>
                {settings.mode === 'bayer'
                  ? ui.statModeDither
                  : formatPercent(lang, stats.inkCoverageFraction)}
              </strong>
            </div>
          </div>

          <div className="pair">
            <div className="stat">
              <span className="meta">{ui.statPlates}</span>
              <strong>
                {settings.mode === 'bayer' ? '1' : formatNumber(lang, stats.plateCount)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statDimensions}</span>
              <strong dir="ltr">
                {source ? `${source.width} × ${source.height} ${ui.unitPx}` : '—'}
              </strong>
            </div>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.exportHeading}</h2>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn primary"
              disabled={!source}
              onClick={handleDownloadPng}
            >
              <IconDownload size={17} aria-hidden />
              {ui.downloadPng}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!svgOutput}
              onClick={handleDownloadSvg}
            >
              <IconDownload size={17} aria-hidden />
              {ui.downloadSvg}
            </button>
            {svgOutput && (
              <Copy text={svgOutput.svg} common={common}>
                {ui.copySvg}
              </Copy>
            )}
            <Copy text={specsText} common={common}>
              {ui.copySpecs}
            </Copy>
          </div>

          {settings.mode === 'bayer' && <p className="meta">{ui.svgDisabledBayer}</p>}

          {svgOutput?.truncated && (
            <p className="meta">
              {ui.svgTruncatedNote.replace('{count}', formatNumber(lang, svgOutput.elementCount))}
            </p>
          )}
        </div>

        {plates.length > 0 && (
          <div className="panel stack">
            <h2>{ui.plateBreakdownHeading}</h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colPlate}</th>
                    <th>{ui.colColor}</th>
                    <th>{ui.colAngle}</th>
                    <th>{ui.colDots}</th>
                  </tr>
                </thead>
                <tbody>
                  {plates.map((plate) => (
                    <tr key={plate.key}>
                      <td>{getPlateLabel(plate.key, ui)}</td>
                      <td dir="ltr">
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                          }}
                        >
                          <span
                            aria-hidden
                            style={{
                              width: 12,
                              height: 12,
                              borderRadius: '999px',
                              backgroundColor: plate.colorHex,
                              border: '1px solid rgba(15, 23, 42, 0.25)',
                              flexShrink: 0,
                            }}
                          />
                          <code className="output" dir="ltr">
                            {plate.colorHex}
                          </code>
                        </span>
                      </td>
                      <td dir="ltr">
                        {plate.angleDeg}
                        {ui.unitDeg}
                      </td>
                      <td dir="ltr">{formatNumber(lang, plate.dots.length)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
