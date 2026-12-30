import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
  IconDownload,
  IconFlipHorizontal,
  IconFlipVertical,
  IconFocusCentered,
  IconPhotoUp,
  IconRestore,
  IconSparkles,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  ACCEPTED_MIME_TYPES,
  buildExportFilename,
  clampPanNormalized,
  computeBorderRadii,
  computeDrawTransform,
  computeGradientLine,
  computeMaxPanOffset,
  createLatestGuard,
  DEFAULT_BORDER,
  DEFAULT_TRANSFORM,
  formatByteSize,
  formatResolution,
  getCanvasMimeType,
  MAX_BORDER_WIDTH,
  MAX_RING_GAP,
  MAX_ROTATION,
  MAX_ZOOM,
  MIN_BORDER_WIDTH,
  MIN_RING_GAP,
  MIN_ROTATION,
  MIN_ZOOM,
  normalizeHexColor,
  OUTPUT_SIZES,
  PREVIEW_THUMB_SIZES,
  resolveEncodedFormat,
  validateImageDimensions,
  validateImageFileMeta,
  type BackgroundMode,
  type BorderConfig,
  type BorderStyle,
  type CropTransform,
  type ExportFormat,
  type OutputSize,
  type RingInnerMode,
} from './cropper';

type SourceAsset = {
  source: CanvasImageSource;
  width: number;
  height: number;
  name: string;
  isSample: boolean;
  bitmap?: ImageBitmap;
};

type ExportState = {
  url: string;
  bytes: number;
  filename: string;
  format: ExportFormat;
};

const PREVIEW_CANVAS_SIZE = 512;
const CHECKERBOARD_STYLE = {
  backgroundImage:
    'linear-gradient(45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.22) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.22) 75%)',
  backgroundSize: '20px 20px',
  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
} as const;

function createSamplePortraitCanvas(): HTMLCanvasElement {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Sky backdrop gradient
  const sky = ctx.createLinearGradient(0, 0, size, size);
  sky.addColorStop(0, '#1e1b4b');
  sky.addColorStop(0.45, '#4338ca');
  sky.addColorStop(0.82, '#c026d3');
  sky.addColorStop(1, '#fb7185');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, size, size);

  // Warm sun halo behind subject
  const halo = ctx.createRadialGradient(512, 430, 60, 512, 430, 440);
  halo.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
  halo.addColorStop(0.35, 'rgba(251, 146, 60, 0.55)');
  halo.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(512, 430, 440, 0, Math.PI * 2);
  ctx.fill();

  // Crisp glowing sun disc
  const sun = ctx.createLinearGradient(512, 220, 512, 620);
  sun.addColorStop(0, '#fef08a');
  sun.addColorStop(1, '#fb923c');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(512, 440, 220, 0, Math.PI * 2);
  ctx.fill();

  // Subtle decorative stars
  const stars = [
    [160, 170, 6],
    [250, 280, 4],
    [820, 185, 7],
    [740, 290, 4],
    [200, 430, 5],
    [860, 390, 5],
    [350, 135, 4],
    [680, 120, 5],
  ];
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (const [sx, sy, sr] of stars) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft distant hills for framing depth
  ctx.fillStyle = 'rgba(30, 27, 75, 0.45)';
  ctx.beginPath();
  ctx.moveTo(0, 740);
  ctx.quadraticCurveTo(260, 620, 520, 710);
  ctx.quadraticCurveTo(790, 800, 1024, 650);
  ctx.lineTo(1024, 1024);
  ctx.lineTo(0, 1024);
  ctx.closePath();
  ctx.fill();

  // Shoulders & jacket silhouette
  const jacket = ctx.createLinearGradient(250, 690, 790, 1024);
  jacket.addColorStop(0, '#0f172a');
  jacket.addColorStop(1, '#1e293b');
  ctx.fillStyle = jacket;
  ctx.beginPath();
  ctx.moveTo(150, 1024);
  ctx.quadraticCurveTo(185, 735, 425, 690);
  ctx.lineTo(599, 690);
  ctx.quadraticCurveTo(839, 735, 874, 1024);
  ctx.closePath();
  ctx.fill();

  // Crisp accent scarf/collar
  const scarf = ctx.createLinearGradient(340, 680, 680, 840);
  scarf.addColorStop(0, '#38bdf8');
  scarf.addColorStop(1, '#818cf8');
  ctx.fillStyle = scarf;
  ctx.beginPath();
  ctx.moveTo(350, 705);
  ctx.quadraticCurveTo(512, 815, 674, 705);
  ctx.quadraticCurveTo(640, 815, 512, 840);
  ctx.quadraticCurveTo(384, 815, 350, 705);
  ctx.closePath();
  ctx.fill();

  // Neck
  ctx.fillStyle = '#e6b293';
  ctx.fillRect(462, 595, 100, 130);
  ctx.fillStyle = 'rgba(124, 45, 18, 0.16)';
  ctx.beginPath();
  ctx.ellipse(512, 622, 56, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back hair silhouette
  ctx.fillStyle = '#1f1635';
  ctx.beginPath();
  ctx.arc(512, 415, 195, Math.PI * 0.85, Math.PI * 2.15);
  ctx.lineTo(704, 590);
  ctx.quadraticCurveTo(512, 650, 320, 590);
  ctx.closePath();
  ctx.fill();

  // Ears
  ctx.fillStyle = '#f2c1a4';
  ctx.beginPath();
  ctx.arc(360, 470, 32, 0, Math.PI * 2);
  ctx.arc(664, 470, 32, 0, Math.PI * 2);
  ctx.fill();

  // Face shape with warm light gradient
  const skin = ctx.createLinearGradient(370, 300, 650, 620);
  skin.addColorStop(0, '#fde0c8');
  skin.addColorStop(0.6, '#f4c6a8');
  skin.addColorStop(1, '#e8ae8c');
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(512, 462, 152, 178, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle cheek warmth
  ctx.fillStyle = 'rgba(244, 114, 182, 0.25)';
  ctx.beginPath();
  ctx.ellipse(424, 512, 34, 20, 0, 0, Math.PI * 2);
  ctx.ellipse(600, 512, 34, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Top swept hair fringe
  ctx.fillStyle = '#271a42';
  ctx.beginPath();
  ctx.moveTo(352, 430);
  ctx.quadraticCurveTo(370, 260, 520, 250);
  ctx.quadraticCurveTo(665, 255, 675, 422);
  ctx.quadraticCurveTo(590, 330, 515, 368);
  ctx.quadraticCurveTo(430, 330, 352, 430);
  ctx.closePath();
  ctx.fill();

  // Hair shine arc
  ctx.strokeStyle = 'rgba(167, 139, 250, 0.45)';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(512, 400, 130, Math.PI * 1.18, Math.PI * 1.62);
  ctx.stroke();

  // Minimalist friendly eyes
  ctx.fillStyle = '#1e1b4b';
  ctx.beginPath();
  ctx.arc(448, 466, 17, 0, Math.PI * 2);
  ctx.arc(576, 466, 17, 0, Math.PI * 2);
  ctx.fill();

  // Eye catchlights
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(442, 460, 6, 0, Math.PI * 2);
  ctx.arc(570, 460, 6, 0, Math.PI * 2);
  ctx.fill();

  // Eyebrows
  ctx.strokeStyle = '#271a42';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(418, 424);
  ctx.quadraticCurveTo(448, 412, 478, 426);
  ctx.moveTo(546, 426);
  ctx.quadraticCurveTo(576, 412, 606, 424);
  ctx.stroke();

  // Stylish round glasses
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.86)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(448, 468, 46, 0, Math.PI * 2);
  ctx.moveTo(494, 464);
  ctx.quadraticCurveTo(512, 454, 530, 464);
  ctx.moveTo(622, 468);
  ctx.arc(576, 468, 46, 0, Math.PI * 2);
  ctx.stroke();

  // Glass reflection streaks
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(419, 452);
  ctx.lineTo(440, 434);
  ctx.moveTo(547, 452);
  ctx.lineTo(568, 434);
  ctx.stroke();

  // Warm smile
  ctx.strokeStyle = '#9a3412';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(512, 526, 42, Math.PI * 0.16, Math.PI * 0.84);
  ctx.stroke();

  return canvas;
}

function renderAvatarToCanvas(
  canvas: HTMLCanvasElement,
  asset: SourceAsset,
  size: number,
  transform: CropTransform,
  border: BorderConfig,
  bgMode: BackgroundMode,
  bgColor: string,
): void {
  if (canvas.width !== size || canvas.height !== size) {
    canvas.width = size;
    canvas.height = size;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, size, size);

  if (bgMode === 'solid') {
    ctx.fillStyle = normalizeHexColor(bgColor, '#0f172a');
    ctx.fillRect(0, 0, size, size);
  }

  const radii = computeBorderRadii(size, border.width, border.ringGap, border.style);
  const center = size / 2;

  if (border.style === 'ring' && radii.ringGap > 0 && border.ringInnerMode === 'solid') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, radii.borderInnerRadius, 0, Math.PI * 2);
    ctx.fillStyle = normalizeHexColor(border.ringInnerColor, '#0f172a');
    ctx.fill();
    ctx.restore();
  }

  const clipOverlap = border.style !== 'ring' && radii.borderWidth > 0 ? 0.5 : 0;
  const dt = computeDrawTransform({
    srcWidth: asset.width,
    srcHeight: asset.height,
    canvasSize: size,
    clipDiameter: radii.imageDiameter,
    transform,
  });

  ctx.save();
  ctx.beginPath();
  ctx.arc(center, center, radii.imageClipRadius + clipOverlap, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(dt.centerX + dt.offsetX, dt.centerY + dt.offsetY);
  ctx.rotate(dt.rotationRad);
  ctx.scale(dt.scaleX, dt.scaleY);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(asset.source, -dt.drawWidth / 2, -dt.drawHeight / 2, dt.drawWidth, dt.drawHeight);
  ctx.restore();

  if (radii.borderWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, radii.borderStrokeRadius, 0, Math.PI * 2);
    ctx.lineWidth = radii.borderWidth;

    if (border.style === 'gradient') {
      const line = computeGradientLine(size, border.angleDeg);
      const grad = ctx.createLinearGradient(line.x0, line.y0, line.x1, line.y1);
      grad.addColorStop(0, normalizeHexColor(border.color1, '#6366f1'));
      grad.addColorStop(1, normalizeHexColor(border.color2, '#ec4899'));
      ctx.strokeStyle = grad;
    } else {
      ctx.strokeStyle = normalizeHexColor(border.color1, '#6366f1');
    }

    ctx.stroke();
    ctx.restore();
  }
}

export default function App({ ui, common }: AppProps) {
  const [asset, setAsset] = useState<SourceAsset | null>(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');

  const [transform, setTransform] = useState<CropTransform>(DEFAULT_TRANSFORM);
  const [border, setBorder] = useState<BorderConfig>(DEFAULT_BORDER);
  const [bgMode, setBgMode] = useState<BackgroundMode>('transparent');
  const [bgColor, setBgColor] = useState('#0f172a');

  const [outputSize, setOutputSize] = useState<OutputSize>(512);
  const [format, setFormat] = useState<ExportFormat>('png');
  const [webpQualityPct, setWebpQualityPct] = useState(92);

  const [exportState, setExportState] = useState<ExportState | null>(null);

  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const thumbRefs = useRef<Record<number, HTMLCanvasElement | null>>({});
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);
  const assetRef = useRef<SourceAsset | null>(null);
  assetRef.current = asset;

  const disposeAsset = useCallback((current: SourceAsset | null) => {
    current?.bitmap?.close();
  }, []);

  const [beginLoad] = useState(createLatestGuard);

  const loadSample = useCallback(() => {
    beginLoad();
    setError('');
    const sampleCanvas = createSamplePortraitCanvas();
    setAsset((prev) => {
      disposeAsset(prev);
      return {
        source: sampleCanvas,
        width: sampleCanvas.width,
        height: sampleCanvas.height,
        name: 'sample-avatar.png',
        isSample: true,
      };
    });
    setTransform(DEFAULT_TRANSFORM);
  }, [beginLoad, disposeAsset]);

  // Auto-load the built-in procedural sample once so users can test immediately
  useEffect(() => {
    loadSample();
    return () => {
      disposeAsset(assetRef.current);
    };
  }, [loadSample, disposeAsset]);

  const handleFile = useCallback(
    async (file: File) => {
      const isLatest = beginLoad();
      setError('');
      const metaCheck = validateImageFileMeta(file.type, file.size);
      if (!metaCheck.ok) {
        setError(metaCheck.error === 'invalid_type' ? ui.errorType : ui.errorSize);
        return;
      }

      let bmp: ImageBitmap | undefined;
      try {
        bmp = await createImageBitmap(file);
        if (!isLatest()) {
          bmp.close();
          return;
        }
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
        setTransform(DEFAULT_TRANSFORM);
      } catch {
        bmp?.close();
        if (isLatest()) setError(ui.errorDecode);
      }
    },
    [
      beginLoad,
      disposeAsset,
      ui.errorDecode,
      ui.errorDimensions,
      ui.errorPixels,
      ui.errorSize,
      ui.errorType,
    ],
  );

  // Compute exact output geometry for display stats and table
  const outputRadii = useMemo(
    () => computeBorderRadii(outputSize, border.width, border.ringGap, border.style),
    [outputSize, border.width, border.ringGap, border.style],
  );

  const outputPanLimits = useMemo(() => {
    if (!asset) return { x: 0, y: 0 };
    return computeMaxPanOffset(asset.width, asset.height, outputRadii.imageDiameter, transform.zoom);
  }, [asset, outputRadii.imageDiameter, transform.zoom]);

  // Synchronous live rendering for the interactive preview canvas and social thumbnails
  useEffect(() => {
    const preview = previewRef.current;
    if (preview) {
      if (asset) {
        renderAvatarToCanvas(preview, asset, PREVIEW_CANVAS_SIZE, transform, border, bgMode, bgColor);
      } else {
        const ctx = preview.getContext('2d');
        ctx?.clearRect(0, 0, preview.width, preview.height);
      }
    }

    for (const thumbSize of PREVIEW_THUMB_SIZES) {
      const thumb = thumbRefs.current[thumbSize];
      if (!thumb) continue;
      if (asset) {
        renderAvatarToCanvas(thumb, asset, thumbSize * 2, transform, border, bgMode, bgColor);
      } else {
        const ctx = thumb.getContext('2d');
        ctx?.clearRect(0, 0, thumb.width, thumb.height);
      }
    }
  }, [asset, transform, border, bgMode, bgColor]);

  // Debounced full-resolution Blob encoding with clean URL revocation
  useEffect(() => {
    if (!asset) {
      setExportState(null);
      return;
    }

    let cancelled = false;
    let objectUrl = '';
    // The previous link's object URL is revoked by the cleanup below, so drop it now.
    setExportState(null);

    const timer = window.setTimeout(async () => {
      try {
        const outCanvas = document.createElement('canvas');
        renderAvatarToCanvas(outCanvas, asset, outputSize, transform, border, bgMode, bgColor);
        const mime = getCanvasMimeType(format);
        const quality = format === 'webp' ? webpQualityPct / 100 : undefined;

        const blob = await new Promise<Blob | null>((resolve) =>
          outCanvas.toBlob(resolve, mime, quality),
        );
        outCanvas.width = 0;
        outCanvas.height = 0;

        if (cancelled) return;
        if (!blob) {
          setError(ui.errorDecode);
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        const encoded = resolveEncodedFormat(blob.type);
        setExportState({
          url: objectUrl,
          bytes: blob.size,
          filename: buildExportFilename(asset.name, outputSize, encoded),
          format: encoded,
        });
      } catch {
        if (!cancelled) setError(ui.errorDecode);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [asset, transform, border, bgMode, bgColor, outputSize, format, webpQualityPct, ui.errorDecode]);

  const updatePan = useCallback(
    (rawPanX: number, rawPanY: number, nextZoom = transform.zoom, nextRot = transform.rotationDeg) => {
      if (!asset) return;
      const previewRadii = computeBorderRadii(
        PREVIEW_CANVAS_SIZE,
        border.width,
        border.ringGap,
        border.style,
      );
      const clamped = clampPanNormalized(
        rawPanX,
        rawPanY,
        asset.width,
        asset.height,
        previewRadii.imageDiameter,
        nextZoom,
        nextRot,
      );
      setTransform((prev) => ({
        ...prev,
        zoom: nextZoom,
        rotationDeg: nextRot,
        panX: clamped.x,
        panY: clamped.y,
      }));
    },
    [asset, border.ringGap, border.style, border.width, transform.rotationDeg, transform.zoom],
  );

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!asset) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startPanX: transform.panX,
      startPanY: transform.panY,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !asset) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const previewRadii = computeBorderRadii(
      PREVIEW_CANVAS_SIZE,
      border.width,
      border.ringGap,
      border.style,
    );
    const displayedDiameter = rect.width * (previewRadii.imageDiameter / PREVIEW_CANVAS_SIZE);
    if (displayedDiameter <= 0) return;
    const deltaX = (e.clientX - drag.startX) / displayedDiameter;
    const deltaY = (e.clientY - drag.startY) / displayedDiameter;
    updatePan(drag.startPanX + deltaX, drag.startPanY + deltaY);
  };

  const handlePointerEnd = (e: PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const handleCanvasKeyDown = (e: KeyboardEvent<HTMLCanvasElement>) => {
    if (!asset) return;
    const step = e.shiftKey ? 0.08 : 0.03;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      updatePan(transform.panX - step, transform.panY);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      updatePan(transform.panX + step, transform.panY);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      updatePan(transform.panX, transform.panY - step);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      updatePan(transform.panX, transform.panY + step);
    }
  };

  const handleClear = () => {
    beginLoad();
    setError('');
    setExportState(null);
    setAsset((prev) => {
      disposeAsset(prev);
      return null;
    });
    setTransform(DEFAULT_TRANSFORM);
  };

  const handleResetAll = () => {
    setTransform(DEFAULT_TRANSFORM);
    setBorder(DEFAULT_BORDER);
    setBgMode('transparent');
    setBgColor('#0f172a');
    setOutputSize(512);
    setFormat('png');
    setWebpQualityPct(92);
  };

  const displayName = asset ? (asset.isSample ? ui.sampleLoaded : asset.name) : ui.dropPrompt;
  const thumbLabels: Record<number, string> = {
    128: ui.socialLarge,
    64: ui.socialMedium,
    32: ui.socialSmall,
  };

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
          <h2>{ui.transformHeading}</h2>
          <Range
            label={ui.zoom}
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.05}
            value={Number(transform.zoom.toFixed(2))}
            unit={ui.zoomUnit}
            onChange={(nextZoom) => updatePan(transform.panX, transform.panY, nextZoom, transform.rotationDeg)}
          />
          <Range
            label={ui.rotation}
            min={MIN_ROTATION}
            max={MAX_ROTATION}
            step={1}
            value={transform.rotationDeg}
            unit={ui.degreeUnit}
            onChange={(nextRot) => updatePan(transform.panX, transform.panY, transform.zoom, nextRot)}
          />
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              aria-pressed={transform.flipX}
              onClick={() => setTransform((prev) => ({ ...prev, flipX: !prev.flipX }))}
            >
              <IconFlipHorizontal size={17} aria-hidden />
              {ui.flipHorizontal}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={transform.flipY}
              onClick={() => setTransform((prev) => ({ ...prev, flipY: !prev.flipY }))}
            >
              <IconFlipVertical size={17} aria-hidden />
              {ui.flipVertical}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setTransform((prev) => ({ ...prev, panX: 0, panY: 0 }))}
            >
              <IconFocusCentered size={17} aria-hidden />
              {ui.center}
            </button>
            <button type="button" className="btn" onClick={handleResetAll}>
              <IconRestore size={17} aria-hidden />
              {common.reset}
            </button>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.borderHeading}</h2>
          <label>
            {ui.borderStyle}
            <select
              value={border.style}
              onChange={(e) =>
                setBorder((prev) => ({ ...prev, style: e.target.value as BorderStyle }))
              }
            >
              <option value="solid">{ui.borderStyleSolid}</option>
              <option value="gradient">{ui.borderStyleGradient}</option>
              <option value="ring">{ui.borderStyleRing}</option>
            </select>
          </label>

          <Range
            label={ui.borderWidth}
            min={MIN_BORDER_WIDTH}
            max={MAX_BORDER_WIDTH}
            step={1}
            value={border.width}
            unit={ui.pxUnit}
            onChange={(width) => setBorder((prev) => ({ ...prev, width }))}
          />

          {border.style === 'gradient' ? (
            <>
              <div className="pair">
                <label>
                  {ui.gradientStart}
                  <div className="row">
                    <input
                      type="color"
                      aria-label={ui.gradientStart}
                      value={border.color1}
                      onChange={(e) => setBorder((prev) => ({ ...prev, color1: e.target.value }))}
                    />
                    <code className="output" dir="ltr">
                      {border.color1.toUpperCase()}
                    </code>
                  </div>
                </label>
                <label>
                  {ui.gradientEnd}
                  <div className="row">
                    <input
                      type="color"
                      aria-label={ui.gradientEnd}
                      value={border.color2}
                      onChange={(e) => setBorder((prev) => ({ ...prev, color2: e.target.value }))}
                    />
                    <code className="output" dir="ltr">
                      {border.color2.toUpperCase()}
                    </code>
                  </div>
                </label>
              </div>
              <Range
                label={ui.gradientAngle}
                min={0}
                max={360}
                step={1}
                value={border.angleDeg}
                unit={ui.degreeUnit}
                onChange={(angleDeg) => setBorder((prev) => ({ ...prev, angleDeg }))}
              />
            </>
          ) : (
            <label>
              {ui.borderColor}
              <div className="row">
                <input
                  type="color"
                  aria-label={ui.borderColor}
                  value={border.color1}
                  onChange={(e) => setBorder((prev) => ({ ...prev, color1: e.target.value }))}
                />
                <code className="output" dir="ltr">
                  {border.color1.toUpperCase()}
                </code>
              </div>
            </label>
          )}

          {border.style === 'ring' && (
            <>
              <Range
                label={ui.ringGap}
                min={MIN_RING_GAP}
                max={MAX_RING_GAP}
                step={1}
                value={border.ringGap}
                unit={ui.pxUnit}
                onChange={(ringGap) => setBorder((prev) => ({ ...prev, ringGap }))}
              />
              <div className="pair">
                <label>
                  {ui.ringInnerMode}
                  <select
                    value={border.ringInnerMode}
                    onChange={(e) =>
                      setBorder((prev) => ({
                        ...prev,
                        ringInnerMode: e.target.value as RingInnerMode,
                      }))
                    }
                  >
                    <option value="transparent">{ui.ringInnerTransparent}</option>
                    <option value="solid">{ui.ringInnerSolid}</option>
                  </select>
                </label>
                {border.ringInnerMode === 'solid' && (
                  <label>
                    {ui.ringInnerColor}
                    <div className="row">
                      <input
                        type="color"
                        aria-label={ui.ringInnerColor}
                        value={border.ringInnerColor}
                        onChange={(e) =>
                          setBorder((prev) => ({ ...prev, ringInnerColor: e.target.value }))
                        }
                      />
                      <code className="output" dir="ltr">
                        {border.ringInnerColor.toUpperCase()}
                      </code>
                    </div>
                  </label>
                )}
              </div>
            </>
          )}

          <div className="pair">
            <label>
              {ui.backgroundMode}
              <select
                value={bgMode}
                onChange={(e) => setBgMode(e.target.value as BackgroundMode)}
              >
                <option value="transparent">{ui.backgroundTransparent}</option>
                <option value="solid">{ui.backgroundSolid}</option>
              </select>
            </label>
            {bgMode === 'solid' && (
              <label>
                {ui.backgroundColor}
                <div className="row">
                  <input
                    type="color"
                    aria-label={ui.backgroundColor}
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                  />
                  <code className="output" dir="ltr">
                    {bgColor.toUpperCase()}
                  </code>
                </div>
              </label>
            )}
          </div>
          <p className="meta">{ui.scaleNote}</p>
        </div>

        <div className="panel stack">
          <h2>{ui.exportHeading}</h2>
          <div className="pair">
            <label>
              {ui.outputSize}
              <select
                value={outputSize}
                onChange={(e) => setOutputSize(Number(e.target.value) as OutputSize)}
              >
                {OUTPUT_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {formatResolution(size)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.exportFormat}
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as ExportFormat)}
              >
                <option value="png">{ui.formatPng}</option>
                <option value="webp">{ui.formatWebp}</option>
              </select>
            </label>
          </div>
          {format === 'webp' && (
            <Range
              label={ui.webpQuality}
              min={50}
              max={100}
              step={1}
              value={webpQualityPct}
              unit={ui.percentUnit}
              onChange={setWebpQualityPct}
            />
          )}
        </div>
      </div>

      <div className="stack panel" aria-live="polite">
        <h2>{ui.previewHeading}</h2>
        {error && <p role="alert">{error}</p>}

        {asset ? (
          <>
            <div
              style={{
                ...CHECKERBOARD_STYLE,
                width: '100%',
                maxWidth: 340,
                marginInline: 'auto',
                borderRadius: 12,
                overflow: 'hidden',
                border: '1px solid var(--line, rgba(148,163,184,0.35))',
              }}
            >
              <canvas
                ref={previewRef}
                width={PREVIEW_CANVAS_SIZE}
                height={PREVIEW_CANVAS_SIZE}
                tabIndex={0}
                role="application"
                aria-label={ui.canvasAriaLabel}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerEnd}
                onPointerCancel={handlePointerEnd}
                onKeyDown={handleCanvasKeyDown}
                style={{
                  display: 'block',
                  width: '100%',
                  height: 'auto',
                  aspectRatio: '1 / 1',
                  cursor: 'grab',
                  touchAction: 'none',
                }}
              />
            </div>

            <p className="meta" style={{ textAlign: 'center' }}>
              {ui.dragHint}
            </p>

            <div className="pair">
              <div className="stat">
                <span>{ui.statResolution}</span>
                <strong>{formatResolution(outputSize)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statFileSize}</span>
                <strong>{exportState ? formatByteSize(exportState.bytes) : ui.encodingLabel}</strong>
              </div>
              <div className="stat">
                <span>{ui.statClipDiameter}</span>
                <strong>{`${Math.round(outputRadii.imageDiameter)}${ui.pxUnit}`}</strong>
              </div>
              <div className="stat">
                <span>{ui.specBorderScaled}</span>
                <strong>{`${Math.round(outputRadii.borderWidth)}${ui.pxUnit}`}</strong>
              </div>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {exportState ? (
                <a href={exportState.url} download={exportState.filename} className="btn primary">
                  <IconDownload size={18} aria-hidden />
                  {`${ui.downloadLabel} .${exportState.format}`}
                </a>
              ) : (
                <button type="button" className="btn primary" disabled>
                  <IconDownload size={18} aria-hidden />
                  {ui.encodingLabel}
                </button>
              )}
              <button type="button" className="btn" onClick={handleClear}>
                {ui.clear}
              </button>
            </div>
            {exportState && exportState.format !== format && <p role="status">{ui.webpUnsupported}</p>}

            <div className="stack">
              <h3>{ui.socialPreviewHeading}</h3>
              <p className="meta">{ui.socialHint}</p>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'space-around',
                  flexWrap: 'wrap',
                  gap: 16,
                  padding: 12,
                  borderRadius: 10,
                  ...CHECKERBOARD_STYLE,
                }}
              >
                {PREVIEW_THUMB_SIZES.map((thumbSize) => (
                  <div
                    key={thumbSize}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <canvas
                      ref={(el) => {
                        thumbRefs.current[thumbSize] = el;
                      }}
                      width={thumbSize * 2}
                      height={thumbSize * 2}
                      style={{
                        width: thumbSize,
                        height: thumbSize,
                        display: 'block',
                      }}
                    />
                    <span className="meta">{thumbLabels[thumbSize]}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="stack">
              <h3>{ui.specHeading}</h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.specMetric}</th>
                      <th>{ui.specValue}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>{ui.specSource}</td>
                      <td dir="ltr">{`${asset.width} × ${asset.height} px`}</td>
                    </tr>
                    <tr>
                      <td>{ui.specOuterRadius}</td>
                      <td dir="ltr">{`${outputRadii.outerRadius.toFixed(1)} px`}</td>
                    </tr>
                    <tr>
                      <td>{ui.specBorderScaled}</td>
                      <td dir="ltr">{`${outputRadii.borderWidth.toFixed(1)} px`}</td>
                    </tr>
                    <tr>
                      <td>{ui.specGapScaled}</td>
                      <td dir="ltr">{`${outputRadii.ringGap.toFixed(1)} px`}</td>
                    </tr>
                    <tr>
                      <td>{ui.specPhotoRadius}</td>
                      <td dir="ltr">{`${outputRadii.imageClipRadius.toFixed(1)} px`}</td>
                    </tr>
                    <tr>
                      <td>{ui.specPanLimit}</td>
                      <td dir="ltr">
                        {`±${Math.round(outputPanLimits.x)} / ±${Math.round(outputPanLimits.y)} px`}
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
