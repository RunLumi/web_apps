import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconEraser,
  IconEye,
  IconFileDownload,
  IconInfoCircle,
  IconMoon,
  IconPalette,
  IconPhoto,
  IconPhotoUp,
  IconRefresh,
  IconSparkles,
  IconSun,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  ACCEPTED_EXTENSIONS,
  ACCEPTED_MIMES,
  buildSizeFilename,
  buildStoredZip,
  buildZipFilename,
  DEFAULT_EMOTE_NAME,
  DEFAULT_OUTLINE_COLOR,
  DEFAULT_PROCESSING_OPTIONS,
  DEMO_SIZE,
  evaluateByteLimit,
  formatKbValue,
  getPlatformPack,
  isValidHexColor,
  MAX_EMOTE_NAME_LENGTH,
  MAX_OUTLINE_PX,
  MAX_PADDING_PCT,
  MAX_SHARPEN_AMOUNT,
  MAX_TOLERANCE,
  MAX_WORKING_EDGE,
  MIN_OUTLINE_PX,
  MIN_PADDING_PCT,
  MIN_SHARPEN_AMOUNT,
  MIN_TOLERANCE,
  normalizeHexColor,
  PLATFORM_PACKS,
  processEmoteForSize,
  removeEdgeBackground,
  sanitizeEmoteName,
  stripFileExtension,
  trimTransparentBorders,
  validateEmoteFileMeta,
  type Bounds,
  type FitMode,
  type LimitStatus,
  type PackId,
  type PreviewBackdrop,
  type ProcessingOptions,
  type RgbaImage,
  type ScaleMode,
} from './emote';

type RenderedOutput = {
  size: number;
  filename: string;
  dataUrl: string;
  bytes: Uint8Array;
  byteLength: number;
  limitStatus: LimitStatus;
  ratio: number;
  remainingBytes: number;
};

type SourceAsset = {
  label: string;
  width: number;
  height: number;
  image: RgbaImage;
  isDemo: boolean;
};

function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  points: number,
  outerR: number,
  innerR: number,
  cornerRound = 26,
): void {
  const verts: { x: number; y: number }[] = [];
  const step = Math.PI / points;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = i * step - Math.PI / 2;
    verts.push({
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    });
  }

  ctx.beginPath();
  for (let i = 0; i < verts.length; i++) {
    const prev = verts[(i - 1 + verts.length) % verts.length];
    const curr = verts[i];
    const next = verts[(i + 1) % verts.length];

    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const l1 = Math.hypot(v1x, v1y) || 1;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const l2 = Math.hypot(v2x, v2y) || 1;
    const dist = Math.min(cornerRound, l1 * 0.38, l2 * 0.38);

    const p1x = curr.x + (v1x / l1) * dist;
    const p1y = curr.y + (v1y / l1) * dist;
    const p2x = curr.x + (v2x / l2) * dist;
    const p2y = curr.y + (v2y / l2) * dist;

    if (i === 0) ctx.moveTo(p1x, p1y);
    else ctx.lineTo(p1x, p1y);
    ctx.quadraticCurveTo(curr.x, curr.y, p2x, p2y);
  }
  ctx.closePath();
}

function drawSparkleDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  stroke: string,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx + r * 0.18, cy - r * 0.18, cx + r, cy);
  ctx.quadraticCurveTo(cx + r * 0.18, cy + r * 0.18, cx, cy + r);
  ctx.quadraticCurveTo(cx - r * 0.18, cy + r * 0.18, cx - r, cy);
  ctx.quadraticCurveTo(cx - r * 0.18, cy - r * 0.18, cx, cy - r);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = Math.max(4, r * 0.24);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke;
  ctx.stroke();
  ctx.restore();
}

function drawMiniHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fill: string,
  stroke: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(0.24);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.35);
  ctx.bezierCurveTo(size * 0.75, -size * 0.15, size * 0.78, -size * 0.85, 0, -size * 0.36);
  ctx.bezierCurveTo(-size * 0.78, -size * 0.85, -size * 0.75, -size * 0.15, 0, size * 0.35);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke;
  ctx.stroke();
  // Specular dot
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(-size * 0.22, -size * 0.25, size * 0.11, size * 0.06, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Generates a vibrant, glossy 512x512 star mascot emote on a transparent canvas
 * with deliberate transparent border space so auto-trimming is immediately visible.
 */
function createDemoEmoteRgba(): RgbaImage {
  const size = DEMO_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { width: size, height: size, data: new Uint8ClampedArray(size * size * 4) };
  }

  const ink = '#21153A';

  ctx.save();
  ctx.translate(size * 0.5, size * 0.54);
  ctx.rotate(-0.09);

  // Soft warm ambient glow behind the star (opaque-enough inner halo)
  const backShadow = ctx.createRadialGradient(0, 10, 40, 0, 10, 165);
  backShadow.addColorStop(0, 'rgba(255, 138, 76, 0.28)');
  backShadow.addColorStop(1, 'rgba(255, 138, 76, 0)');
  ctx.fillStyle = backShadow;
  ctx.beginPath();
  ctx.arc(0, 10, 165, 0, Math.PI * 2);
  ctx.fill();

  // Outer thick sticker ink outline
  drawStarPath(ctx, 0, 0, 5, 184, 102, 28);
  ctx.lineWidth = 34;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ink;
  ctx.stroke();

  // Main star golden-amber-coral body gradient
  drawStarPath(ctx, 0, 0, 5, 184, 102, 28);
  const bodyGrad = ctx.createLinearGradient(-120, -170, 130, 160);
  bodyGrad.addColorStop(0.0, '#FFF176');
  bodyGrad.addColorStop(0.45, '#FFC107');
  bodyGrad.addColorStop(0.82, '#FF7B29');
  bodyGrad.addColorStop(1.0, '#FF4D6D');
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Inner warm bounce rim at bottom
  ctx.save();
  drawStarPath(ctx, 0, 0, 5, 184, 102, 28);
  ctx.clip();

  const lowerShade = ctx.createLinearGradient(0, 40, 0, 185);
  lowerShade.addColorStop(0, 'rgba(182, 42, 92, 0)');
  lowerShade.addColorStop(1, 'rgba(182, 42, 92, 0.34)');
  ctx.fillStyle = lowerShade;
  ctx.fillRect(-200, 40, 400, 160);

  // Glossy specular highlight on top lobe
  ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.beginPath();
  ctx.ellipse(-18, -112, 34, 14, -0.52, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-98, -28, 22, 9, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rosy kawaii cheek blushes
  ctx.fillStyle = 'rgba(255, 77, 121, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-66, 22, 22, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(66, 22, 22, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cheek highlight dashes
  ctx.strokeStyle = 'rgba(255, 236, 240, 0.9)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-74, 19);
  ctx.lineTo(-68, 25);
  ctx.moveTo(-62, 19);
  ctx.lineTo(-56, 25);
  ctx.moveTo(56, 19);
  ctx.lineTo(62, 25);
  ctx.moveTo(68, 19);
  ctx.lineTo(74, 25);
  ctx.stroke();

  // Sparkling anime eyes
  const drawEye = (ex: number, ey: number): void => {
    ctx.save();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 23, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner violet iris glow at bottom
    ctx.fillStyle = '#7C3AED';
    ctx.beginPath();
    ctx.ellipse(ex, ey + 9, 13, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Big catchlight
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(ex - 7, ey - 10, 9.5, 11, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Tiny sparkle dot
    ctx.beginPath();
    ctx.arc(ex + 9, ey + 8, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawEye(-43, -12);
  drawEye(43, -12);

  // Expressive excited eyebrows
  ctx.strokeStyle = ink;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-62, -52);
  ctx.quadraticCurveTo(-44, -66, -28, -54);
  ctx.moveTo(28, -54);
  ctx.quadraticCurveTo(44, -66, 62, -52);
  ctx.stroke();

  // Joyful open hype mouth
  ctx.beginPath();
  ctx.moveTo(-28, 22);
  ctx.quadraticCurveTo(0, 14, 28, 22);
  ctx.bezierCurveTo(31, 64, -31, 64, -28, 22);
  ctx.closePath();
  ctx.fillStyle = '#7A163A';
  ctx.fill();

  // Tongue inside mouth
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#FF5C8A';
  ctx.beginPath();
  ctx.ellipse(0, 56, 23, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.lineWidth = 9;
  ctx.strokeStyle = ink;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.restore();

  // Floating electric-cyan sparkle top-left
  drawSparkleDiamond(ctx, 116, 134, 34, '#38F9D7', ink);

  // Floating tiny gold dot bottom-left
  ctx.fillStyle = '#FFE66D';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(108, 376, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Floating magenta heart top-right
  drawMiniHeart(ctx, 396, 128, 42, '#FF4D94', ink);

  const imgData = ctx.getImageData(0, 0, size, size);
  return { width: size, height: size, data: imgData.data };
}

function loadImageToRgba(file: File): Promise<RgbaImage> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const nw = img.naturalWidth || 1;
        const nh = img.naturalHeight || 1;
        const scale = Math.min(1, MAX_WORKING_EDGE / Math.max(nw, nh));
        const w = Math.max(1, Math.round(nw * scale));
        const h = Math.max(1, Math.round(nh * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('canvas_unavailable'));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        URL.revokeObjectURL(objectUrl);
        resolve({ width: w, height: h, data });
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('decode_failed'));
    };
    img.src = objectUrl;
  });
}

function rgbaToPngBlob(img: RgbaImage): Promise<{ blob: Blob; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('canvas_unavailable'));
      return;
    }
    const clamped = new Uint8ClampedArray(img.data);
    ctx.putImageData(new ImageData(clamped, img.width, img.height), 0, 0);
    const dataUrl = canvas.toDataURL('image/png');
    canvas.toBlob((blob) => {
      if (blob) resolve({ blob, dataUrl });
      else reject(new Error('png_encode_failed'));
    }, 'image/png');
  });
}

function triggerDownload(bytes: Uint8Array, filename: string, mime: string): void {
  const bufferCopy = new Uint8Array(bytes.byteLength);
  bufferCopy.set(bytes);
  const blob = new Blob([bufferCopy], { type: mime });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(href), 20000);
}

function getBackdropStyle(backdrop: PreviewBackdrop): CSSProperties {
  if (backdrop === 'dark') {
    return { backgroundColor: '#18181b' };
  }
  if (backdrop === 'light') {
    return { backgroundColor: '#f7f7f8' };
  }
  return {
    backgroundColor: '#2a2a30',
    backgroundImage:
      'linear-gradient(45deg, rgba(255,255,255,0.12) 25%, transparent 25%),' +
      'linear-gradient(-45deg, rgba(255,255,255,0.12) 25%, transparent 25%),' +
      'linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.12) 75%),' +
      'linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.12) 75%)',
    backgroundSize: '14px 14px',
    backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0',
  };
}

function getPackLabel(packId: PackId, ui: Record<string, string>): string {
  switch (packId) {
    case 'twitch-emote':
      return ui.packTwitchEmote;
    case 'twitch-badge':
      return ui.packTwitchBadge;
    case 'discord-emote':
      return ui.packDiscordEmote;
    case 'discord-sticker':
      return ui.packDiscordSticker;
    case 'youtube-emote':
      return ui.packYouTubeEmote;
    case 'slack-kick-emoji':
      return ui.packSlackKickEmoji;
  }
}

function getStatusColor(status: LimitStatus): string {
  if (status === 'fail') return '#ef4444';
  if (status === 'warn') return '#f59e0b';
  return '#10b981';
}

function getStatusLabel(status: LimitStatus, ui: Record<string, string>): string {
  if (status === 'fail') return ui.statusFail;
  if (status === 'warn') return ui.statusWarn;
  return ui.statusPass;
}

function formatBudgetPercent(lang: AppProps['lang'], ratio: number): string {
  return formatPercent(lang, Math.min(ratio, 99.99));
}

export default function App({ lang, ui }: AppProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const renderTokenRef = useRef(0);

  const [source, setSource] = useState<SourceAsset | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [emoteNameInput, setEmoteNameInput] = useState(DEFAULT_EMOTE_NAME);
  const [packId, setPackId] = useState<PackId>('twitch-emote');
  const [options, setOptions] = useState<ProcessingOptions>(DEFAULT_PROCESSING_OPTIONS);
  const [outlineHexInput, setOutlineHexInput] = useState(DEFAULT_OUTLINE_COLOR);
  const [backdrop, setBackdrop] = useState<PreviewBackdrop>('checker');
  const [actualScale, setActualScale] = useState(false);

  const [outputs, setOutputs] = useState<RenderedOutput[]>([]);
  const [trimmedBounds, setTrimmedBounds] = useState<Bounds | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const activePack = useMemo(() => getPlatformPack(packId), [packId]);
  const sanitizedName = useMemo(() => sanitizeEmoteName(emoteNameInput), [emoteNameInput]);
  const hexValid = isValidHexColor(outlineHexInput);
  const resolvedOutlineHex = useMemo(
    () => normalizeHexColor(outlineHexInput, DEFAULT_OUTLINE_COLOR),
    [outlineHexInput],
  );

  const loadDemo = useCallback(() => {
    const img = createDemoEmoteRgba();
    setSource({
      label: DEFAULT_EMOTE_NAME,
      width: img.width,
      height: img.height,
      image: img,
      isDemo: true,
    });
    setEmoteNameInput(DEFAULT_EMOTE_NAME);
    setErrorMessage('');
  }, []);

  useEffect(() => {
    loadDemo();
  }, [loadDemo]);

  const handleReset = useCallback(() => {
    setOptions(DEFAULT_PROCESSING_OPTIONS);
    setOutlineHexInput(DEFAULT_OUTLINE_COLOR);
    setBackdrop('checker');
    setActualScale(false);
    setErrorMessage('');
  }, []);

  const updateOption = useCallback(
    <K extends keyof ProcessingOptions>(key: K, value: ProcessingOptions[K]) => {
      setOptions((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const handleFile = useCallback(
    async (file: File | null) => {
      if (!file) return;
      setErrorMessage('');
      const check = validateEmoteFileMeta(file.name, file.type, file.size);
      if (!check.ok) {
        if (check.error === 'empty') setErrorMessage(ui.errorFileEmpty);
        else if (check.error === 'too_large') setErrorMessage(ui.errorFileTooLarge);
        else setErrorMessage(ui.errorFileType);
        return;
      }
      try {
        const rgba = await loadImageToRgba(file);
        const cleanBase = sanitizeEmoteName(stripFileExtension(file.name));
        setSource({
          label: file.name,
          width: rgba.width,
          height: rgba.height,
          image: rgba,
          isDemo: false,
        });
        setEmoteNameInput(cleanBase);
      } catch {
        setErrorMessage(ui.errorFileDecode);
      }
    },
    [ui.errorFileDecode, ui.errorFileEmpty, ui.errorFileTooLarge, ui.errorFileType],
  );

  // Run pure TS pixel pipeline + encode real PNG bytes whenever inputs change
  useEffect(() => {
    if (!source) return;
    const token = ++renderTokenRef.current;
    setIsProcessing(true);

    const effectiveOpts: ProcessingOptions = {
      ...options,
      outlineColor: resolvedOutlineHex,
    };

    const timer = window.setTimeout(async () => {
      try {
        let prepared = source.image;
        if (effectiveOpts.removeBg) {
          prepared = removeEdgeBackground(prepared, effectiveOpts.bgTolerance);
        }

        let nextBounds: Bounds | null = null;
        if (effectiveOpts.autoTrim) {
          const trimResult = trimTransparentBorders(prepared);
          prepared = trimResult.image;
          nextBounds = trimResult.bounds;
        }

        const renderedList: RenderedOutput[] = [];
        for (const size of activePack.sizes) {
          const { image } = processEmoteForSize(prepared, size, effectiveOpts);
          const { blob, dataUrl } = await rgbaToPngBlob(image);
          const bytes = new Uint8Array(await blob.arrayBuffer());
          const evalResult = evaluateByteLimit(bytes.byteLength, activePack.maxBytes);
          renderedList.push({
            size,
            filename: buildSizeFilename(sanitizedName, size),
            dataUrl,
            bytes,
            byteLength: bytes.byteLength,
            limitStatus: evalResult.status,
            ratio: evalResult.ratio,
            remainingBytes: evalResult.remainingBytes,
          });
        }

        if (token !== renderTokenRef.current) return;
        setTrimmedBounds(nextBounds);
        setOutputs(renderedList);
        setErrorMessage('');
      } catch {
        if (token !== renderTokenRef.current) return;
        setErrorMessage(ui.errorExportFailed);
      } finally {
        if (token === renderTokenRef.current) {
          setIsProcessing(false);
        }
      }
    }, 45);

    return () => {
      window.clearTimeout(timer);
    };
  }, [source, activePack, options, resolvedOutlineHex, sanitizedName, ui.errorExportFailed]);

  const zipBytes = useMemo(() => {
    if (outputs.length === 0) return null;
    return buildStoredZip(
      outputs.map((item) => ({
        name: item.filename,
        data: item.bytes,
      })),
    );
  }, [outputs]);

  const zipFilename = useMemo(
    () => buildZipFilename(sanitizedName, activePack.id),
    [sanitizedName, activePack.id],
  );

  const handleDownloadZip = useCallback(() => {
    if (!zipBytes) return;
    triggerDownload(zipBytes, zipFilename, 'application/zip');
  }, [zipBytes, zipFilename]);

  const handleDownloadSingle = useCallback((item: RenderedOutput) => {
    triggerDownload(item.bytes, item.filename, 'image/png');
  }, []);

  const primaryPreview = outputs[0] ?? null;
  const chatPreviewOutput = useMemo(() => {
    if (outputs.length === 0) return null;
    // Pick the size closest to chat display size for authentic sharpness checking
    const exact = outputs.find((o) => o.size === activePack.chatDisplayPx);
    if (exact) return exact;
    return outputs[0];
  }, [outputs, activePack.chatDisplayPx]);

  const overallStatus: LimitStatus = useMemo(() => {
    if (outputs.some((o) => o.limitStatus === 'fail')) return 'fail';
    if (outputs.some((o) => o.limitStatus === 'warn')) return 'warn';
    return 'pass';
  }, [outputs]);

  const fitOptions: readonly { value: FitMode; label: string }[] = [
    { value: 'contain', label: ui.fitContain },
    { value: 'cover', label: ui.fitCover },
    { value: 'pad-bottom', label: ui.fitPadBottom },
  ];

  const scaleOptions: readonly { value: ScaleMode; label: string }[] = [
    { value: 'smooth', label: ui.scaleSmooth },
    { value: 'pixel', label: ui.scalePixel },
  ];

  const backdropOptions: readonly { value: PreviewBackdrop; label: string }[] = [
    { value: 'checker', label: ui.backdropChecker },
    { value: 'dark', label: ui.backdropDark },
    { value: 'light', label: ui.backdropLight },
  ];

  return (
    <div className="split">
      {/* Left column: Source, Platform Packs & Processing Pipeline */}
      <div className="stack">
        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 className="row" style={{ margin: 0, alignItems: 'center', gap: '0.45rem', fontSize: '1rem' }}>
              <IconPhotoUp size={18} aria-hidden />
              {ui.sourceHeading}
            </h2>
            {source?.isDemo && (
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.demoBadge}
              </span>
            )}
          </div>

          <div
            role="button"
            tabIndex={0}
            aria-label={ui.dropPrompt}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer.files?.[0] ?? null;
              void handleFile(f);
            }}
            style={{
              border: `2px dashed ${dragOver ? 'var(--accent, #7c3aed)' : 'var(--border, rgba(128,128,128,0.35))'}`,
              borderRadius: '0.75rem',
              padding: '1rem',
              textAlign: 'center',
              cursor: 'pointer',
              background: dragOver ? 'rgba(124, 58, 237, 0.08)' : 'transparent',
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={[...ACCEPTED_MIMES, ...ACCEPTED_EXTENSIONS].join(',')}
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                void handleFile(f);
                e.target.value = '';
              }}
            />
            <div className="stack" style={{ gap: '0.4rem', alignItems: 'center' }}>
              <IconUpload size={22} aria-hidden />
              <span>{ui.dropPrompt}</span>
              <span className="meta">{ui.sourceHint}</span>
            </div>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={16} aria-hidden />
              {ui.uploadButton}
            </button>
            <button type="button" className="btn" onClick={loadDemo}>
              <IconSparkles size={16} aria-hidden />
              {ui.loadDemoButton}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetButton}
            </button>
          </div>

          <label className="stack" style={{ gap: '0.3rem' }}>
            <span className="meta">{ui.emoteNameLabel}</span>
            <input
              type="text"
              dir="ltr"
              maxLength={MAX_EMOTE_NAME_LENGTH}
              value={emoteNameInput}
              placeholder={ui.emoteNamePlaceholder}
              onChange={(e) => setEmoteNameInput(e.target.value)}
            />
            <span className="meta">
              {ui.emoteNameHint}: <code className="output" dir="ltr">{sanitizedName}</code>
            </span>
          </label>

          {errorMessage && (
            <div
              role="alert"
              className="row"
              style={{
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.6rem 0.75rem',
                borderRadius: '0.5rem',
                background: 'rgba(239, 68, 68, 0.12)',
                color: '#dc2626',
              }}
            >
              <IconAlertTriangle size={16} aria-hidden />
              <span>{errorMessage}</span>
            </div>
          )}
        </section>

        {/* Platform Size Pack Selector */}
        <section className="panel stack">
          <h2 className="row" style={{ margin: 0, alignItems: 'center', gap: '0.45rem', fontSize: '1rem' }}>
            <IconPhoto size={18} aria-hidden />
            {ui.packHeading}
          </h2>
          <div className="pair" style={{ gap: '0.5rem' }}>
            {PLATFORM_PACKS.map((pack) => {
              const selected = pack.id === packId;
              return (
                <button
                  key={pack.id}
                  type="button"
                  className={selected ? 'btn primary' : 'btn'}
                  aria-pressed={selected}
                  onClick={() => setPackId(pack.id)}
                  style={{
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    textAlign: 'start',
                    gap: '0.15rem',
                    padding: '0.6rem 0.75rem',
                  }}
                >
                  <span style={{ fontWeight: 600 }}>{getPackLabel(pack.id, ui)}</span>
                  <span
                    dir="ltr"
                    style={{
                      fontSize: '0.78rem',
                      opacity: selected ? 0.92 : 0.75,
                    }}
                  >
                    {pack.sizes.join('/')} {ui.packPxUnit} · {ui.packMaxPrefix} {pack.limitLabelKb}{' '}
                    {ui.packKbUnit}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Processing Pipeline Controls */}
        <section className="panel stack">
          <h2 className="row" style={{ margin: 0, alignItems: 'center', gap: '0.45rem', fontSize: '1rem' }}>
            <IconAdjustments size={18} aria-hidden />
            {ui.controlsHeading}
          </h2>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.fitModeLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {fitOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={options.fitMode === opt.value ? 'btn primary' : 'btn'}
                  aria-pressed={options.fitMode === opt.value}
                  onClick={() => updateOption('fitMode', opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.scaleModeLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {scaleOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={options.scaleMode === opt.value ? 'btn primary' : 'btn'}
                  aria-pressed={options.scaleMode === opt.value}
                  onClick={() => updateOption('scaleMode', opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label className="row" style={{ alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={options.autoTrim}
              onChange={(e) => updateOption('autoTrim', e.target.checked)}
            />
            <span>{ui.autoTrimLabel}</span>
          </label>

          <Range
            label={ui.paddingLabel}
            value={options.paddingPct}
            min={MIN_PADDING_PCT}
            max={MAX_PADDING_PCT}
            unit={ui.percentUnit}
            onChange={(val) => updateOption('paddingPct', val)}
          />

          <div
            style={{
              borderTop: '1px solid var(--border, rgba(128,128,128,0.22))',
              paddingTop: '0.75rem',
            }}
            className="stack"
          >
            <label className="row" style={{ alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={options.removeBg}
                onChange={(e) => updateOption('removeBg', e.target.checked)}
              />
              <IconEraser size={16} aria-hidden />
              <span>{ui.removeBgLabel}</span>
            </label>
            <span className="meta">{ui.removeBgHint}</span>
            {options.removeBg && (
              <Range
                label={ui.bgToleranceLabel}
                value={options.bgTolerance}
                min={MIN_TOLERANCE}
                max={MAX_TOLERANCE}
                onChange={(val) => updateOption('bgTolerance', val)}
              />
            )}
          </div>

          <div
            style={{
              borderTop: '1px solid var(--border, rgba(128,128,128,0.22))',
              paddingTop: '0.75rem',
            }}
            className="stack"
          >
            <label className="row" style={{ alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={options.outlineEnabled}
                onChange={(e) => updateOption('outlineEnabled', e.target.checked)}
              />
              <IconPalette size={16} aria-hidden />
              <span>{ui.outlineLabel}</span>
            </label>

            {options.outlineEnabled && (
              <div className="stack" style={{ gap: '0.6rem' }}>
                <Range
                  label={ui.outlineWidthLabel}
                  value={options.outlinePx}
                  min={MIN_OUTLINE_PX}
                  max={MAX_OUTLINE_PX}
                  unit={` ${ui.packPxUnit}`}
                  onChange={(val) => updateOption('outlinePx', val)}
                />
                <div className="stack" style={{ gap: '0.35rem' }}>
                  <span className="meta">{ui.outlineColorLabel}</span>
                  <div
                    className="actions"
                    role="group"
                    aria-label={ui.outlineColorLabel}
                    style={{ flexWrap: 'wrap', alignItems: 'center' }}
                  >
                    <button
                      type="button"
                      className={resolvedOutlineHex === '#FFFFFF' ? 'btn primary' : 'btn'}
                      onClick={() => setOutlineHexInput('#FFFFFF')}
                    >
                      {ui.outlineWhite}
                    </button>
                    <button
                      type="button"
                      className={resolvedOutlineHex === '#000000' ? 'btn primary' : 'btn'}
                      onClick={() => setOutlineHexInput('#000000')}
                    >
                      {ui.outlineBlack}
                    </button>
                    <input
                      type="color"
                      aria-label={ui.outlineColorLabel}
                      value={resolvedOutlineHex}
                      onChange={(e) => setOutlineHexInput(e.target.value.toUpperCase())}
                      style={{ width: '2.5rem', height: '2.1rem', padding: '0.1rem', cursor: 'pointer' }}
                    />
                    <input
                      type="text"
                      dir="ltr"
                      aria-label={ui.outlineColorLabel}
                      aria-invalid={!hexValid}
                      value={outlineHexInput}
                      placeholder={ui.outlineCustomPlaceholder}
                      onChange={(e) => setOutlineHexInput(e.target.value)}
                      style={{ width: '6.5rem' }}
                    />
                  </div>
                  {!hexValid && (
                    <span role="alert" className="meta" style={{ color: '#dc2626' }}>
                      {ui.hexInvalidError}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          <div
            style={{
              borderTop: '1px solid var(--border, rgba(128,128,128,0.22))',
              paddingTop: '0.75rem',
            }}
            className="stack"
          >
            <label className="row" style={{ alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={options.sharpenEnabled}
                onChange={(e) => updateOption('sharpenEnabled', e.target.checked)}
              />
              <IconSparkles size={16} aria-hidden />
              <span>{ui.sharpenLabel}</span>
            </label>
            {options.sharpenEnabled && (
              <Range
                label={ui.sharpenStrengthLabel}
                value={options.sharpenAmount}
                min={MIN_SHARPEN_AMOUNT}
                max={MAX_SHARPEN_AMOUNT}
                unit={ui.percentUnit}
                onChange={(val) => updateOption('sharpenAmount', val)}
              />
            )}
          </div>
        </section>
      </div>

      {/* Right column: Stats, Exported Sizes Grid, Live Chat Mockups & Specs Table */}
      <div className="stack">
        {/* Hero stats */}
        <section className="panel stack">
          <div className="pair" style={{ gap: '0.75rem' }}>
            <div className="stat">
              <span className="meta">{ui.statsPack}</span>
              <strong>{getPackLabel(activePack.id, ui)}</strong>
              <span className="meta" dir="ltr">
                {activePack.sizes.join(' / ')} {ui.packPxUnit}
              </span>
            </div>
            <div className="stat">
              <span className="meta">{ui.statsSource}</span>
              <strong dir="ltr">
                {source ? `${source.width}×${source.height}` : '—'}
              </strong>
              <span className="meta">
                {trimmedBounds
                  ? `${ui.statsTrimmed}: ${trimmedBounds.width}×${trimmedBounds.height}`
                  : ui.statsUntrimmed}
              </span>
            </div>
            <div className="stat">
              <span className="meta">{ui.statsZipTotal}</span>
              <strong dir="ltr">
                {zipBytes ? `${formatKbValue(zipBytes.byteLength)} ${ui.packKbUnit}` : '—'}
              </strong>
              <span className="meta" style={{ color: getStatusColor(overallStatus), fontWeight: 600 }}>
                {getStatusLabel(overallStatus, ui)}
              </span>
            </div>
          </div>

          <div
            className="row"
            style={{
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <span className="meta" aria-live="polite">
              {isProcessing ? ui.processingStatus : ui.readyStatus}
            </span>
            <button
              type="button"
              className="btn primary"
              disabled={!zipBytes || isProcessing}
              onClick={handleDownloadZip}
            >
              <IconFileDownload size={18} aria-hidden />
              {ui.downloadZipButton}
            </button>
          </div>
        </section>

        {/* Exported Sizes Grid */}
        <section className="panel stack">
          <div
            className="row"
            style={{
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <h2 className="row" style={{ margin: 0, alignItems: 'center', gap: '0.45rem', fontSize: '1rem' }}>
              <IconEye size={18} aria-hidden />
              {ui.sizesHeading}
            </h2>
            <div
              className="actions"
              role="group"
              aria-label={ui.backdropLabel}
              style={{ flexWrap: 'wrap', alignItems: 'center' }}
            >
              {backdropOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={backdrop === opt.value ? 'btn primary' : 'btn'}
                  aria-pressed={backdrop === opt.value}
                  onClick={() => setBackdrop(opt.value)}
                >
                  {opt.value === 'dark' && <IconMoon size={14} aria-hidden />}
                  {opt.value === 'light' && <IconSun size={14} aria-hidden />}
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label className="row" style={{ alignItems: 'center', gap: '0.45rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={actualScale}
              onChange={(e) => setActualScale(e.target.checked)}
            />
            <span className="meta">{ui.actualScaleToggle}</span>
          </label>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '0.75rem',
            }}
          >
            {outputs.map((item) => {
              const displayPx = actualScale
                ? item.size
                : Math.min(128, Math.max(56, item.size));
              const badgeColor = getStatusColor(item.limitStatus);
              const StatusIcon =
                item.limitStatus === 'fail'
                  ? IconX
                  : item.limitStatus === 'warn'
                    ? IconAlertTriangle
                    : IconCheck;

              return (
                <div
                  key={item.size}
                  className="stack"
                  style={{
                    border: '1px solid var(--border, rgba(128,128,128,0.28))',
                    borderRadius: '0.75rem',
                    padding: '0.75rem',
                    gap: '0.5rem',
                  }}
                >
                  <div
                    style={{
                      ...getBackdropStyle(backdrop),
                      borderRadius: '0.5rem',
                      minHeight: '148px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '0.5rem',
                    }}
                  >
                    <img
                      src={item.dataUrl}
                      alt={`${item.size}×${item.size} ${ui.packPxUnit}`}
                      width={displayPx}
                      height={displayPx}
                      style={{
                        width: `${displayPx}px`,
                        height: `${displayPx}px`,
                        objectFit: 'contain',
                        imageRendering: options.scaleMode === 'pixel' ? 'pixelated' : 'auto',
                      }}
                    />
                  </div>

                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong dir="ltr">
                      {item.size}×{item.size} {ui.packPxUnit}
                    </strong>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.2rem',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        color: badgeColor,
                      }}
                    >
                      <StatusIcon size={14} aria-hidden />
                      {getStatusLabel(item.limitStatus, ui)}
                    </span>
                  </div>

                  <span className="meta" dir="ltr">
                    {ui.limitPrefix}: {formatKbValue(item.byteLength)} {ui.packKbUnit} {ui.ofLabel}{' '}
                    {activePack.limitLabelKb} {ui.packKbUnit} (
                    {formatBudgetPercent(lang, item.ratio)})
                  </span>
                  <span
                    className="meta"
                    dir="ltr"
                    style={{
                      fontSize: '0.75rem',
                      color: item.remainingBytes < 0 ? '#ef4444' : undefined,
                    }}
                  >
                    {item.remainingBytes < 0
                      ? `${ui.overLimitBy} ${formatKbValue(-item.remainingBytes)} ${ui.packKbUnit}`
                      : `${ui.remainingLabel}: ${formatKbValue(item.remainingBytes)} ${ui.packKbUnit}`}
                  </span>

                  <button
                    type="button"
                    className="btn"
                    onClick={() => handleDownloadSingle(item)}
                  >
                    <IconDownload size={15} aria-hidden />
                    {ui.downloadPngButton} {item.size}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Authentic Live Chat Readability Preview */}
        {chatPreviewOutput && (
          <section className="panel stack">
            <div className="stack" style={{ gap: '0.2rem' }}>
              <h2 style={{ margin: 0, fontSize: '1rem' }}>{ui.chatHeading}</h2>
              <p className="meta" style={{ margin: 0 }}>
                {ui.chatSubtitle}
              </p>
            </div>

            <div className="stack" style={{ gap: '0.75rem' }}>
              {/* Twitch Dark */}
              <div
                style={{
                  background: '#18181b',
                  color: '#efeff1',
                  borderRadius: '0.65rem',
                  padding: '0.85rem 1rem',
                  border: '1px solid #2f2f35',
                  fontFamily: 'system-ui, -apple-system, sans-serif',
                  fontSize: '0.9rem',
                  lineHeight: 1.55,
                }}
              >
                <div
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    color: '#adadb8',
                    marginBottom: '0.45rem',
                    textTransform: 'uppercase',
                  }}
                >
                  {ui.chatTwitchDark}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div>
                    {activePack.isBadge && (
                      <img
                        src={chatPreviewOutput.dataUrl}
                        alt={ui.chatBadgeRole}
                        width={18}
                        height={18}
                        style={{
                          width: '18px',
                          height: '18px',
                          verticalAlign: 'middle',
                          marginInlineEnd: '0.35rem',
                          imageRendering: options.scaleMode === 'pixel' ? 'pixelated' : 'auto',
                        }}
                      />
                    )}
                    <strong style={{ color: '#9146ff' }}>{ui.chatUser1}</strong>:{' '}
                    <span>{ui.chatMsgTwitchDark1} </span>
                    {!activePack.isBadge && !activePack.isSticker && (
                      <img
                        src={chatPreviewOutput.dataUrl}
                        alt={sanitizedName}
                        width={28}
                        height={28}
                        style={{
                          width: '28px',
                          height: '28px',
                          verticalAlign: 'middle',
                          marginInline: '0.15rem',
                          imageRendering: options.scaleMode === 'pixel' ? 'pixelated' : 'auto',
                        }}
                      />
                    )}
                  </div>
                  <div>
                    <span
                      style={{
                        display: 'inline-block',
                        background: '#9146ff',
                        color: '#ffffff',
                        fontSize: '0.62rem',
                        fontWeight: 700,
                        padding: '0 0.3rem',
                        borderRadius: '0.2rem',
                        marginInlineEnd: '0.35rem',
                        verticalAlign: 'middle',
                      }}
                    >
                      {ui.chatBadgeRole}
                    </span>
                    <strong style={{ color: '#00c7ac' }}>{ui.chatUser2}</strong>:{' '}
                    <span>{ui.chatMsgTwitchDark2} </span>
                    {activePack.isBadge ? (
                      <img
                        src={chatPreviewOutput.dataUrl}
                        alt={ui.chatBadgeRole}
                        width={18}
                        height={18}
                        style={{
                          width: '18px',
                          height: '18px',
                          verticalAlign: 'middle',
                          marginInline: '0.15rem',
                          imageRendering: options.scaleMode === 'pixel' ? 'pixelated' : 'auto',
                        }}
                      />
                    ) : (
                      <>
                        <img
                          src={chatPreviewOutput.dataUrl}
                          alt={sanitizedName}
                          width={activePack.isSticker ? 48 : 28}
                          height={activePack.isSticker ? 48 : 28}
                          style={{
                            width: activePack.isSticker ? '48px' : '28px',
                            height: activePack.isSticker ? '48px' : '28px',
                            verticalAlign: 'middle',
                            marginInline: '0.15rem',
                            imageRendering: options.scaleMode === 'pixel' ? 'pixelated' : 'auto',
                          }}
                        />
                        <img
                          src={chatPreviewOutput.dataUrl}
                          alt={sanitizedName}
                          width={activePack.isSticker ? 48 : 28}
                          height={activePack.isSticker ? 48 : 28}
                          style={{
                            width: activePack.isSticker ? '48px' : '28px',
                            height: activePack.isSticker ? '48px' : '28px',
                            verticalAlign: 'middle',
                            marginInline: '0.15rem',
                            imageRendering: options.scaleMode === 'pixel' ? 'pixelated' : 'auto',
                          }}
                        />
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Twitch Light */}
              <div
                style={{
                  background: '#f7f7f8',
                  color: '#1f1f23',
                  borderRadius: '0.65rem',
                  padding: '0.85rem 1rem',
                  border: '1px solid #dcdcde',
                  fontFamily: 'system-ui, -apple-system, sans-serif',
                  fontSize: '0.9rem',
                  lineHeight: 1.55,
                }}
              >
                <div
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    color: '#53535f',
                    marginBottom: '0.45rem',
                    textTransform: 'uppercase',
                  }}
                >
                  {ui.chatTwitchLight}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div>
                    {activePack.isBadge && (
                      <img
                        src={chatPreviewOutput.dataUrl}
                        alt={ui.chatBadgeRole}
                        width={18}
                        height={18}
                        style={{
                          width: '18px',
                          height: '18px',
                          verticalAlign: 'middle',
                          marginInlineEnd: '0.35rem',
                          imageRendering: options.scaleMode === 'pixel' ? 'pixelated' : 'auto',
                        }}
                      />
                    )}
                    <strong style={{ color: '#772ce8' }}>{ui.chatUser3}</strong>:{' '}
                    <span>{ui.chatMsgTwitchLight1} </span>
                    {!activePack.isBadge && (
                      <img
                        src={chatPreviewOutput.dataUrl}
                        alt={sanitizedName}
                        width={activePack.isSticker ? 48 : 28}
                        height={activePack.isSticker ? 48 : 28}
                        style={{
                          width: activePack.isSticker ? '48px' : '28px',
                          height: activePack.isSticker ? '48px' : '28px',
                          verticalAlign: 'middle',
                          marginInline: '0.15rem',
                          imageRendering: options.scaleMode === 'pixel' ? 'pixelated' : 'auto',
                        }}
                      />
                    )}
                  </div>
                  <div>
                    <strong style={{ color: '#c2255c' }}>{ui.chatUser2}</strong>:{' '}
                    <span>{ui.chatMsgTwitchLight2} </span>
                    <img
                      src={chatPreviewOutput.dataUrl}
                      alt={sanitizedName}
                      width={activePack.isBadge ? 18 : activePack.isSticker ? 48 : 28}
                      height={activePack.isBadge ? 18 : activePack.isSticker ? 48 : 28}
                      style={{
                        width: activePack.isBadge ? '18px' : activePack.isSticker ? '48px' : '28px',
                        height: activePack.isBadge ? '18px' : activePack.isSticker ? '48px' : '28px',
                        verticalAlign: 'middle',
                        marginInline: '0.15rem',
                        imageRendering: options.scaleMode === 'pixel' ? 'pixelated' : 'auto',
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Discord Dark */}
              <div
                style={{
                  background: '#313338',
                  color: '#dbdee1',
                  borderRadius: '0.65rem',
                  padding: '0.85rem 1rem',
                  border: '1px solid #3f4147',
                  fontFamily: 'system-ui, -apple-system, sans-serif',
                  fontSize: '0.9rem',
                  lineHeight: 1.5,
                }}
              >
                <div
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    color: '#949ba4',
                    marginBottom: '0.5rem',
                    textTransform: 'uppercase',
                  }}
                >
                  {ui.chatDiscordDark}
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                  <div
                    aria-hidden
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      flexShrink: 0,
                      background: 'linear-gradient(135deg, #5865f2, #eb459e)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                    }}
                  >
                    {ui.chatUser1.slice(0, 1)}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <strong style={{ color: '#f2f3f5' }}>{ui.chatUser1}</strong>
                      <span dir="ltr" style={{ fontSize: '0.72rem', color: '#949ba4' }}>
                        {ui.chatTimestamp}
                      </span>
                    </div>
                    <div style={{ marginTop: '0.2rem' }}>
                      <span>{ui.chatMsgDiscord1} </span>
                      {!activePack.isSticker && (
                        <img
                          src={chatPreviewOutput.dataUrl}
                          alt={sanitizedName}
                          width={activePack.isBadge ? 18 : 32}
                          height={activePack.isBadge ? 18 : 32}
                          style={{
                            width: activePack.isBadge ? '18px' : '32px',
                            height: activePack.isBadge ? '18px' : '32px',
                            verticalAlign: 'middle',
                            marginInline: '0.2rem',
                            imageRendering: options.scaleMode === 'pixel' ? 'pixelated' : 'auto',
                          }}
                        />
                      )}
                      <span> {ui.chatMsgDiscord2}</span>
                    </div>
                    {activePack.isSticker && primaryPreview && (
                      <div style={{ marginTop: '0.5rem' }}>
                        <img
                          src={primaryPreview.dataUrl}
                          alt={sanitizedName}
                          width={96}
                          height={96}
                          style={{
                            width: '96px',
                            height: '96px',
                            objectFit: 'contain',
                            imageRendering: options.scaleMode === 'pixel' ? 'pixelated' : 'auto',
                          }}
                        />
                        <div style={{ fontSize: '0.72rem', color: '#949ba4', marginTop: '0.2rem' }}>
                          {ui.chatDiscordStickerNote}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Output Specifications Table */}
        <section className="panel stack">
          <h2 style={{ margin: 0, fontSize: '1rem' }}>{ui.tableHeading}</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colSize}</th>
                  <th>{ui.colPngBytes}</th>
                  <th>{ui.colLimit}</th>
                  <th>{ui.colUsage}</th>
                  <th>{ui.colStatus}</th>
                  <th>{ui.colFilename}</th>
                </tr>
              </thead>
              <tbody>
                {outputs.map((item) => (
                  <tr key={item.size}>
                    <td dir="ltr">
                      <strong>
                        {item.size}×{item.size}
                      </strong>
                    </td>
                    <td dir="ltr">
                      {formatKbValue(item.byteLength)} {ui.packKbUnit}
                    </td>
                    <td dir="ltr">
                      {activePack.limitLabelKb} {ui.packKbUnit}
                    </td>
                    <td dir="ltr">{formatBudgetPercent(lang, item.ratio)}</td>
                    <td style={{ color: getStatusColor(item.limitStatus), fontWeight: 600 }}>
                      {getStatusLabel(item.limitStatus, ui)}
                    </td>
                    <td>
                      <code className="output" dir="ltr">
                        {item.filename}
                      </code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="meta row" style={{ margin: 0, alignItems: 'center', gap: '0.4rem' }}>
            <IconInfoCircle size={15} aria-hidden />
            <span>{ui.localPrivacyNote}</span>
          </p>
        </section>
      </div>
    </div>
  );
}
