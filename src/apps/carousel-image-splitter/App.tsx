import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconDownload,
  IconLayoutColumns,
  IconPhotoUp,
  IconRestore,
  IconSparkles,
  IconWand,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  ACCEPTED_MIME_TYPES,
  ASPECT_PRESETS,
  autoCalculateSlideCount,
  computeSplitPlan,
  DEFAULT_QUALITY,
  DEFAULT_SLIDES,
  formatByteSize,
  formatDimensions,
  formatPercent,
  getCanvasMimeType,
  MAX_OVERLAP_PX,
  MAX_SLIDES,
  MIN_OVERLAP_PX,
  MIN_SLIDES,
  normalizeHexColor,
  validateImageDimensions,
  validateImageFileMeta,
  type ExportFormat,
  type FitMode,
  type PresetId,
  type SplitPlan,
} from './splitter';

type SourceAsset = {
  source: CanvasImageSource;
  width: number;
  height: number;
  name: string;
  isSample: boolean;
  bitmap?: ImageBitmap;
};

type RenderedSlide = {
  number: number;
  url: string;
  bytes: number;
  width: number;
  height: number;
  filename: string;
  hasImage: boolean;
};

type RenderBundle = {
  slides: RenderedSlide[];
  stripUrl: string;
  stripBytes: number;
  stripFilename: string;
};

const SAMPLE_WIDTH = 4320;
const SAMPLE_HEIGHT = 1350;
const PREVIEW_MAX_WIDTH = 1280;
const DEFAULT_BG_COLOR = '#0f172a';
const DEFAULT_PRESET: PresetId = 'portrait-4-5';

/**
 * Generates a rich twilight mountain & coastal lake panorama locally on Canvas
 * so users can immediately inspect seamless cuts, anchor panning, and exports.
 */
function createSamplePanoramaCanvas(): HTMLCanvasElement {
  const w = SAMPLE_WIDTH;
  const h = SAMPLE_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const horizonY = Math.round(h * 0.64);

  // Horizontal twilight-to-golden-hour sky gradient spanning all slides
  const sky = ctx.createLinearGradient(0, 0, w, horizonY);
  sky.addColorStop(0, '#0f172a');
  sky.addColorStop(0.24, '#1e1b4b');
  sky.addColorStop(0.46, '#6d28d9');
  sky.addColorStop(0.68, '#db2777');
  sky.addColorStop(0.84, '#f97316');
  sky.addColorStop(1, '#fbbf24');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizonY + 12);

  // Vertical atmospheric glow fading upward from the horizon
  const haze = ctx.createLinearGradient(0, horizonY - 420, 0, horizonY);
  haze.addColorStop(0, 'rgba(254, 215, 170, 0)');
  haze.addColorStop(0.65, 'rgba(251, 146, 60, 0.28)');
  haze.addColorStop(1, 'rgba(254, 240, 138, 0.68)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizonY - 420, w, 420);

  // Stars scattered mostly on the left twilight side
  let seed = 42;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 160; i += 1) {
    const sx = nextRand() * (w * 0.62);
    const sy = nextRand() * (horizonY * 0.68);
    const sr = 1.2 + nextRand() * 3.2;
    const alpha = Math.max(0.15, (1 - sx / (w * 0.62)) * (0.45 + nextRand() * 0.55));
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crescent moon on the far left slide
  ctx.save();
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(540, 260, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#181842';
  ctx.beginPath();
  ctx.arc(568, 244, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Large glowing sun straddling the seam between slide 2 and slide 3 (at x = 2760)
  const sunX = 2760;
  const sunY = horizonY - 40;
  const halo = ctx.createRadialGradient(sunX, sunY, 60, sunX, sunY, 760);
  halo.addColorStop(0, 'rgba(255, 251, 235, 0.96)');
  halo.addColorStop(0.24, 'rgba(253, 224, 71, 0.62)');
  halo.addColorStop(0.55, 'rgba(249, 115, 22, 0.25)');
  halo.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 760, 0, Math.PI * 2);
  ctx.fill();

  const sunDisc = ctx.createLinearGradient(sunX, sunY - 210, sunX, sunY + 210);
  sunDisc.addColorStop(0, '#fffbeb');
  sunDisc.addColorStop(0.55, '#fde047');
  sunDisc.addColorStop(1, '#fb923c');
  ctx.fillStyle = sunDisc;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 195, 0, Math.PI * 2);
  ctx.fill();

  // Soft stretched cloud ribbons across multiple slides
  const clouds = [
    { x: 420, y: 420, rx: 320, ry: 28, c: 'rgba(196, 181, 253, 0.16)' },
    { x: 1180, y: 310, rx: 410, ry: 34, c: 'rgba(244, 114, 182, 0.22)' },
    { x: 1960, y: 390, rx: 380, ry: 30, c: 'rgba(251, 146, 60, 0.26)' },
    { x: 3220, y: 270, rx: 430, ry: 36, c: 'rgba(254, 240, 138, 0.28)' },
    { x: 3840, y: 410, rx: 360, ry: 26, c: 'rgba(255, 237, 213, 0.30)' },
  ];
  for (const cl of clouds) {
    ctx.fillStyle = cl.c;
    ctx.beginPath();
    ctx.ellipse(cl.x, cl.y, cl.rx, cl.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Helper to paint continuous mountain ridges across the whole panorama
  const drawRidge = (
    points: readonly [number, number][],
    topColor: string,
    bottomColor: string,
  ) => {
    const grad = ctx.createLinearGradient(0, horizonY - 400, 0, horizonY);
    grad.addColorStop(0, topColor);
    grad.addColorStop(1, bottomColor);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 8);
    for (const [px, py] of points) {
      ctx.lineTo(px, py);
    }
    ctx.lineTo(w, horizonY + 8);
    ctx.closePath();
    ctx.fill();
  };

  drawRidge(
    [
      [0, 650], [280, 560], [640, 635], [1040, 490], [1410, 610], [1760, 470],
      [2160, 620], [2480, 580], [2980, 665], [3360, 535], [3720, 625], [4060, 515], [4320, 590],
    ],
    'rgba(88, 28, 135, 0.72)',
    'rgba(49, 46, 129, 0.88)',
  );

  drawRidge(
    [
      [0, 720], [340, 645], [760, 715], [1160, 590], [1560, 695], [1980, 600],
      [2340, 715], [2760, 785], [3180, 650], [3580, 710], [3940, 610], [4320, 680],
    ],
    'rgba(30, 27, 75, 0.88)',
    'rgba(15, 23, 42, 0.96)',
  );

  // Calm reflective lake from horizon to bottom
  const water = ctx.createLinearGradient(0, horizonY, 0, h);
  water.addColorStop(0, '#312e81');
  water.addColorStop(0.28, '#1e1b4b');
  water.addColorStop(1, '#0b1120');
  ctx.fillStyle = water;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Warm sky color reflection wash across the right water expanse
  const waterGlow = ctx.createRadialGradient(sunX, horizonY + 12, 40, sunX, horizonY + 180, 1400);
  waterGlow.addColorStop(0, 'rgba(254, 240, 138, 0.82)');
  waterGlow.addColorStop(0.25, 'rgba(251, 146, 60, 0.44)');
  waterGlow.addColorStop(0.6, 'rgba(219, 39, 119, 0.18)');
  waterGlow.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = waterGlow;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Shimmering horizontal sun ripples
  for (let i = 0; i < 42; i += 1) {
    const ry = horizonY + 12 + i * 10.5;
    const spread = Math.max(40, 320 - i * 4.5 + Math.sin(i * 1.9) * 55);
    const alpha = Math.max(0.08, 0.65 - i * 0.013);
    ctx.fillStyle = `rgba(254, 243, 199, ${alpha.toFixed(2)})`;
    ctx.fillRect(sunX - spread / 2 + Math.cos(i * 2.4) * 18, ry, spread, 3.2 + (i % 3));
  }

  // Subtle silhouette pine headland in the left foreground and right edge
  const drawHeadland = (pts: readonly [number, number][]) => {
    ctx.fillStyle = '#090d1a';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], h);
    for (const [px, py] of pts) {
      ctx.lineTo(px, py);
    }
    ctx.lineTo(pts[pts.length - 1][0], h);
    ctx.closePath();
    ctx.fill();
  };

  drawHeadland([
    [0, 960], [180, 945], [360, 1020], [640, 1140], [920, 1265], [1160, h],
  ]);
  drawHeadland([
    [3540, h], [3760, 1220], [3980, 1085], [4180, 1005], [4320, 980],
  ]);

  // Stylized pine trees along the left headland for depth
  const pines = [
    [110, 955, 115],
    [185, 950, 145],
    [255, 975, 105],
    [4080, 1035, 130],
    [4185, 1005, 165],
    [4265, 990, 125],
  ];
  ctx.fillStyle = '#060913';
  for (const [tx, ty, th] of pines) {
    ctx.beginPath();
    ctx.moveTo(tx, ty - th);
    ctx.lineTo(tx - th * 0.34, ty + 14);
    ctx.lineTo(tx + th * 0.34, ty + 14);
    ctx.closePath();
    ctx.fill();
  }

  // Small sailboat silhouette crossing near the first slide seam (x = 1120)
  const bx = 1120;
  const by = horizonY + 135;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(bx - 62, by);
  ctx.lineTo(bx + 70, by);
  ctx.lineTo(bx + 44, by + 26);
  ctx.lineTo(bx - 42, by + 26);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(bx, by - 4);
  ctx.lineTo(bx, by - 126);
  ctx.lineTo(bx + 54, by - 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(248, 250, 252, 0.25)';
  ctx.beginPath();
  ctx.moveTo(bx - 8, by - 6);
  ctx.lineTo(bx - 8, by - 96);
  ctx.lineTo(bx - 46, by - 10);
  ctx.closePath();
  ctx.fill();

  return canvas;
}

function drawSlideToCanvas(
  canvas: HTMLCanvasElement,
  asset: SourceAsset,
  plan: SplitPlan,
  slideIndex: number,
  bgColor: string,
): void {
  const slide = plan.slides[slideIndex];
  if (!slide) return;
  if (canvas.width !== slide.outputWidth || canvas.height !== slide.outputHeight) {
    canvas.width = slide.outputWidth;
    canvas.height = slide.outputHeight;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (plan.fitMode === 'contain' || bgColor) {
    ctx.fillStyle = normalizeHexColor(bgColor, DEFAULT_BG_COLOR);
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  if (slide.sw > 0 && slide.sh > 0 && slide.dw > 0 && slide.dh > 0) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      asset.source,
      slide.sx,
      slide.sy,
      slide.sw,
      slide.sh,
      slide.dx,
      slide.dy,
      slide.dw,
      slide.dh,
    );
  }
}

function drawStripToCanvas(
  canvas: HTMLCanvasElement,
  asset: SourceAsset,
  plan: SplitPlan,
  bgColor: string,
  width: number,
  height: number,
  showGuides: boolean,
): void {
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = normalizeHexColor(bgColor, DEFAULT_BG_COLOR);
  ctx.fillRect(0, 0, width, height);

  const scaleX = width / plan.stripWidth;
  const scaleY = height / plan.stripHeight;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    asset.source,
    plan.cropRect.x,
    plan.cropRect.y,
    plan.cropRect.width,
    plan.cropRect.height,
    plan.stripDrawRect.x * scaleX,
    plan.stripDrawRect.y * scaleY,
    plan.stripDrawRect.width * scaleX,
    plan.stripDrawRect.height * scaleY,
  );

  if (!showGuides) return;

  // Shade overlap zones between consecutive slides
  if (plan.overlapPx > 0) {
    for (let i = 1; i < plan.slides.length; i += 1) {
      const prev = plan.slides[i - 1];
      const curr = plan.slides[i];
      const ox0 = curr.stripStartX * scaleX;
      const ox1 = prev.stripEndX * scaleX;
      if (ox1 > ox0) {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
        ctx.fillRect(ox0, 0, ox1 - ox0, height);
      }
    }
  }

  // Crisp dual-contrast dashed cut boundaries
  ctx.save();
  for (let i = 1; i < plan.slides.length; i += 1) {
    const cutPositions =
      plan.overlapPx > 0
        ? [plan.slides[i].stripStartX * scaleX, plan.slides[i - 1].stripEndX * scaleX]
        : [plan.slides[i].stripStartX * scaleX];

    for (const x of cutPositions) {
      ctx.beginPath();
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();

      ctx.beginPath();
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Slide number badges centered near the top edge of each slice
  const badgeRadius = Math.max(11, Math.min(20, Math.round(height * 0.055)));
  const badgeFontSize = Math.max(11, Math.round(badgeRadius * 1.05));
  ctx.save();
  ctx.font = `700 ${badgeFontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const slide of plan.slides) {
    const cx = ((slide.stripStartX + slide.stripEndX) / 2) * scaleX;
    const cy = badgeRadius + 10;
    ctx.beginPath();
    ctx.arc(cx, cy, badgeRadius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(slide.number), cx, cy + 0.5);
  }
  ctx.restore();
}

function revokeBundle(bundle: RenderBundle | null): void {
  if (!bundle) return;
  if (bundle.stripUrl) URL.revokeObjectURL(bundle.stripUrl);
  for (const slide of bundle.slides) {
    if (slide.url) URL.revokeObjectURL(slide.url);
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [asset, setAsset] = useState<SourceAsset | null>(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');

  const [presetId, setPresetId] = useState<PresetId>(DEFAULT_PRESET);
  const [slideCount, setSlideCount] = useState<number>(DEFAULT_SLIDES);
  const [fitMode, setFitMode] = useState<FitMode>('cover');
  const [anchorPct, setAnchorPct] = useState<number>(50);
  const [bgColor, setBgColor] = useState<string>(DEFAULT_BG_COLOR);
  const [overlapPx, setOverlapPx] = useState<number>(0);
  const [showGuides, setShowGuides] = useState<boolean>(true);

  const [format, setFormat] = useState<ExportFormat>('png');
  const [qualityPct, setQualityPct] = useState<number>(Math.round(DEFAULT_QUALITY * 100));

  const [bundle, setBundle] = useState<RenderBundle | null>(null);
  const [encoding, setEncoding] = useState<boolean>(false);
  const [downloadingAll, setDownloadingAll] = useState<boolean>(false);

  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const assetRef = useRef<SourceAsset | null>(null);
  const bundleRef = useRef<RenderBundle | null>(null);
  assetRef.current = asset;
  bundleRef.current = bundle;

  const disposeAsset = useCallback((current: SourceAsset | null) => {
    current?.bitmap?.close();
  }, []);

  const loadSample = useCallback(() => {
    setError('');
    const sampleCanvas = createSamplePanoramaCanvas();
    setAsset((prev) => {
      disposeAsset(prev);
      return {
        source: sampleCanvas,
        width: sampleCanvas.width,
        height: sampleCanvas.height,
        name: 'sample-panorama.png',
        isSample: true,
      };
    });
  }, [disposeAsset]);

  // Auto-load the built-in panoramic banner on mount for instant preview
  useEffect(() => {
    loadSample();
    return () => {
      disposeAsset(assetRef.current);
      revokeBundle(bundleRef.current);
    };
  }, [disposeAsset, loadSample]);

  const handleFile = useCallback(
    async (file: File) => {
      setError('');
      const metaCheck = validateImageFileMeta(file.type, file.size);
      if (!metaCheck.ok) {
        setError(metaCheck.error === 'invalid_type' ? ui.errorType : ui.errorSize);
        return;
      }

      let bmp: ImageBitmap | undefined;
      try {
        bmp = await createImageBitmap(file);
        const dimCheck = validateImageDimensions(bmp.width, bmp.height);
        if (!dimCheck.ok) {
          bmp.close();
          setError(dimCheck.error === 'too_many_pixels' ? ui.errorPixels : ui.errorDimensions);
          return;
        }
        const loaded: SourceAsset = {
          source: bmp,
          width: dimCheck.value.width,
          height: dimCheck.value.height,
          name: file.name,
          isSample: false,
          bitmap: bmp,
        };
        bmp = undefined;
        setAsset((prev) => {
          disposeAsset(prev);
          return loaded;
        });
        setAnchorPct(50);
      } catch {
        bmp?.close();
        setError(ui.errorDecode);
      }
    },
    [disposeAsset, ui.errorDecode, ui.errorDimensions, ui.errorPixels, ui.errorSize, ui.errorType],
  );

  const planResult = useMemo(() => {
    if (!asset) return null;
    return computeSplitPlan({
      srcWidth: asset.width,
      srcHeight: asset.height,
      presetId,
      slideCount,
      fitMode,
      anchor: anchorPct / 100,
      overlapPx,
      format,
    });
  }, [asset, presetId, slideCount, fitMode, anchorPct, overlapPx, format]);

  const plan = planResult && planResult.ok ? planResult.value : null;

  // Render crisp full-panorama preview with cut boundary guides immediately
  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    if (!asset || !plan) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const scale = Math.min(1, PREVIEW_MAX_WIDTH / plan.stripWidth);
    const previewW = Math.max(1, Math.round(plan.stripWidth * scale));
    const previewH = Math.max(1, Math.round(plan.stripHeight * scale));
    drawStripToCanvas(canvas, asset, plan, bgColor, previewW, previewH, showGuides);
  }, [asset, plan, bgColor, showGuides]);

  // Debounced encoding of every slide + stitched strip for faithful thumbnails & downloads
  useEffect(() => {
    if (!asset || !plan) {
      setBundle((prev) => {
        revokeBundle(prev);
        return null;
      });
      setEncoding(false);
      return;
    }

    let cancelled = false;
    setEncoding(true);

    const timer = window.setTimeout(async () => {
      const createdUrls: string[] = [];
      try {
        const mime = getCanvasMimeType(format);
        const quality = format === 'png' ? undefined : qualityPct / 100;
        const slideCanvas = document.createElement('canvas');
        const nextSlides: RenderedSlide[] = [];

        for (let i = 0; i < plan.slides.length; i += 1) {
          if (cancelled) break;
          const slice = plan.slides[i];
          drawSlideToCanvas(slideCanvas, asset, plan, i, bgColor);
          const blob = await new Promise<Blob | null>((resolve) =>
            slideCanvas.toBlob(resolve, mime, quality),
          );
          if (cancelled) break;
          if (!blob) {
            throw new Error('encode_failed');
          }
          const url = URL.createObjectURL(blob);
          createdUrls.push(url);
          nextSlides.push({
            number: slice.number,
            url,
            bytes: blob.size,
            width: slice.outputWidth,
            height: slice.outputHeight,
            filename: slice.filename,
            hasImage: slice.sw > 0 && slice.sh > 0,
          });
        }
        slideCanvas.width = 0;
        slideCanvas.height = 0;

        if (cancelled) {
          for (const url of createdUrls) URL.revokeObjectURL(url);
          return;
        }

        // Encode stitched strip capped smoothly to avoid giant memory spikes on 10× 9:16 strips
        const stripScale = Math.min(1, 4800 / plan.stripWidth);
        const stripW = Math.max(1, Math.round(plan.stripWidth * stripScale));
        const stripH = Math.max(1, Math.round(plan.stripHeight * stripScale));
        const stripCanvas = document.createElement('canvas');
        drawStripToCanvas(stripCanvas, asset, plan, bgColor, stripW, stripH, false);
        const stripBlob = await new Promise<Blob | null>((resolve) =>
          stripCanvas.toBlob(resolve, mime, quality),
        );
        stripCanvas.width = 0;
        stripCanvas.height = 0;

        if (cancelled || !stripBlob) {
          for (const url of createdUrls) URL.revokeObjectURL(url);
          if (!cancelled) setError(ui.errorDecode);
          return;
        }

        const stripUrl = URL.createObjectURL(stripBlob);
        createdUrls.push(stripUrl);

        setBundle((prev) => {
          revokeBundle(prev);
          return {
            slides: nextSlides,
            stripUrl,
            stripBytes: stripBlob.size,
            stripFilename: plan.stitchedFilename,
          };
        });
        setEncoding(false);
      } catch {
        for (const url of createdUrls) URL.revokeObjectURL(url);
        if (!cancelled) {
          setEncoding(false);
          setError(ui.errorDecode);
        }
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [asset, plan, bgColor, format, qualityPct, ui.errorDecode]);

  const handleAutoCalculate = () => {
    if (!asset) return;
    const optimal = autoCalculateSlideCount(asset.width, asset.height, presetId, overlapPx);
    setSlideCount(optimal);
  };

  const handleClear = () => {
    setError('');
    setBundle((prev) => {
      revokeBundle(prev);
      return null;
    });
    setAsset((prev) => {
      disposeAsset(prev);
      return null;
    });
  };

  const handleResetSettings = () => {
    setPresetId(DEFAULT_PRESET);
    setSlideCount(DEFAULT_SLIDES);
    setFitMode('cover');
    setAnchorPct(50);
    setBgColor(DEFAULT_BG_COLOR);
    setOverlapPx(0);
    setShowGuides(true);
    setFormat('png');
    setQualityPct(Math.round(DEFAULT_QUALITY * 100));
  };

  const handleDownloadAll = async () => {
    if (!bundle || downloadingAll) return;
    setDownloadingAll(true);
    try {
      for (const slide of bundle.slides) {
        const a = document.createElement('a');
        a.href = slide.url;
        a.download = slide.filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        await new Promise((resolve) => window.setTimeout(resolve, 180));
      }
    } finally {
      setDownloadingAll(false);
    }
  };

  const presetLabels: Record<PresetId, string> = {
    'portrait-4-5': ui.presetPortrait45,
    'square-1-1': ui.presetSquare11,
    'tall-3-4': ui.presetTall34,
    'landscape-191-1': ui.presetLandscape191,
    'story-9-16': ui.presetStory916,
  };

  const displayName = asset ? (asset.isSample ? ui.sampleLoaded : asset.name) : ui.dropPrompt;
  const planError = planResult && !planResult.ok ? ui.errorPlan : '';
  const activeError = error || planError;

  const anchorLabel =
    plan?.adjustAxis === 'vertical' ? ui.anchorVerticalLabel : ui.anchorHorizontalLabel;
  const coverageLabel =
    fitMode === 'cover' ? ui.statCoverageCover : ui.statCoverageContain;

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <h2>{ui.uploadHeading}</h2>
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
                  {asset && !asset.isSample ? ui.replaceImage : ui.chooseImage}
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
              <button type="button" className="btn" onClick={loadSample}>
                <IconSparkles size={17} aria-hidden />
                {ui.loadSample}
              </button>
            </div>
            <span className="meta">{ui.formatsHint}</span>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.layoutHeading}</h2>

          <label>
            {ui.presetLabel}
            <select
              value={presetId}
              onChange={(e) => setPresetId(e.target.value as PresetId)}
            >
              {ASPECT_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {presetLabels[preset.id]}
                </option>
              ))}
            </select>
          </label>

          <Range
            label={ui.slideCountLabel}
            min={MIN_SLIDES}
            max={MAX_SLIDES}
            step={1}
            value={slideCount}
            unit={ui.slidesUnit}
            onChange={setSlideCount}
          />

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              disabled={!asset}
              onClick={handleAutoCalculate}
            >
              <IconWand size={17} aria-hidden />
              {ui.autoCalculate}
            </button>
            <button type="button" className="btn" onClick={handleResetSettings}>
              <IconRestore size={17} aria-hidden />
              {common.reset}
            </button>
          </div>
          <p className="meta">{ui.autoMatchHint}</p>

          <label>
            {ui.fitModeLabel}
            <select
              value={fitMode}
              onChange={(e) => setFitMode(e.target.value as FitMode)}
            >
              <option value="cover">{ui.fitCover}</option>
              <option value="contain">{ui.fitContain}</option>
            </select>
          </label>

          {plan && plan.adjustAxis !== 'none' ? (
            <Range
              label={anchorLabel}
              min={0}
              max={100}
              step={1}
              value={anchorPct}
              unit={ui.percentUnit}
              onChange={setAnchorPct}
            />
          ) : (
            plan && <p className="meta">{ui.anchorCenterNote}</p>
          )}

          {fitMode === 'contain' && (
            <label>
              {ui.backgroundColorLabel}
              <div className="row">
                <input
                  type="color"
                  aria-label={ui.backgroundColorLabel}
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                />
                <code className="output" dir="ltr">
                  {bgColor.toUpperCase()}
                </code>
              </div>
            </label>
          )}

          <Range
            label={ui.overlapLabel}
            min={MIN_OVERLAP_PX}
            max={MAX_OVERLAP_PX}
            step={5}
            value={overlapPx}
            unit={ui.pxUnit}
            onChange={setOverlapPx}
          />
          {overlapPx > 0 && <p className="meta">{ui.overlapNote}</p>}

          <label className="row" style={{ cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={showGuides}
              onChange={(e) => setShowGuides(e.target.checked)}
              style={{ width: 'auto' }}
            />
            <span>{ui.showGuidesLabel}</span>
          </label>
        </div>

        <div className="panel stack">
          <h2>{ui.exportHeading}</h2>
          <label>
            {ui.formatLabel}
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as ExportFormat)}
            >
              <option value="png">{ui.formatPng}</option>
              <option value="jpeg">{ui.formatJpeg}</option>
              <option value="webp">{ui.formatWebp}</option>
            </select>
          </label>

          {format !== 'png' && (
            <Range
              label={ui.qualityLabel}
              min={50}
              max={100}
              step={1}
              value={qualityPct}
              unit={ui.percentUnit}
              onChange={setQualityPct}
            />
          )}
        </div>
      </div>

      <div className="stack panel" aria-live="polite">
        <h2>{ui.previewHeading}</h2>
        {activeError && <p role="alert">{activeError}</p>}

        {asset && plan ? (
          <>
            <div
              style={{
                width: '100%',
                overflow: 'hidden',
                borderRadius: 12,
                border: '1px solid var(--line, rgba(148,163,184,0.35))',
                background: DEFAULT_BG_COLOR,
              }}
            >
              <canvas
                ref={previewRef}
                role="img"
                aria-label={ui.previewCanvasAria}
                style={{
                  display: 'block',
                  width: '100%',
                  height: 'auto',
                }}
              />
            </div>

            <div className="pair">
              <div className="stat">
                <span>{ui.statStripSize}</span>
                <strong dir="ltr">{formatDimensions(plan.stripWidth, plan.stripHeight)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statSlideSize}</span>
                <strong dir="ltr">{formatDimensions(plan.preset.width, plan.preset.height)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statSlideCount}</span>
                <strong>{`${plan.slideCount}${ui.slidesUnit}`}</strong>
              </div>
              <div className="stat">
                <span>{coverageLabel}</span>
                <strong dir="ltr">{`${formatPercent(plan.coverageRatio, lang)}${ui.percentUnit}`}</strong>
              </div>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                disabled={!bundle || encoding || downloadingAll}
                onClick={() => void handleDownloadAll()}
              >
                <IconDownload size={18} aria-hidden />
                {downloadingAll
                  ? ui.downloadAllProgress
                  : encoding
                    ? ui.encodingLabel
                    : ui.downloadAll}
              </button>

              {bundle && !encoding && (
                <a
                  href={bundle.stripUrl}
                  download={bundle.stripFilename}
                  className="btn"
                >
                  <IconLayoutColumns size={18} aria-hidden />
                  {`${ui.downloadStitched} (${formatByteSize(bundle.stripBytes, lang)})`}
                </a>
              )}

              <button type="button" className="btn" onClick={handleClear}>
                {ui.clear}
              </button>
            </div>

            <div className="stack">
              <h3>{ui.galleryHeading}</h3>
              <p className="meta">{ui.galleryHint}</p>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                  gap: 12,
                }}
              >
                {bundle
                  ? bundle.slides.map((slide) => (
                      <div
                        key={slide.number}
                        className="panel stack"
                        style={{ padding: 10, gap: 8 }}
                      >
                        <div
                          style={{
                            width: '100%',
                            borderRadius: 8,
                            overflow: 'hidden',
                            background: DEFAULT_BG_COLOR,
                            border: '1px solid var(--line, rgba(148,163,184,0.28))',
                          }}
                        >
                          <img
                            src={slide.url}
                            alt={`${ui.slidePrefix} ${slide.number}`}
                            style={{
                              display: 'block',
                              width: '100%',
                              height: 'auto',
                            }}
                          />
                        </div>
                        <div className="row" style={{ justifyContent: 'space-between', gap: 6 }}>
                          <strong>{`${ui.slidePrefix} ${slide.number}`}</strong>
                          <span className="meta" dir="ltr">
                            {formatByteSize(slide.bytes, lang)}
                          </span>
                        </div>
                        <span className="meta" dir="ltr">
                          {formatDimensions(slide.width, slide.height)}
                        </span>
                        <a
                          href={slide.url}
                          download={slide.filename}
                          className="btn"
                          style={{ width: '100%', justifyContent: 'center' }}
                        >
                          <IconDownload size={16} aria-hidden />
                          {`${ui.downloadSlide} ${slide.filename}`}
                        </a>
                      </div>
                    ))
                  : plan.slides.map((slice) => (
                      <div
                        key={slice.number}
                        className="panel stack"
                        style={{ padding: 10, gap: 8 }}
                      >
                        <strong>{`${ui.slidePrefix} ${slice.number}`}</strong>
                        <span className="meta">{ui.encodingLabel}</span>
                      </div>
                    ))}
              </div>
            </div>

            <div className="stack">
              <h3>{ui.tableHeading}</h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colSlide}</th>
                      <th>{ui.colSourceCrop}</th>
                      <th>{ui.colOutput}</th>
                      <th>{ui.colStripRange}</th>
                      <th>{ui.colFilename}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.slides.map((slice) => (
                      <tr key={slice.number}>
                        <td>{`${ui.slidePrefix} ${slice.number}`}</td>
                        <td dir="ltr">
                          {slice.sw > 0 && slice.sh > 0
                            ? `${Math.round(slice.sx)}, ${Math.round(slice.sy)}, ${Math.round(slice.sw)} × ${Math.round(slice.sh)}`
                            : ui.noImageInSlice}
                        </td>
                        <td dir="ltr">{formatDimensions(slice.outputWidth, slice.outputHeight)}</td>
                        <td dir="ltr">{`${slice.stripStartX}–${slice.stripEndX}`}</td>
                        <td>
                          <code className="output" dir="ltr">
                            {slice.filename}
                          </code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <div className="preview stack" style={{ alignItems: 'center', textAlign: 'center' }}>
            <p>{ui.emptyPrompt}</p>
            <button type="button" className="btn primary" onClick={loadSample}>
              <IconSparkles size={17} aria-hidden />
              {ui.loadSample}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
