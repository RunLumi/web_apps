import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconEye,
  IconFlipHorizontal,
  IconInfoCircle,
  IconPhoto,
  IconPhotoUp,
  IconPrinter,
  IconRefresh,
  IconRotate2,
  IconRotateClockwise2,
  IconScissors,
  IconX,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  ACCEPTED_MIME_TYPES,
  buildSheetFilename,
  buildSingleFilename,
  clamp,
  computeCropDrawParams,
  computePrintSheetLayout,
  DEFAULT_CUSTOM_DIMENSIONS,
  DEFAULT_HEAD_GUIDE,
  DEFAULT_TRANSFORM,
  DOCUMENT_PRESETS,
  DPI_OPTIONS,
  evaluateCompliance,
  EXPORT_FORMATS,
  formatByteSize,
  formatDimensionPair,
  formatPct,
  getCanvasMimeType,
  getPresetById,
  getSheetById,
  idealHeadGuideForPreset,
  interpolateTemplate,
  MAX_BRIGHTNESS,
  MAX_CONTRAST,
  MAX_CUSTOM_MM,
  MAX_CUSTOM_PX,
  MAX_GAP_MM,
  MAX_MARGIN_MM,
  MAX_ROTATION,
  MAX_ZOOM,
  MIN_BRIGHTNESS,
  MIN_CONTRAST,
  MIN_CUSTOM_MM,
  MIN_CUSTOM_PX,
  MIN_GAP_MM,
  MIN_MARGIN_MM,
  MIN_ROTATION,
  MIN_ZOOM,
  resolvePhotoSize,
  SHEET_PRESETS,
  validateCustomDimensions,
  validateImageDimensions,
  validateImageFileMeta,
  type ComplianceStatus,
  type CropTransform,
  type CustomDimensions,
  type CustomUnit,
  type DpiOption,
  type ExportFormat,
  type HeadGuide,
  type PresetId,
  type PresetSpec,
  type RangeCheckStatus,
  type SheetId,
  type SheetLayout,
} from './passport';

type SourceAsset = {
  source: CanvasImageSource;
  width: number;
  height: number;
  name: string;
  isSample: boolean;
  bitmap?: ImageBitmap;
};

type LastExportInfo = {
  kind: 'single' | 'sheet';
  bytes: number;
  filename: string;
};

const MAX_CROP_PREVIEW_PX = 480;
const MAX_SHEET_PREVIEW_PX = 900;

function createStudioSamplePortrait(): HTMLCanvasElement {
  const w = 1000;
  const h = 1000;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Crisp studio off-white background (official compliant light backdrop)
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 120, w * 0.5, h * 0.48, 720);
  bg.addColorStop(0, '#FFFFFF');
  bg.addColorStop(0.7, '#F8FAFC');
  bg.addColorStop(1, '#EEF2F6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Dark charcoal blazer shoulders (natural ID photo framing)
  const suit = ctx.createLinearGradient(140, 760, 860, 1000);
  suit.addColorStop(0, '#1E293B');
  suit.addColorStop(0.5, '#273449');
  suit.addColorStop(1, '#111827');
  ctx.fillStyle = suit;
  ctx.beginPath();
  ctx.moveTo(60, 1000);
  ctx.quadraticCurveTo(95, 835, 365, 790);
  ctx.lineTo(635, 790);
  ctx.quadraticCurveTo(905, 835, 940, 1000);
  ctx.closePath();
  ctx.fill();

  // Crisp white shirt V-neck & subtle lapels
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.moveTo(410, 790);
  ctx.lineTo(500, 965);
  ctx.lineTo(590, 790);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(395, 792);
  ctx.lineTo(488, 972);
  ctx.moveTo(605, 792);
  ctx.lineTo(512, 972);
  ctx.stroke();

  // Collar flaps
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(432, 745);
  ctx.lineTo(500, 832);
  ctx.lineTo(405, 845);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(568, 745);
  ctx.lineTo(500, 832);
  ctx.lineTo(595, 845);
  ctx.closePath();
  ctx.fill();

  // Neck with soft jaw shadow
  ctx.fillStyle = '#DFC0AA';
  ctx.beginPath();
  ctx.moveTo(426, 650);
  ctx.lineTo(418, 822);
  ctx.quadraticCurveTo(500, 868, 582, 822);
  ctx.lineTo(574, 650);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(120, 72, 48, 0.16)';
  ctx.beginPath();
  ctx.ellipse(500, 712, 82, 48, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle ears
  ctx.fillStyle = '#E5C5AE';
  ctx.beginPath();
  ctx.ellipse(314, 466, 26, 54, -0.06, 0, Math.PI * 2);
  ctx.ellipse(686, 466, 26, 54, 0.06, 0, Math.PI * 2);
  ctx.fill();

  // Outer hair mass (crown positioned cleanly at y = 140 => 14.0%)
  const hairGrad = ctx.createLinearGradient(300, 140, 700, 460);
  hairGrad.addColorStop(0, '#334155');
  hairGrad.addColorStop(0.5, '#1E293B');
  hairGrad.addColorStop(1, '#0F172A');
  ctx.fillStyle = hairGrad;
  ctx.beginPath();
  ctx.moveTo(314, 445);
  ctx.bezierCurveTo(286, 275, 360, 140, 500, 140);
  ctx.bezierCurveTo(640, 140, 714, 275, 686, 445);
  ctx.quadraticCurveTo(676, 392, 654, 340);
  ctx.quadraticCurveTo(598, 252, 500, 248);
  ctx.quadraticCurveTo(402, 252, 346, 340);
  ctx.quadraticCurveTo(324, 392, 314, 445);
  ctx.closePath();
  ctx.fill();

  // Face oval: chin at y = 740 (74.0% from top => exact 60.0% head height!)
  const skinGrad = ctx.createRadialGradient(485, 425, 40, 500, 490, 265);
  skinGrad.addColorStop(0, '#F6DEC9');
  skinGrad.addColorStop(0.62, '#ECCBB2');
  skinGrad.addColorStop(1, '#DDB396');
  ctx.fillStyle = skinGrad;
  ctx.beginPath();
  ctx.moveTo(320, 425);
  ctx.bezierCurveTo(314, 590, 386, 740, 500, 740);
  ctx.bezierCurveTo(614, 740, 686, 590, 680, 425);
  ctx.bezierCurveTo(678, 286, 610, 212, 500, 212);
  ctx.bezierCurveTo(390, 212, 322, 286, 320, 425);
  ctx.closePath();
  ctx.fill();

  // Hair front contour (keeps forehead clearly visible)
  ctx.fillStyle = hairGrad;
  ctx.beginPath();
  ctx.moveTo(322, 378);
  ctx.bezierCurveTo(332, 232, 412, 140, 500, 140);
  ctx.bezierCurveTo(588, 140, 668, 232, 678, 378);
  ctx.quadraticCurveTo(646, 290, 588, 262);
  ctx.quadraticCurveTo(532, 240, 492, 262);
  ctx.quadraticCurveTo(426, 250, 368, 296);
  ctx.quadraticCurveTo(338, 326, 322, 378);
  ctx.closePath();
  ctx.fill();

  // Subtle hair highlight
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(500, 300, 128, Math.PI * 1.18, Math.PI * 1.72);
  ctx.stroke();

  // Soft studio nose bridge shading
  ctx.strokeStyle = 'rgba(160, 108, 78, 0.26)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(494, 434);
  ctx.lineTo(488, 520);
  ctx.quadraticCurveTo(500, 536, 514, 522);
  ctx.stroke();

  // Eyebrows
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(378, 382);
  ctx.quadraticCurveTo(418, 366, 462, 382);
  ctx.moveTo(538, 382);
  ctx.quadraticCurveTo(582, 366, 622, 382);
  ctx.stroke();

  // Eyes placed cleanly on y = 410 (41% from top => 59.0% from bottom!)
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(422, 412, 28, 15, 0, 0, Math.PI * 2);
  ctx.ellipse(578, 412, 28, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(422, 412, 12, 0, Math.PI * 2);
  ctx.arc(578, 412, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(418, 408, 3.8, 0, Math.PI * 2);
  ctx.arc(574, 408, 3.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(394, 411);
  ctx.quadraticCurveTo(422, 396, 450, 411);
  ctx.moveTo(550, 411);
  ctx.quadraticCurveTo(578, 396, 606, 411);
  ctx.stroke();

  // Neutral closed mouth (compliant passport expression)
  ctx.strokeStyle = '#B07264';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(452, 594);
  ctx.quadraticCurveTo(500, 606, 548, 594);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(130, 74, 62, 0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(476, 616);
  ctx.quadraticCurveTo(500, 622, 524, 616);
  ctx.stroke();

  // Minimal soft chin contour
  ctx.strokeStyle = 'rgba(160, 108, 78, 0.16)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(500, 690, 52, Math.PI * 0.28, Math.PI * 0.72);
  ctx.stroke();

  return canvas;
}

function renderSinglePhotoToCanvas(
  canvas: HTMLCanvasElement,
  asset: SourceAsset,
  dstW: number,
  dstH: number,
  transform: CropTransform,
  bgHex: string,
): void {
  const safeW = Math.max(1, Math.round(dstW));
  const safeH = Math.max(1, Math.round(dstH));
  if (canvas.width !== safeW || canvas.height !== safeH) {
    canvas.width = safeW;
    canvas.height = safeH;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = 'none';
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, safeW, safeH);

  const dt = computeCropDrawParams({
    srcWidth: asset.width,
    srcHeight: asset.height,
    dstWidth: safeW,
    dstHeight: safeH,
    transform,
  });

  ctx.translate(dt.centerX + dt.offsetX, dt.centerY + dt.offsetY);
  ctx.rotate(dt.rotationRad);
  ctx.scale(dt.scaleX, dt.scaleY);
  ctx.filter = dt.cssFilter;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(asset.source, -dt.drawWidth / 2, -dt.drawHeight / 2, dt.drawWidth, dt.drawHeight);
  ctx.restore();
}

function drawBiometricOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  preset: PresetSpec,
  guide: HeadGuide,
  crownLabel: string,
  chinLabel: string,
): void {
  const crownPx = clamp(guide.crownY, 0.01, 0.85) * h;
  const chinPx = clamp(guide.chinY, 0.12, 0.99) * h;

  const eyeBandTop = (1 - preset.eyeFromBottomMaxPct / 100) * h;
  const eyeBandBottom = (1 - preset.eyeFromBottomMinPct / 100) * h;

  const minCrownZone = (preset.topMarginMinPct / 100) * h;
  const maxCrownZone = (preset.topMarginMaxPct / 100) * h;

  const headPct = ((chinPx - crownPx) / h) * 100;
  const headOk = headPct >= preset.headHeightMinPct && headPct <= preset.headHeightMaxPct;

  ctx.save();

  // Translucent allowed crown margin band (green tint)
  ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
  ctx.fillRect(0, minCrownZone, w, Math.max(2, maxCrownZone - minCrownZone));

  // Translucent official eye-zone band (blue tint)
  ctx.fillStyle = 'rgba(37, 99, 235, 0.14)';
  ctx.fillRect(0, eyeBandTop, w, Math.max(2, eyeBandBottom - eyeBandTop));

  ctx.strokeStyle = 'rgba(37, 99, 235, 0.52)';
  ctx.lineWidth = 1.25;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(0, eyeBandTop);
  ctx.lineTo(w, eyeBandTop);
  ctx.moveTo(0, eyeBandBottom);
  ctx.lineTo(w, eyeBandBottom);
  ctx.stroke();

  // Subtle vertical centerline
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.stroke();

  // Subtle oval head silhouette guide spanning the user's crown-to-chin measurement
  const ovalCy = (crownPx + chinPx) / 2;
  const ovalRy = Math.max(12, (chinPx - crownPx) / 2);
  const ovalRx = Math.min(w * 0.36, ovalRy * 0.7);
  ctx.strokeStyle = headOk ? 'rgba(5, 150, 105, 0.85)' : 'rgba(220, 38, 38, 0.82)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.ellipse(w / 2, ovalCy, ovalRx, ovalRy, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Crown & chin measurement lines
  const markerColor = headOk ? '#059669' : '#dc2626';
  ctx.strokeStyle = markerColor;
  ctx.lineWidth = 2;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(0, crownPx);
  ctx.lineTo(w, crownPx);
  ctx.moveTo(0, chinPx);
  ctx.lineTo(w, chinPx);
  ctx.stroke();

  // Crisp compact pills for crown & chin % labels
  const fontSize = Math.max(10, Math.round(w * 0.032));
  ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textBaseline = 'middle';

  const drawTag = (text: string, yPos: number, alignAbove: boolean) => {
    const padX = 6;
    const textW = ctx.measureText(text).width;
    const boxH = fontSize + 6;
    const boxY = alignAbove ? Math.max(2, yPos - boxH - 2) : Math.min(h - boxH - 2, yPos + 2);
    ctx.fillStyle = markerColor;
    ctx.fillRect(6, boxY, textW + padX * 2, boxH);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(text, 6 + padX, boxY + boxH / 2 + 0.5);
  };

  drawTag(crownLabel, crownPx, true);
  drawTag(chinLabel, chinPx, false);

  // Subtle corner frame border
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);

  ctx.restore();
}

function renderPrintSheetToCanvas(params: {
  canvas: HTMLCanvasElement;
  singleCanvas: HTMLCanvasElement;
  layout: SheetLayout;
  outWidthPx: number;
  outHeightPx: number;
  showCutMarks: boolean;
  showBorder: boolean;
  showHeader: boolean;
  headerText: string;
}): void {
  const {
    canvas,
    singleCanvas,
    layout,
    outWidthPx,
    outHeightPx,
    showCutMarks,
    showBorder,
    showHeader,
    headerText,
  } = params;

  const w = Math.max(1, Math.round(outWidthPx));
  const h = Math.max(1, Math.round(outHeightPx));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  const pxPerMmX = w / layout.sheetWidthMm;
  const pxPerMmY = h / layout.sheetHeightMm;
  const pxPerMm = (pxPerMmX + pxPerMmY) / 2;

  // Optional header strip text
  if (showHeader && layout.headerReservedMm > 0 && headerText) {
    const headerCenterY = (layout.marginMm + layout.headerReservedMm * 0.52) * pxPerMmY;
    const fontSize = Math.max(9, Math.round(Math.min(layout.headerReservedMm * 0.58 * pxPerMmY, w * 0.024)));
    ctx.fillStyle = '#334155';
    ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(headerText, w / 2, headerCenterY, w - Math.max(16, layout.marginMm * 2 * pxPerMmX));
  }

  // Draw packed photos
  for (const cell of layout.cells) {
    const cx = cell.xMm * pxPerMmX;
    const cy = cell.yMm * pxPerMmY;
    const cw = cell.widthMm * pxPerMmX;
    const ch = cell.heightMm * pxPerMmY;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (layout.rotated) {
      ctx.translate(cx + cw / 2, cy + ch / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(singleCanvas, -ch / 2, -cw / 2, ch, cw);
    } else {
      ctx.drawImage(singleCanvas, cx, cy, cw, ch);
    }
    ctx.restore();

    // Subtle hairline outline border around each photo
    if (showBorder) {
      ctx.save();
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
      ctx.lineWidth = Math.max(1, pxPerMm * 0.14);
      ctx.strokeRect(cx + 0.5, cy + 0.5, Math.max(1, cw - 1), Math.max(1, ch - 1));
      ctx.restore();
    }
  }

  // Dashed cut guides & sharp hairline corner crop marks
  if (showCutMarks && layout.cells.length > 0) {
    const lineW = Math.max(1, pxPerMm * 0.16);
    const dashLen = Math.max(3, pxPerMm * 1.4);
    const markLen = Math.max(4, pxPerMm * 2.2);

    ctx.save();
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.55)';
    ctx.lineWidth = lineW;
    ctx.setLineDash([dashLen, dashLen]);

    for (const cell of layout.cells) {
      const cx = cell.xMm * pxPerMmX;
      const cy = cell.yMm * pxPerMmY;
      const cw = cell.widthMm * pxPerMmX;
      const ch = cell.heightMm * pxPerMmY;
      ctx.strokeRect(cx, cy, cw, ch);
    }

    // Crisp outer tick crop marks along edges
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.lineWidth = Math.max(1, pxPerMm * 0.22);

    const xs = new Set<number>();
    const ys = new Set<number>();
    for (const cell of layout.cells) {
      xs.add(cell.xMm * pxPerMmX);
      xs.add((cell.xMm + cell.widthMm) * pxPerMmX);
      ys.add(cell.yMm * pxPerMmY);
      ys.add((cell.yMm + cell.heightMm) * pxPerMmY);
    }

    ctx.beginPath();
    for (const x of xs) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, Math.min(markLen, h * 0.08));
      ctx.moveTo(x, h);
      ctx.lineTo(x, Math.max(h - markLen, h * 0.92));
    }
    for (const y of ys) {
      ctx.moveTo(0, y);
      ctx.lineTo(Math.min(markLen, w * 0.08), y);
      ctx.moveTo(w, y);
      ctx.lineTo(Math.max(w - markLen, w * 0.92), y);
    }
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function statusBadgeStyle(status: ComplianceStatus | RangeCheckStatus): {
  background: string;
  color: string;
  border: string;
} {
  if (status === 'pass') {
    return {
      background: 'rgba(16, 185, 129, 0.14)',
      color: '#047857',
      border: '1px solid rgba(16, 185, 129, 0.35)',
    };
  }
  if (status === 'warn') {
    return {
      background: 'rgba(245, 158, 11, 0.15)',
      color: '#b45309',
      border: '1px solid rgba(245, 158, 11, 0.4)',
    };
  }
  return {
    background: 'rgba(239, 68, 68, 0.14)',
    color: '#b91c1c',
    border: '1px solid rgba(239, 68, 68, 0.35)',
  };
}

export default function App({ ui }: AppProps) {
  const [presetId, setPresetId] = useState<PresetId>('us-passport');
  const [customDims, setCustomDims] = useState<CustomDimensions>(DEFAULT_CUSTOM_DIMENSIONS);

  const [asset, setAsset] = useState<SourceAsset | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');

  const [transform, setTransform] = useState<CropTransform>(DEFAULT_TRANSFORM);
  const [guide, setGuide] = useState<HeadGuide>(DEFAULT_HEAD_GUIDE);
  const [showOverlay, setShowOverlay] = useState(true);

  const [sheetId, setSheetId] = useState<SheetId>('4x6');
  const [dpi, setDpi] = useState<DpiOption>(300);
  const [gapMm, setGapMm] = useState(0);
  const [marginMm, setMarginMm] = useState(0);
  const [format, setFormat] = useState<ExportFormat>('jpeg');
  const [showCutMarks, setShowCutMarks] = useState(true);
  const [showBorder, setShowBorder] = useState(false);
  const [showHeader, setShowHeader] = useState(false);

  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({
    bg: false,
    face: false,
    glasses: false,
    light: false,
    hat: false,
  });

  const [exporting, setExporting] = useState<'single' | 'sheet' | null>(null);
  const [lastExport, setLastExport] = useState<LastExportInfo | null>(null);

  const cropCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sheetCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const assetRef = useRef<SourceAsset | null>(null);
  assetRef.current = asset;

  const panDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);

  const preset = useMemo(() => getPresetById(presetId), [presetId]);
  const sheet = useMemo(() => getSheetById(sheetId), [sheetId]);

  const customValidation = useMemo(
    () => (preset.id === 'custom' ? validateCustomDimensions(customDims, dpi) : { ok: true as const, value: null }),
    [preset.id, customDims, dpi],
  );

  const customErrorMsg = useMemo(() => {
    if (customValidation.ok) return '';
    if (customValidation.error === 'custom_mm_range') return ui.errorCustomMm;
    if (customValidation.error === 'custom_px_range') return ui.errorCustomPx;
    return ui.errorCustomNumber;
  }, [customValidation, ui.errorCustomMm, ui.errorCustomNumber, ui.errorCustomPx]);

  const photoSize = useMemo(
    () => resolvePhotoSize(preset, dpi, customDims),
    [preset, dpi, customDims],
  );

  const sheetLayout = useMemo(
    () =>
      computePrintSheetLayout({
        sheet,
        photoWidthMm: photoSize.widthMm,
        photoHeightMm: photoSize.heightMm,
        dpi,
        gapMm,
        marginMm,
        showHeader,
      }),
    [sheet, photoSize.widthMm, photoSize.heightMm, dpi, gapMm, marginMm, showHeader],
  );

  const compliance = useMemo(
    () =>
      evaluateCompliance({
        preset,
        photoHeightMm: photoSize.heightMm,
        targetWidthPx: photoSize.widthPx,
        targetHeightPx: photoSize.heightPx,
        srcWidth: asset?.width ?? 1000,
        srcHeight: asset?.height ?? 1000,
        zoom: transform.zoom,
        rotationDeg: transform.rotationDeg,
        guide,
      }),
    [preset, photoSize.heightMm, photoSize.widthPx, photoSize.heightPx, asset, transform.zoom, transform.rotationDeg, guide],
  );

  const sizeLabel = useMemo(
    () => formatDimensionPair(photoSize.widthMm, photoSize.heightMm, preset.displayUnit, preset.fixedPx),
    [photoSize.widthMm, photoSize.heightMm, preset.displayUnit, preset.fixedPx],
  );

  const presetDisplayName = ui[preset.labelKey] ?? preset.id;
  const sheetHeaderText = useMemo(
    () =>
      interpolateTemplate(ui.sheetHeaderTemplate, {
        preset: presetDisplayName,
        size: sizeLabel,
        count: sheetLayout.count,
        sheet: sheet.shortTag,
      }),
    [ui.sheetHeaderTemplate, presetDisplayName, sizeLabel, sheetLayout.count, sheet.shortTag],
  );

  const disposeAsset = useCallback((current: SourceAsset | null) => {
    current?.bitmap?.close();
  }, []);

  const loadSample = useCallback(() => {
    setError('');
    const sampleCanvas = createStudioSamplePortrait();
    setAsset((prev) => {
      disposeAsset(prev);
      return {
        source: sampleCanvas,
        width: sampleCanvas.width,
        height: sampleCanvas.height,
        name: 'sample-passport.png',
        isSample: true,
      };
    });
    setTransform(DEFAULT_TRANSFORM);
    setGuide(DEFAULT_HEAD_GUIDE);
  }, [disposeAsset]);

  useEffect(() => {
    loadSample();
    return () => {
      disposeAsset(assetRef.current);
    };
  }, [loadSample, disposeAsset]);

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
        setTransform(DEFAULT_TRANSFORM);
      } catch {
        bmp?.close();
        setError(ui.errorDecode);
      }
    },
    [disposeAsset, ui.errorDecode, ui.errorDimensions, ui.errorPixels, ui.errorSize, ui.errorType],
  );

  // Live render of interactive biometric cropper AND live print sheet preview
  useEffect(() => {
    const cropCanvas = cropCanvasRef.current;
    const sheetCanvas = sheetCanvasRef.current;
    if (!cropCanvas || !sheetCanvas) return;

    const aspect = Math.max(0.25, Math.min(4, photoSize.aspectRatio));
    const cropW = aspect >= 1 ? MAX_CROP_PREVIEW_PX : Math.round(MAX_CROP_PREVIEW_PX * aspect);
    const cropH = aspect >= 1 ? Math.round(MAX_CROP_PREVIEW_PX / aspect) : MAX_CROP_PREVIEW_PX;

    if (!asset) {
      cropCanvas.width = cropW;
      cropCanvas.height = cropH;
      const cctx = cropCanvas.getContext('2d');
      if (cctx) {
        cctx.fillStyle = preset.backgroundHex;
        cctx.fillRect(0, 0, cropW, cropH);
      }
      sheetCanvas.width = 480;
      sheetCanvas.height = Math.round(480 * (sheet.heightMm / sheet.widthMm));
      const sctx = sheetCanvas.getContext('2d');
      if (sctx) {
        sctx.fillStyle = '#FFFFFF';
        sctx.fillRect(0, 0, sheetCanvas.width, sheetCanvas.height);
      }
      return;
    }

    // Build a clean un-guided single photo canvas for both preview & sheet tiles
    const cleanTile = document.createElement('canvas');
    renderSinglePhotoToCanvas(cleanTile, asset, cropW, cropH, transform, preset.backgroundHex);

    // Paint crop preview canvas (with optional translucent biometric overlay)
    if (cropCanvas.width !== cropW || cropCanvas.height !== cropH) {
      cropCanvas.width = cropW;
      cropCanvas.height = cropH;
    }
    const cropCtx = cropCanvas.getContext('2d');
    if (cropCtx) {
      cropCtx.clearRect(0, 0, cropW, cropH);
      cropCtx.drawImage(cleanTile, 0, 0);
      if (showOverlay) {
        drawBiometricOverlay(
          cropCtx,
          cropW,
          cropH,
          preset,
          guide,
          formatPct(guide.crownY * 100),
          formatPct(guide.chinY * 100),
        );
      }
    }

    // Paint live print sheet preview canvas (scaled cleanly to MAX_SHEET_PREVIEW_PX)
    const sheetScale = MAX_SHEET_PREVIEW_PX / Math.max(sheetLayout.sheetWidthMm, sheetLayout.sheetHeightMm);
    const previewSheetW = Math.round(sheetLayout.sheetWidthMm * sheetScale);
    const previewSheetH = Math.round(sheetLayout.sheetHeightMm * sheetScale);
    renderPrintSheetToCanvas({
      canvas: sheetCanvas,
      singleCanvas: cleanTile,
      layout: sheetLayout,
      outWidthPx: previewSheetW,
      outHeightPx: previewSheetH,
      showCutMarks,
      showBorder,
      showHeader,
      headerText: sheetHeaderText,
    });

    cleanTile.width = 0;
    cleanTile.height = 0;
  }, [
    asset,
    photoSize.aspectRatio,
    transform,
    preset,
    showOverlay,
    guide,
    sheet.heightMm,
    sheet.widthMm,
    sheetLayout,
    showCutMarks,
    showBorder,
    showHeader,
    sheetHeaderText,
  ]);

  const handleExportSingle = useCallback(async () => {
    if (!asset || !customValidation.ok) return;
    setError('');
    setExporting('single');
    try {
      const outCanvas = document.createElement('canvas');
      renderSinglePhotoToCanvas(
        outCanvas,
        asset,
        photoSize.widthPx,
        photoSize.heightPx,
        transform,
        preset.backgroundHex,
      );
      const mime = getCanvasMimeType(format);
      const quality = format === 'jpeg' ? 0.95 : undefined;
      const blob = await new Promise<Blob | null>((resolve) =>
        outCanvas.toBlob(resolve, mime, quality),
      );
      outCanvas.width = 0;
      outCanvas.height = 0;
      if (!blob) {
        setError(ui.errorDecode);
        return;
      }
      const filename = buildSingleFilename(preset.id, photoSize.widthPx, photoSize.heightPx, format);
      triggerBlobDownload(blob, filename);
      setLastExport({ kind: 'single', bytes: blob.size, filename });
    } catch {
      setError(ui.errorDecode);
    } finally {
      setExporting(null);
    }
  }, [asset, customValidation.ok, photoSize.widthPx, photoSize.heightPx, transform, preset, format, ui.errorDecode]);

  const handleExportSheet = useCallback(async () => {
    if (!asset || !customValidation.ok || !sheetLayout.fitsAtLeastOne) return;
    setError('');
    setExporting('sheet');
    try {
      const singleTile = document.createElement('canvas');
      renderSinglePhotoToCanvas(
        singleTile,
        asset,
        photoSize.widthPx,
        photoSize.heightPx,
        transform,
        preset.backgroundHex,
      );

      const sheetOut = document.createElement('canvas');
      renderPrintSheetToCanvas({
        canvas: sheetOut,
        singleCanvas: singleTile,
        layout: sheetLayout,
        outWidthPx: sheetLayout.sheetWidthPx,
        outHeightPx: sheetLayout.sheetHeightPx,
        showCutMarks,
        showBorder,
        showHeader,
        headerText: sheetHeaderText,
      });

      const mime = getCanvasMimeType(format);
      const quality = format === 'jpeg' ? 0.95 : undefined;
      const blob = await new Promise<Blob | null>((resolve) =>
        sheetOut.toBlob(resolve, mime, quality),
      );
      singleTile.width = 0;
      singleTile.height = 0;
      sheetOut.width = 0;
      sheetOut.height = 0;

      if (!blob) {
        setError(ui.errorDecode);
        return;
      }
      const filename = buildSheetFilename(preset.id, sheet.id, sheetLayout.count, dpi, format);
      triggerBlobDownload(blob, filename);
      setLastExport({ kind: 'sheet', bytes: blob.size, filename });
    } catch {
      setError(ui.errorDecode);
    } finally {
      setExporting(null);
    }
  }, [
    asset,
    customValidation.ok,
    sheetLayout,
    photoSize.widthPx,
    photoSize.heightPx,
    transform,
    preset,
    showCutMarks,
    showBorder,
    showHeader,
    sheetHeaderText,
    format,
    sheet.id,
    dpi,
    ui.errorDecode,
  ]);

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!asset) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    panDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startPanX: transform.panX,
      startPanY: transform.panY,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const drag = panDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dx = (e.clientX - drag.startX) / rect.width;
    const dy = (e.clientY - drag.startY) / rect.height;
    setTransform((prev) => ({
      ...prev,
      panX: clamp(drag.startPanX + dx, -1.2, 1.2),
      panY: clamp(drag.startPanY + dy, -1.2, 1.2),
    }));
  };

  const handlePointerEnd = (e: PointerEvent<HTMLCanvasElement>) => {
    if (panDragRef.current?.pointerId === e.pointerId) {
      panDragRef.current = null;
    }
  };

  const handleCanvasKeyDown = (e: KeyboardEvent<HTMLCanvasElement>) => {
    if (!asset) return;
    const step = e.shiftKey ? 0.06 : 0.02;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setTransform((prev) => ({ ...prev, panX: clamp(prev.panX - step, -1.2, 1.2) }));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setTransform((prev) => ({ ...prev, panX: clamp(prev.panX + step, -1.2, 1.2) }));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setTransform((prev) => ({ ...prev, panY: clamp(prev.panY - step, -1.2, 1.2) }));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setTransform((prev) => ({ ...prev, panY: clamp(prev.panY + step, -1.2, 1.2) }));
    }
  };

  const handlePresetChange = (nextId: PresetId) => {
    setPresetId(nextId);
    setError('');
    const nextPreset = getPresetById(nextId);
    if (nextId === 'us-passport' || nextId === 'india-passport' || nextId === 'dv-lottery') {
      setGuide(DEFAULT_HEAD_GUIDE);
    } else {
      setGuide(idealHeadGuideForPreset(nextPreset));
    }
  };

  const handleClearPhoto = () => {
    setError('');
    setAsset((prev) => {
      disposeAsset(prev);
      return null;
    });
    setLastExport(null);
  };

  const statusText = (s: ComplianceStatus) =>
    s === 'pass' ? ui.statusPass : s === 'warn' ? ui.statusWarn : ui.statusFail;

  const rangeStatusText = (s: RangeCheckStatus) =>
    s === 'pass' ? ui.statusPass : s === 'too_low' ? ui.statusTooLow : ui.statusTooHigh;

  const checklistDefs = [
    { key: 'bg', label: ui.checkPlainBg },
    { key: 'face', label: ui.checkNeutralFace },
    { key: 'glasses', label: ui.checkNoGlasses },
    { key: 'light', label: ui.checkEvenLight },
    { key: 'hat', label: ui.checkNoHat },
  ];
  const checklistDoneCount = checklistDefs.filter((item) => checkedItems[item.key]).length;

  const crownPctDisplay = Number((guide.crownY * 100).toFixed(0));
  const chinPctDisplay = Number((guide.chinY * 100).toFixed(0));

  const customMin = customDims.unit === 'mm' ? MIN_CUSTOM_MM : MIN_CUSTOM_PX;
  const customMax = customDims.unit === 'mm' ? MAX_CUSTOM_MM : MAX_CUSTOM_PX;

  return (
    <div className="split">
      {/* Left column: studio controls */}
      <div className="stack">
        {/* 1. Document preset */}
        <section className="panel stack">
          <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <IconPhoto size={20} color="var(--blue)" aria-hidden />
            <h2>{ui.presetHeading}</h2>
          </div>

          <label>
            {ui.presetLabel}
            <select
              value={presetId}
              onChange={(e) => handlePresetChange(e.target.value as PresetId)}
            >
              {DOCUMENT_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {ui[p.labelKey]}
                </option>
              ))}
            </select>
          </label>

          {preset.id === 'custom' && (
            <div className="stack">
              <label>
                {ui.customUnit}
                <select
                  value={customDims.unit}
                  onChange={(e) => {
                    const nextUnit = e.target.value as CustomUnit;
                    setCustomDims(
                      nextUnit === 'mm'
                        ? { unit: 'mm', width: 35, height: 45 }
                        : { unit: 'px', width: 600, height: 600 },
                    );
                  }}
                >
                  <option value="mm">{ui.customUnitMm}</option>
                  <option value="px">{ui.customUnitPx}</option>
                </select>
              </label>
              <div className="pair">
                <label>
                  {ui.customWidth}
                  <input
                    type="number"
                    min={customMin}
                    max={customMax}
                    value={customDims.width}
                    onChange={(e) =>
                      setCustomDims((prev) => ({ ...prev, width: Number(e.target.value) }))
                    }
                  />
                </label>
                <label>
                  {ui.customHeight}
                  <input
                    type="number"
                    min={customMin}
                    max={customMax}
                    value={customDims.height}
                    onChange={(e) =>
                      setCustomDims((prev) => ({ ...prev, height: Number(e.target.value) }))
                    }
                  />
                </label>
              </div>
              {customErrorMsg && (
                <p role="alert" className="meta" style={{ color: '#b91c1c', fontWeight: 600 }}>
                  {customErrorMsg}
                </p>
              )}
            </div>
          )}

          <div
            className="stack"
            style={{
              gap: '0.35rem',
              padding: '0.7rem 0.85rem',
              borderRadius: '0.5rem',
              border: '1px solid var(--border)',
              background: 'var(--bg-subtle, rgba(148,163,184,0.08))',
            }}
          >
            <div className="row" style={{ fontSize: '0.88rem' }}>
              <span className="meta">{ui.specSummaryBg}</span>
              <strong>{ui[preset.backgroundKey]}</strong>
            </div>
            <div className="row" style={{ fontSize: '0.88rem' }}>
              <span className="meta">{ui.specSummaryHead}</span>
              <strong>
                {preset.headHeightMinPct}% – {preset.headHeightMaxPct}%
              </strong>
            </div>
            <div className="row" style={{ fontSize: '0.88rem' }}>
              <span className="meta">{ui.specSummaryEye}</span>
              <strong>
                {preset.eyeFromBottomMinPct}% – {preset.eyeFromBottomMaxPct}%
              </strong>
            </div>
          </div>

          {preset.digitalOnly && (
            <div className="row" style={{ gap: '0.45rem', alignItems: 'flex-start', justifyContent: 'flex-start' }}>
              <IconInfoCircle size={17} color="var(--blue)" style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden />
              <span className="meta">{ui.digitalOnlyHint}</span>
            </div>
          )}
        </section>

        {/* 2. Source photo upload */}
        <section className="panel stack">
          <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <IconPhotoUp size={20} color="var(--blue)" aria-hidden />
            <h2>{ui.uploadHeading}</h2>
          </div>

          <div
            className={'drop' + (dragOver ? ' over' : '')}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (e.dataTransfer.files.length) void handleFile(e.dataTransfer.files[0]);
            }}
          >
            <IconPhotoUp size={28} color="var(--blue)" aria-hidden />
            <p>{asset ? (asset.isSample ? ui.sampleLoaded : asset.name) : ui.dropPrompt}</p>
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
                <IconRefresh size={16} aria-hidden />
                {ui.useSample}
              </button>
              {asset && (
                <button type="button" className="btn" onClick={handleClearPhoto}>
                  <IconX size={16} aria-hidden />
                  {ui.clearPhoto}
                </button>
              )}
            </div>
            <span className="meta">{ui.formatsHint}</span>
          </div>
        </section>

        {/* 3. Align & adjust */}
        <section className="panel stack">
          <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <IconAdjustments size={20} color="var(--blue)" aria-hidden />
            <h2>{ui.transformHeading}</h2>
          </div>

          <Range
            label={ui.zoom}
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.05}
            value={Number(transform.zoom.toFixed(2))}
            unit={ui.zoomUnit}
            onChange={(zoom) => setTransform((prev) => ({ ...prev, zoom }))}
          />

          <Range
            label={ui.rotation}
            min={MIN_ROTATION}
            max={MAX_ROTATION}
            step={0.5}
            value={Number(transform.rotationDeg.toFixed(1))}
            unit={ui.degreeUnit}
            onChange={(rotationDeg) => setTransform((prev) => ({ ...prev, rotationDeg }))}
          />

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              onClick={() =>
                setTransform((prev) => ({
                  ...prev,
                  rotationDeg: clamp(Number((prev.rotationDeg - 1).toFixed(1)), MIN_ROTATION, MAX_ROTATION),
                }))
              }
            >
              <IconRotate2 size={16} aria-hidden />
              {ui.rotateLeft1}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() =>
                setTransform((prev) => ({
                  ...prev,
                  rotationDeg: clamp(Number((prev.rotationDeg + 1).toFixed(1)), MIN_ROTATION, MAX_ROTATION),
                }))
              }
            >
              <IconRotateClockwise2 size={16} aria-hidden />
              {ui.rotateRight1}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={transform.flipX}
              onClick={() => setTransform((prev) => ({ ...prev, flipX: !prev.flipX }))}
            >
              <IconFlipHorizontal size={16} aria-hidden />
              {ui.flipHorizontal}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setTransform((prev) => ({ ...prev, panX: 0, panY: 0 }))}
            >
              {ui.centerPhoto}
            </button>
          </div>

          <div className="pair">
            <Range
              label={ui.brightness}
              min={MIN_BRIGHTNESS}
              max={MAX_BRIGHTNESS}
              step={1}
              value={transform.brightness}
              unit={ui.percentUnit}
              onChange={(brightness) => setTransform((prev) => ({ ...prev, brightness }))}
            />
            <Range
              label={ui.contrast}
              min={MIN_CONTRAST}
              max={MAX_CONTRAST}
              step={1}
              value={transform.contrast}
              unit={ui.percentUnit}
              onChange={(contrast) => setTransform((prev) => ({ ...prev, contrast }))}
            />
          </div>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              onClick={() => setTransform(DEFAULT_TRANSFORM)}
            >
              <IconRefresh size={16} aria-hidden />
              {ui.resetAdjustments}
            </button>
          </div>
        </section>

        {/* 4. Biometric guide markers */}
        <section className="panel stack">
          <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <IconEye size={20} color="var(--blue)" aria-hidden />
            <h2>{ui.guideHeading}</h2>
          </div>

          <label className="row" style={{ justifyContent: 'flex-start', gap: '0.55rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={showOverlay}
              onChange={(e) => setShowOverlay(e.target.checked)}
            />
            <span>{ui.showOverlay}</span>
          </label>

          <Range
            label={ui.crownLine}
            min={3}
            max={40}
            step={1}
            value={crownPctDisplay}
            unit={ui.percentUnit}
            onChange={(pct) =>
              setGuide((prev) => ({
                crownY: clamp(pct / 100, 0.03, prev.chinY - 0.15),
                chinY: prev.chinY,
              }))
            }
          />
          <Range
            label={ui.chinLine}
            min={45}
            max={96}
            step={1}
            value={chinPctDisplay}
            unit={ui.percentUnit}
            onChange={(pct) =>
              setGuide((prev) => ({
                crownY: prev.crownY,
                chinY: clamp(pct / 100, prev.crownY + 0.15, 0.96),
              }))
            }
          />

          <button
            type="button"
            className="btn"
            onClick={() => setGuide(idealHeadGuideForPreset(preset))}
          >
            {ui.snapGuides}
          </button>
        </section>

        {/* 5. Print sheet settings */}
        <section className="panel stack">
          <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <IconPrinter size={20} color="var(--blue)" aria-hidden />
            <h2>{ui.sheetHeading}</h2>
          </div>

          <div className="pair">
            <label>
              {ui.sheetSize}
              <select
                value={sheetId}
                onChange={(e) => setSheetId(e.target.value as SheetId)}
              >
                {SHEET_PRESETS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {ui[s.labelKey]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.dpiLabel}
              <select
                value={dpi}
                onChange={(e) => setDpi(Number(e.target.value) as DpiOption)}
              >
                {DPI_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt === 300 ? ui.dpi300 : ui.dpi600}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pair">
            <Range
              label={ui.spacingGap}
              min={MIN_GAP_MM}
              max={MAX_GAP_MM}
              step={0.5}
              value={gapMm}
              unit={ui.mmUnit}
              onChange={setGapMm}
            />
            <Range
              label={ui.sheetMargin}
              min={MIN_MARGIN_MM}
              max={MAX_MARGIN_MM}
              step={0.5}
              value={marginMm}
              unit={ui.mmUnit}
              onChange={setMarginMm}
            />
          </div>

          <label>
            {ui.exportFormat}
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as ExportFormat)}
            >
              {EXPORT_FORMATS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt === 'jpeg' ? ui.formatJpeg : ui.formatPng}
                </option>
              ))}
            </select>
          </label>

          <label className="row" style={{ justifyContent: 'flex-start', gap: '0.55rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={showCutMarks}
              onChange={(e) => setShowCutMarks(e.target.checked)}
            />
            <IconScissors size={16} aria-hidden />
            <span>{ui.showCutMarks}</span>
          </label>

          <label className="row" style={{ justifyContent: 'flex-start', gap: '0.55rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={showBorder}
              onChange={(e) => setShowBorder(e.target.checked)}
            />
            <span>{ui.showBorder}</span>
          </label>

          <label className="row" style={{ justifyContent: 'flex-start', gap: '0.55rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={showHeader}
              onChange={(e) => setShowHeader(e.target.checked)}
            />
            <span>{ui.showHeaderLabel}</span>
          </label>
        </section>
      </div>

      {/* Right column: live biometric studio + print sheet + compliance */}
      <div className="stack">
        {error && (
          <div
            role="alert"
            className="panel row"
            style={{
              gap: '0.5rem',
              justifyContent: 'flex-start',
              borderColor: 'rgba(239,68,68,0.45)',
              background: 'rgba(239,68,68,0.08)',
              color: '#991b1b',
            }}
          >
            <IconAlertTriangle size={18} aria-hidden />
            <span>{error}</span>
          </div>
        )}

        {/* Top key stats */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
            gap: '0.65rem',
          }}
        >
          <div className="stat">
            <span className="meta">{ui.statPhotoSize}</span>
            <strong dir="ltr">
              {photoSize.widthPx}×{photoSize.heightPx}
            </strong>
            <span className="meta" dir="ltr">{sizeLabel}</span>
          </div>
          <div className="stat">
            <span className="meta">{ui.statSheetCount}</span>
            <strong dir="ltr">
              {sheetLayout.count} {ui.photosWord}
            </strong>
            <span className="meta" dir="ltr">
              {interpolateTemplate(ui.gridPattern, {
                cols: sheetLayout.cols,
                rows: sheetLayout.rows,
              })}{' '}
              · {sheet.shortTag}
            </span>
          </div>
          <div className="stat">
            <span className="meta">{ui.statHeadHeight}</span>
            <strong dir="ltr">{formatPct(compliance.headHeightPct)}</strong>
            <span className="meta">
              {statusText(compliance.overallStatus)} · {compliance.headHeightMm}
              {ui.mmUnit}
            </span>
          </div>
          <div className="stat">
            <span className="meta">{ui.statSheetPixels}</span>
            <strong dir="ltr">
              {sheetLayout.sheetWidthPx}×{sheetLayout.sheetHeightPx}
            </strong>
            <span className="meta" dir="ltr">{dpi} DPI</span>
          </div>
        </div>

        {/* Interactive Biometric Cropper */}
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.cropperHeading}</h2>
            <span
              style={{
                ...statusBadgeStyle(compliance.overallStatus),
                padding: '0.18rem 0.55rem',
                borderRadius: '999px',
                fontSize: '0.8rem',
                fontWeight: 600,
              }}
            >
              {statusText(compliance.overallStatus)}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <canvas
              ref={cropCanvasRef}
              role="img"
              aria-label={ui.canvasAriaLabel}
              tabIndex={0}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
              onKeyDown={handleCanvasKeyDown}
              style={{
                width: '100%',
                maxWidth: '340px',
                height: 'auto',
                display: 'block',
                borderRadius: '0.5rem',
                border: '1px solid var(--border)',
                cursor: asset ? 'grab' : 'default',
                touchAction: 'none',
                boxShadow: '0 6px 20px rgba(15, 23, 42, 0.08)',
              }}
            />
          </div>

          <p className="meta" style={{ textAlign: 'center' }}>
            {ui.dragHint}
          </p>

          {showOverlay && (
            <div
              className="row"
              style={{ flexWrap: 'wrap', justifyContent: 'center', gap: '0.75rem', fontSize: '0.78rem' }}
            >
              <span className="row" style={{ gap: '0.3rem' }}>
                <span style={{ width: '12px', height: '3px', background: '#059669', display: 'inline-block' }} />
                {ui.overlayLegendCrown}
              </span>
              <span className="row" style={{ gap: '0.3rem' }}>
                <span style={{ width: '12px', height: '10px', background: 'rgba(37,99,235,0.28)', border: '1px solid rgba(37,99,235,0.6)', display: 'inline-block' }} />
                {ui.overlayLegendEye}
              </span>
              <span className="row" style={{ gap: '0.3rem' }}>
                <span style={{ width: '12px', height: '10px', background: 'rgba(16,185,129,0.22)', border: '1px solid rgba(16,185,129,0.6)', display: 'inline-block' }} />
                {ui.overlayLegendZone}
              </span>
            </div>
          )}

          <div className="actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              disabled={!asset || !customValidation.ok || exporting !== null}
              onClick={() => void handleExportSingle()}
            >
              <IconDownload size={18} aria-hidden />
              {exporting === 'single' ? ui.encodingLabel : ui.downloadSingle}
            </button>
          </div>
        </section>

        {/* Ready-to-Print Sheet Preview */}
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.sheetPreviewHeading}</h2>
            <strong className="meta" dir="ltr">
              {interpolateTemplate(ui.sheetCapacityTemplate, {
                count: sheetLayout.count,
                cols: sheetLayout.cols,
                rows: sheetLayout.rows,
              })}
            </strong>
          </div>

          {!sheetLayout.fitsAtLeastOne && (
            <div
              role="alert"
              className="row"
              style={{
                gap: '0.45rem',
                justifyContent: 'flex-start',
                color: '#b91c1c',
                fontWeight: 600,
                fontSize: '0.88rem',
              }}
            >
              <IconAlertTriangle size={18} aria-hidden />
              <span>{ui.errorSheetNoFit}</span>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              padding: '0.75rem',
              borderRadius: '0.6rem',
              background: 'repeating-linear-gradient(45deg, rgba(148,163,184,0.08) 0 10px, transparent 10px 20px)',
              border: '1px solid var(--border)',
            }}
          >
            <canvas
              ref={sheetCanvasRef}
              role="img"
              aria-label={ui.sheetAriaLabel}
              style={{
                maxWidth: '100%',
                maxHeight: '420px',
                width: 'auto',
                height: 'auto',
                display: 'block',
                boxShadow: '0 8px 24px rgba(15, 23, 42, 0.14)',
                border: '1px solid rgba(100,116,139,0.28)',
              }}
            />
          </div>

          {sheetLayout.rotated && sheetLayout.fitsAtLeastOne && (
            <div className="row" style={{ gap: '0.4rem', justifyContent: 'center' }}>
              <IconInfoCircle size={16} color="var(--blue)" aria-hidden />
              <span className="meta">{ui.autoRotatedNote}</span>
            </div>
          )}

          <p className="meta" style={{ textAlign: 'center' }}>
            {ui.sheetPrintTip}
          </p>

          <div className="actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn primary"
              disabled={!asset || !customValidation.ok || !sheetLayout.fitsAtLeastOne || exporting !== null}
              onClick={() => void handleExportSheet()}
            >
              <IconPrinter size={18} aria-hidden />
              {exporting === 'sheet' ? ui.encodingLabel : ui.downloadSheet}
            </button>
          </div>

          <p className="meta" style={{ textAlign: 'center' }}>
            {ui.exifStrippedNote}
          </p>

          {lastExport && (
            <p className="meta" style={{ textAlign: 'center' }}>
              <code className="output" dir="ltr">
                {lastExport.filename} ({formatByteSize(lastExport.bytes)})
              </code>
            </p>
          )}
        </section>

        {/* Live Compliance Table */}
        <section className="panel stack">
          <h2>{ui.complianceHeading}</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.checkMetric}</th>
                  <th>{ui.checkMeasured}</th>
                  <th>{ui.checkRequired}</th>
                  <th>{ui.checkStatus}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{ui.checkHeadHeight}</td>
                  <td dir="ltr">
                    {formatPct(compliance.headHeightPct)} ({compliance.headHeightMm}
                    {ui.mmUnit})
                  </td>
                  <td dir="ltr">
                    {preset.headHeightMinPct}% – {preset.headHeightMaxPct}%
                  </td>
                  <td>{rangeStatusText(compliance.headHeightStatus)}</td>
                </tr>
                <tr>
                  <td>{ui.checkEyeLine}</td>
                  <td dir="ltr">{formatPct(compliance.eyeLineFromBottomPct)}</td>
                  <td dir="ltr">
                    {preset.eyeFromBottomMinPct}% – {preset.eyeFromBottomMaxPct}%
                  </td>
                  <td>{rangeStatusText(compliance.eyeLineStatus)}</td>
                </tr>
                <tr>
                  <td>{ui.checkTopMargin}</td>
                  <td dir="ltr">{formatPct(compliance.topMarginPct)}</td>
                  <td dir="ltr">
                    {preset.topMarginMinPct}% – {preset.topMarginMaxPct}%
                  </td>
                  <td>{rangeStatusText(compliance.topMarginStatus)}</td>
                </tr>
                <tr>
                  <td>{ui.checkResolution}</td>
                  <td dir="ltr">
                    {compliance.effectiveSourceWidthPx}×{compliance.effectiveSourceHeightPx}
                  </td>
                  <td dir="ltr">
                    {photoSize.widthPx}×{photoSize.heightPx}
                  </td>
                  <td>{compliance.resolutionOk ? ui.resolutionHint : ui.resolutionLowHint}</td>
                </tr>
                <tr>
                  <td>{ui.checkTilt}</td>
                  <td dir="ltr">
                    {transform.rotationDeg.toFixed(1)}
                    {ui.degreeUnit}
                  </td>
                  <td dir="ltr">±5{ui.degreeUnit}</td>
                  <td>{compliance.rotationOk ? ui.statusPass : ui.tiltHighHint}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Official Self-Check Checklist */}
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.checklistHeading}</h2>
            <span className="meta">
              {interpolateTemplate(ui.checklistProgress, {
                done: checklistDoneCount,
                total: checklistDefs.length,
              })}
            </span>
          </div>
          <div className="stack" style={{ gap: '0.45rem' }}>
            {checklistDefs.map((item) => (
              <label
                key={item.key}
                className="row"
                style={{ justifyContent: 'flex-start', alignItems: 'flex-start', gap: '0.55rem', cursor: 'pointer' }}
              >
                <input
                  type="checkbox"
                  checked={Boolean(checkedItems[item.key])}
                  onChange={(e) =>
                    setCheckedItems((prev) => ({ ...prev, [item.key]: e.target.checked }))
                  }
                  style={{ marginTop: '3px' }}
                />
                <span>{item.label}</span>
                {checkedItems[item.key] && (
                  <IconCheck size={16} color="#059669" style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden />
                )}
              </label>
            ))}
          </div>
        </section>

        {/* Exact Dimensions & Sheet Math */}
        <section className="panel stack">
          <h2>{ui.specHeading}</h2>
          <div className="table-scroll">
            <table>
              <tbody>
                <tr>
                  <td>{ui.specOutputMm}</td>
                  <td dir="ltr">
                    {Number(photoSize.widthMm.toFixed(1))} × {Number(photoSize.heightMm.toFixed(1))}
                    {ui.mmUnit}
                  </td>
                </tr>
                <tr>
                  <td>{ui.specOutputPx}</td>
                  <td dir="ltr">
                    {photoSize.widthPx} × {photoSize.heightPx} ({dpi} DPI)
                  </td>
                </tr>
                <tr>
                  <td>{ui.specSheetMm}</td>
                  <td dir="ltr">
                    {Number(sheetLayout.sheetWidthMm.toFixed(1))} × {Number(sheetLayout.sheetHeightMm.toFixed(1))}
                    {ui.mmUnit}
                  </td>
                </tr>
                <tr>
                  <td>{ui.specSheetPx}</td>
                  <td dir="ltr">
                    {sheetLayout.sheetWidthPx} × {sheetLayout.sheetHeightPx} ({dpi} DPI)
                  </td>
                </tr>
                <tr>
                  <td>{ui.specGrid}</td>
                  <td dir="ltr">
                    {interpolateTemplate(ui.gridPattern, {
                      cols: sheetLayout.cols,
                      rows: sheetLayout.rows,
                    })}{' '}
                    ({sheetLayout.count})
                  </td>
                </tr>
                <tr>
                  <td>{ui.specOrientation}</td>
                  <td>{sheetLayout.rotated ? ui.orientRotated : ui.orientUpright}</td>
                </tr>
                <tr>
                  <td>{ui.specSourcePx}</td>
                  <td dir="ltr">
                    {asset ? `${asset.width} × ${asset.height}` : '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
