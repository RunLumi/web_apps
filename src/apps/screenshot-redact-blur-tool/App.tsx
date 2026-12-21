import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowBackUp,
  IconCheck,
  IconCopy,
  IconDownload,
  IconEraser,
  IconEye,
  IconEyeOff,
  IconInfoCircle,
  IconLock,
  IconPhoto,
  IconPhotoUp,
  IconRefresh,
  IconShieldCheck,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  ACCEPTED_EXTENSIONS,
  applyRedactionToBuffer,
  buildExportFilename,
  canRedo,
  canUndo,
  clampBlockSize,
  clampBlurRadius,
  clampQualityPct,
  computeRedactionStats,
  createHistory,
  createInitialDemoRegions,
  createRegionId,
  createSeedFromRect,
  DEFAULT_BLOCK_SIZE,
  DEFAULT_BLUR_RADIUS,
  DEFAULT_QUALITY_PCT,
  DEMO_FILENAME,
  DEMO_HEIGHT,
  DEMO_WIDTH,
  EXPORT_FORMATS,
  findTopRegionAtPoint,
  getExportMime,
  getModeSecurityLevel,
  MAX_IMAGE_DIMENSION,
  MIN_BLOCK_SIZE,
  MAX_BLOCK_SIZE,
  MIN_BLUR_RADIUS,
  MAX_BLUR_RADIUS,
  MIN_QUALITY_PCT,
  MAX_QUALITY_PCT,
  MIN_REGION_SIZE,
  normalizeRectFromPoints,
  pushHistory,
  REDACT_MODES,
  REDACT_SHAPES,
  redoHistory,
  SOLID_COLOR_HEX,
  SOLID_COLOR_IDS,
  undoHistory,
  validateImageFileMeta,
  type ExportFormat,
  type HistoryState,
  type PixelBuffer,
  type RectBounds,
  type RedactMode,
  type RedactRegion,
  type RedactShape,
  type SecurityLevel,
  type SolidColorId,
} from './redact';

type LangCode = AppProps['lang'];

type SourceMeta = {
  name: string;
  width: number;
  height: number;
  isDemo: boolean;
};

type DragState = {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  pointerId: number;
  moved: boolean;
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Generates a realistic synthetic SaaS invoice dashboard screenshot (1080 × 680 px)
 * containing clearly fake placeholder credentials, email, card digits, and avatar.
 */
function buildDemoSourceBuffer(): PixelBuffer | null {
  const canvas = document.createElement('canvas');
  canvas.width = DEMO_WIDTH;
  canvas.height = DEMO_HEIGHT;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  // Dark slate backdrop with subtle dot grid
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, DEMO_WIDTH, DEMO_HEIGHT);

  ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
  for (let y = 20; y < DEMO_HEIGHT; y += 28) {
    for (let x = 20; x < DEMO_WIDTH; x += 28) {
      ctx.beginPath();
      ctx.arc(x, y, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Main invoice card
  ctx.save();
  drawRoundedRect(ctx, 40, 40, 1000, 600, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // Header accent dot & title
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.arc(82, 84, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#93C5FD';
  ctx.beginPath();
  ctx.arc(86, 80, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 22px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('ACME CLOUD', 104, 84);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 16px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('INVOICE #INV-2026-0419', 268, 85);

  // Paid pill
  drawRoundedRect(ctx, 916, 68, 92, 32, 999);
  ctx.fillStyle = '#DCFCE7';
  ctx.fill();
  ctx.fillStyle = '#166534';
  ctx.font = '700 13px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAID', 962, 84);
  ctx.textAlign = 'left';

  // Header divider
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(72, 134, 936, 1.5);

  // Avatar circle centered at (126, 224), r = 48 -> bounding box (78, 176, 96, 96)
  ctx.save();
  ctx.beginPath();
  ctx.arc(126, 224, 48, 0, Math.PI * 2);
  ctx.clip();
  const avBg = ctx.createLinearGradient(78, 176, 174, 272);
  avBg.addColorStop(0, '#38BDF8');
  avBg.addColorStop(1, '#1D4ED8');
  ctx.fillStyle = avBg;
  ctx.fillRect(78, 176, 96, 96);

  // Simple stylized face illustration inside avatar
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.ellipse(126, 266, 30, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FCD34D';
  ctx.beginPath();
  ctx.arc(126, 214, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(119, 212, 2.8, 0, Math.PI * 2);
  ctx.arc(133, 212, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(126, 219, 7, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(126, 224, 48, 0, Math.PI * 2);
  ctx.stroke();

  // Account details
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 21px system-ui, -apple-system, sans-serif';
  ctx.fillText('Alex Rivera — Senior Ops', 198, 198);

  ctx.fillStyle = '#334155';
  ctx.font = '500 16px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('alex.rivera@example-corp.test', 198, 232);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 15px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('+1 (555) 014-8920', 198, 260);

  // Payment card panel
  drawRoundedRect(ctx, 576, 166, 432, 114, 12);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = '700 11px system-ui, -apple-system, sans-serif';
  ctx.fillText('PAYMENT METHOD (FAKE SAMPLE)', 600, 192);

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 19px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('4242  5501  9876  4242', 600, 226);

  ctx.fillStyle = '#475569';
  ctx.font = '500 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('EXP 08/29  ·  cus_fakeDemo001', 600, 256);

  // API credentials panel
  drawRoundedRect(ctx, 72, 308, 936, 108, 12);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#475569';
  ctx.font = '700 12px system-ui, -apple-system, sans-serif';
  ctx.fillText('LIVE WEBHOOK & API KEY (SYNTHETIC PLACEHOLDER)', 98, 334);

  // Monospace key box at (98, 352, 640, 42) — pre-redacted by reg-2
  drawRoundedRect(ctx, 98, 352, 640, 42, 8);
  ctx.fillStyle = '#E2E8F0';
  ctx.fill();
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '600 17px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('demo_key_FAKE_0000_EXAMPLE_9x8y7z6w5v4u3t2s', 114, 373);

  ctx.fillStyle = '#15803D';
  ctx.font = '600 14px system-ui, -apple-system, sans-serif';
  ctx.fillText('Active · Rotate every 90d', 762, 373);

  // Line items table
  drawRoundedRect(ctx, 72, 444, 936, 152, 10);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(73, 445, 934, 36);
  ctx.fillStyle = '#475569';
  ctx.font = '700 12px system-ui, -apple-system, sans-serif';
  ctx.fillText('DESCRIPTION', 94, 463);
  ctx.fillText('QTY', 620, 463);
  ctx.fillText('UNIT', 720, 463);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT', 984, 463);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#1E293B';
  ctx.font = '500 15px system-ui, -apple-system, sans-serif';
  ctx.fillText('Pro Team Workspace (Annual Plan)', 94, 502);
  ctx.fillText('1', 624, 502);
  ctx.fillText('$480.00', 718, 502);
  ctx.textAlign = 'right';
  ctx.fillText('$480.00', 984, 502);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(92, 522, 896, 1);

  ctx.fillStyle = '#1E293B';
  ctx.fillText('Audit Log Retention Pack (200 GB)', 94, 542);
  ctx.fillText('2', 624, 542);
  ctx.fillText('$24.00', 718, 542);
  ctx.textAlign = 'right';
  ctx.fillText('$48.00', 984, 542);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(73, 560, 934, 35);
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 15px system-ui, -apple-system, sans-serif';
  ctx.fillText('Total Paid', 94, 578);
  ctx.textAlign = 'right';
  ctx.fillText('$528.00 USD', 984, 578);
  ctx.textAlign = 'left';

  // Footer disclaimer
  ctx.fillStyle = '#64748B';
  ctx.font = '500 12px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    'Synthetic invoice screenshot — all names, emails, card digits & keys are placeholder test data.',
    72,
    618,
  );

  const img = ctx.getImageData(0, 0, DEMO_WIDTH, DEMO_HEIGHT);
  return {
    width: DEMO_WIDTH,
    height: DEMO_HEIGHT,
    data: new Uint8ClampedArray(img.data),
  };
}

function drawRegionShapePath(
  ctx: CanvasRenderingContext2D,
  bounds: RectBounds,
  shape: RedactShape,
): void {
  ctx.beginPath();
  if (shape === 'ellipse') {
    ctx.ellipse(
      bounds.x + bounds.w / 2,
      bounds.y + bounds.h / 2,
      bounds.w / 2,
      bounds.h / 2,
      0,
      0,
      Math.PI * 2,
    );
  } else {
    ctx.rect(bounds.x, bounds.y, bounds.w, bounds.h);
  }
}

function getModeLabel(mode: RedactMode, ui: Record<string, string>): string {
  switch (mode) {
    case 'pixelate':
      return ui.modePixelate;
    case 'blur':
      return ui.modeBlur;
    case 'solid':
      return ui.modeSolid;
    case 'scramble':
      return ui.modeScramble;
  }
}

function getShapeLabel(shape: RedactShape, ui: Record<string, string>): string {
  return shape === 'ellipse' ? ui.shapeEllipse : ui.shapeRect;
}

function getColorLabel(color: SolidColorId, ui: Record<string, string>): string {
  switch (color) {
    case 'black':
      return ui.colorBlack;
    case 'slate':
      return ui.colorSlate;
    case 'white':
      return ui.colorWhite;
    case 'amber':
      return ui.colorAmber;
  }
}

function getSecurityLabel(level: SecurityLevel, ui: Record<string, string>): string {
  switch (level) {
    case 'high':
      return ui.securityHigh;
    case 'medium':
      return ui.securityMedium;
    case 'weak':
      return ui.securityWeak;
  }
}

function getSecurityBadgeColor(level: SecurityLevel): string {
  switch (level) {
    case 'high':
      return '#15803D';
    case 'medium':
      return '#B45309';
    case 'weak':
      return '#B91C1C';
  }
}

function formatCoords(region: RedactRegion, lang: LangCode): string {
  const f = (n: number) => formatNumber(lang, Math.round(n));
  return `${f(region.x)}, ${f(region.y)}, ${f(region.w)} × ${f(region.h)}`;
}

export default function App({ lang, ui }: AppProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sourceBufferRef = useRef<PixelBuffer | null>(null);
  const nextIdCounterRef = useRef<number>(3);
  const dragRef = useRef<DragState | null>(null);

  const [sourceMeta, setSourceMeta] = useState<SourceMeta>({
    name: DEMO_FILENAME,
    width: DEMO_WIDTH,
    height: DEMO_HEIGHT,
    isDemo: true,
  });
  const [sourceVersion, setSourceVersion] = useState<number>(0);

  const [history, setHistory] = useState<HistoryState<RedactRegion[]>>(() =>
    createHistory<RedactRegion[]>(createInitialDemoRegions()),
  );
  const regions = history.present;

  const [selectedId, setSelectedId] = useState<string | null>('reg-2');
  const [drawMode, setDrawMode] = useState<RedactMode>('solid');
  const [drawShape, setDrawShape] = useState<RedactShape>('rect');
  const [drawBlockSize, setDrawBlockSize] = useState<number>(DEFAULT_BLOCK_SIZE);
  const [drawBlurRadius, setDrawBlurRadius] = useState<number>(DEFAULT_BLUR_RADIUS);
  const [drawSolidColor, setDrawSolidColor] = useState<SolidColorId>('black');

  const [showOutlines, setShowOutlines] = useState<boolean>(true);
  const [zoomFit, setZoomFit] = useState<boolean>(true);
  const [dragPreview, setDragPreview] = useState<RectBounds | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);

  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');
  const [qualityPct, setQualityPct] = useState<number>(DEFAULT_QUALITY_PCT);

  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [busyExport, setBusyExport] = useState<boolean>(false);
  const [busyCopy, setBusyCopy] = useState<boolean>(false);

  const selectedRegion = useMemo(
    () => regions.find((r) => r.id === selectedId) ?? null,
    [regions, selectedId],
  );

  const stats = useMemo(
    () => computeRedactionStats(regions, sourceMeta.width, sourceMeta.height),
    [regions, sourceMeta.width, sourceMeta.height],
  );

  const exportFilename = useMemo(
    () => buildExportFilename(sourceMeta.name, exportFormat),
    [sourceMeta.name, exportFormat],
  );

  const redactedBuffer = useMemo(() => {
    const src = sourceBufferRef.current;
    if (!src) return null;
    return applyRedactionToBuffer(src, regions);
    // sourceVersion triggers recompute whenever sourceBufferRef.current is replaced
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regions, sourceVersion]);

  const loadDemo = useCallback(() => {
    const buffer = buildDemoSourceBuffer();
    if (!buffer) {
      setErrorMsg(ui.errorCanvasUnavailable);
      return;
    }
    sourceBufferRef.current = buffer;
    nextIdCounterRef.current = 3;
    setSourceMeta({
      name: DEMO_FILENAME,
      width: buffer.width,
      height: buffer.height,
      isDemo: true,
    });
    setSourceVersion((v) => v + 1);
    setHistory(createHistory(createInitialDemoRegions()));
    setSelectedId('reg-2');
    setErrorMsg('');
    setStatusMsg('');
  }, [ui.errorCanvasUnavailable]);

  // Initialize built-in demo screenshot on mount
  useEffect(() => {
    loadDemo();
  }, [loadDemo]);

  // Clear ephemeral status banner after 2.5s
  useEffect(() => {
    if (!statusMsg) return;
    const timer = window.setTimeout(() => setStatusMsg(''), 2500);
    return () => window.clearTimeout(timer);
  }, [statusMsg]);

  // Render clean redacted pixels + interactive editing outlines on display canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !redactedBuffer) return;

    canvas.width = redactedBuffer.width;
    canvas.height = redactedBuffer.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const imageData = new ImageData(
      new Uint8ClampedArray(redactedBuffer.data),
      redactedBuffer.width,
      redactedBuffer.height,
    );
    ctx.putImageData(imageData, 0, 0);

    if (showOutlines) {
      const lineScale = Math.max(1.5, Math.min(4, redactedBuffer.width / 520));
      for (const region of regions) {
        const isSelected = region.id === selectedId;
        if (!region.visible && !isSelected) continue;

        ctx.save();
        drawRegionShapePath(ctx, region, region.shape);
        ctx.lineWidth = isSelected ? lineScale * 1.4 : lineScale;
        ctx.setLineDash(
          isSelected ? [lineScale * 3, lineScale * 2] : [lineScale * 2.5, lineScale * 2.5],
        );
        if (!region.visible) {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.85)';
        } else if (isSelected) {
          ctx.strokeStyle = '#38BDF8';
        } else {
          const level = getModeSecurityLevel(region.mode, region.blockSize);
          ctx.strokeStyle =
            level === 'weak'
              ? 'rgba(239, 68, 68, 0.8)'
              : level === 'medium'
                ? 'rgba(245, 158, 11, 0.8)'
                : 'rgba(34, 197, 94, 0.65)';
        }
        ctx.stroke();

        if (isSelected) {
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
          ctx.fill();
        }
        ctx.restore();
      }
    }

    if (dragPreview && dragPreview.w >= 1 && dragPreview.h >= 1) {
      const lineScale = Math.max(2, Math.min(4, redactedBuffer.width / 480));
      ctx.save();
      drawRegionShapePath(ctx, dragPreview, drawShape);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.fill();
      ctx.lineWidth = lineScale;
      ctx.strokeStyle = '#0EA5E9';
      ctx.setLineDash([lineScale * 3, lineScale * 2]);
      ctx.stroke();
      ctx.restore();
    }
  }, [redactedBuffer, regions, selectedId, showOutlines, dragPreview, drawShape]);

  const commitRegions = useCallback((next: RedactRegion[]) => {
    setHistory((prev) => pushHistory(prev, next));
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      const undone = undoHistory(prev);
      if (selectedId && !undone.present.some((r) => r.id === selectedId)) {
        setSelectedId(null);
      }
      return undone;
    });
  }, [selectedId]);

  const handleRedo = useCallback(() => {
    setHistory((prev) => redoHistory(prev));
  }, []);

  const handleClearAll = useCallback(() => {
    if (regions.length === 0) return;
    commitRegions([]);
    setSelectedId(null);
  }, [regions.length, commitRegions]);

  const handleUpdateRegion = useCallback(
    (id: string, patch: Partial<RedactRegion>) => {
      const next = regions.map((r) => {
        if (r.id !== id) return r;
        const updated: RedactRegion = { ...r, ...patch };
        if (patch.blockSize !== undefined) updated.blockSize = clampBlockSize(patch.blockSize);
        if (patch.blurRadius !== undefined) updated.blurRadius = clampBlurRadius(patch.blurRadius);
        return updated;
      });
      commitRegions(next);
    },
    [regions, commitRegions],
  );

  const handleDeleteRegion = useCallback(
    (id: string) => {
      const next = regions.filter((r) => r.id !== id);
      commitRegions(next);
      if (selectedId === id) setSelectedId(null);
    },
    [regions, selectedId, commitRegions],
  );

  const handleToggleVisible = useCallback(
    (id: string) => {
      const next = regions.map((r) => (r.id === id ? { ...r, visible: !r.visible } : r));
      commitRegions(next);
    },
    [regions, commitRegions],
  );

  // Keyboard shortcuts for Undo / Redo / Delete selected
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) handleRedo();
        else handleUndo();
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        handleRedo();
      } else if ((event.key === 'Delete' || event.key === 'Backspace') && selectedId) {
        event.preventDefault();
        handleDeleteRegion(selectedId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleDeleteRegion, selectedId]);

  const toCanvasCoords = (event: ReactPointerEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0 || !sourceBufferRef.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const pt = toCanvasCoords(event);
    dragRef.current = {
      startX: pt.x,
      startY: pt.y,
      currentX: pt.x,
      currentY: pt.y,
      pointerId: event.pointerId,
      moved: false,
    };
    setDragPreview(null);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const pt = toCanvasCoords(event);
    drag.currentX = pt.x;
    drag.currentY = pt.y;
    const dist = Math.hypot(pt.x - drag.startX, pt.y - drag.startY);
    if (dist > 4) {
      drag.moved = true;
      setDragPreview(
        normalizeRectFromPoints(
          drag.startX,
          drag.startY,
          drag.currentX,
          drag.currentY,
          sourceMeta.width,
          sourceMeta.height,
        ),
      );
    }
  };

  const finishPointerDrag = (event: ReactPointerEvent<HTMLCanvasElement>, cancelled = false) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragPreview(null);

    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // ignore release errors on detached pointers
    }

    if (cancelled) return;

    if (!drag.moved) {
      const hit = findTopRegionAtPoint(regions, drag.startX, drag.startY, true);
      setSelectedId(hit ? hit.id : null);
      return;
    }

    const bounds = normalizeRectFromPoints(
      drag.startX,
      drag.startY,
      drag.currentX,
      drag.currentY,
      sourceMeta.width,
      sourceMeta.height,
    );

    if (bounds.w < MIN_REGION_SIZE || bounds.h < MIN_REGION_SIZE) {
      return;
    }

    const counter = nextIdCounterRef.current;
    nextIdCounterRef.current += 1;
    const id = createRegionId(counter);
    const newRegion: RedactRegion = {
      id,
      x: bounds.x,
      y: bounds.y,
      w: bounds.w,
      h: bounds.h,
      mode: drawMode,
      shape: drawShape,
      blockSize: drawBlockSize,
      blurRadius: drawBlurRadius,
      solidColor: drawSolidColor,
      seed: createSeedFromRect(bounds.x, bounds.y, bounds.w, bounds.h, counter),
      visible: true,
    };

    commitRegions([...regions, newRegion]);
    setSelectedId(id);
  };

  const loadImageFile = useCallback(
    (file: File) => {
      setErrorMsg('');
      const validation = validateImageFileMeta(file);
      if (validation === 'empty') {
        setErrorMsg(ui.errorFileEmpty);
        return;
      }
      if (validation === 'too_large') {
        setErrorMsg(ui.errorFileTooLarge);
        return;
      }
      if (validation === 'unsupported_type') {
        setErrorMsg(ui.errorFileType);
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          if (img.naturalWidth > MAX_IMAGE_DIMENSION || img.naturalHeight > MAX_IMAGE_DIMENSION) {
            setErrorMsg(ui.errorImageTooLargeDim);
            return;
          }
          const off = document.createElement('canvas');
          off.width = img.naturalWidth;
          off.height = img.naturalHeight;
          const ctx = off.getContext('2d', { willReadFrequently: true });
          if (!ctx) {
            setErrorMsg(ui.errorCanvasUnavailable);
            return;
          }
          ctx.drawImage(img, 0, 0);
          const raw = ctx.getImageData(0, 0, off.width, off.height);
          sourceBufferRef.current = {
            width: off.width,
            height: off.height,
            data: new Uint8ClampedArray(raw.data),
          };
          nextIdCounterRef.current = 1;
          setSourceMeta({
            name: file.name || 'screenshot.png',
            width: off.width,
            height: off.height,
            isDemo: false,
          });
          setSourceVersion((v) => v + 1);
          setHistory(createHistory<RedactRegion[]>([]));
          setSelectedId(null);
          setStatusMsg('');
        } catch {
          setErrorMsg(ui.errorImageDecode);
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        setErrorMsg(ui.errorImageDecode);
      };
      img.src = objectUrl;
    },
    [
      ui.errorCanvasUnavailable,
      ui.errorFileEmpty,
      ui.errorFileTooLarge,
      ui.errorFileType,
      ui.errorImageDecode,
      ui.errorImageTooLargeDim,
    ],
  );

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) loadImageFile(file);
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingFile(false);
    const file = event.dataTransfer.files?.[0];
    if (file) loadImageFile(file);
  };

  /**
   * Builds a clean offscreen export canvas strictly from flattened redacted RGBA bytes
   * with zero editing outlines or hidden metadata.
   */
  const renderExportBlob = useCallback(
    async (format: ExportFormat, quality: number): Promise<Blob> => {
      if (!redactedBuffer) {
        throw new Error('no-buffer');
      }
      const rawCanvas = document.createElement('canvas');
      rawCanvas.width = redactedBuffer.width;
      rawCanvas.height = redactedBuffer.height;
      const rawCtx = rawCanvas.getContext('2d');
      if (!rawCtx) {
        throw new Error('no-ctx');
      }
      const imageData = new ImageData(
        new Uint8ClampedArray(redactedBuffer.data),
        redactedBuffer.width,
        redactedBuffer.height,
      );
      rawCtx.putImageData(imageData, 0, 0);

      let exportCanvas = rawCanvas;
      if (format === 'jpeg') {
        const flat = document.createElement('canvas');
        flat.width = redactedBuffer.width;
        flat.height = redactedBuffer.height;
        const flatCtx = flat.getContext('2d');
        if (flatCtx) {
          flatCtx.fillStyle = '#FFFFFF';
          flatCtx.fillRect(0, 0, flat.width, flat.height);
          flatCtx.drawImage(rawCanvas, 0, 0);
          exportCanvas = flat;
        }
      }

      const mime = getExportMime(format);
      const q = format === 'png' ? undefined : clampQualityPct(quality) / 100;

      return await new Promise<Blob>((resolve, reject) => {
        exportCanvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error('blob-failed'));
          },
          mime,
          q,
        );
      });
    },
    [redactedBuffer],
  );

  const handleDownload = async () => {
    setErrorMsg('');
    setBusyExport(true);
    try {
      const blob = await renderExportBlob(exportFormat, qualityPct);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = exportFilename;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      setErrorMsg(ui.errorExport);
    } finally {
      setBusyExport(false);
    }
  };

  const handleCopyImage = async () => {
    setErrorMsg('');
    setBusyCopy(true);
    try {
      if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
        setErrorMsg(ui.errorCopyImage);
        return;
      }
      const blob = await renderExportBlob('png', 100);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setStatusMsg(ui.copiedStatus);
    } catch {
      setErrorMsg(ui.errorCopyImage);
    } finally {
      setBusyCopy(false);
    }
  };

  const activeConfigMode = selectedRegion ? selectedRegion.mode : drawMode;
  const activeConfigShape = selectedRegion ? selectedRegion.shape : drawShape;
  const activeConfigBlockSize = selectedRegion ? selectedRegion.blockSize : drawBlockSize;
  const activeConfigBlurRadius = selectedRegion ? selectedRegion.blurRadius : drawBlurRadius;
  const activeConfigSolidColor = selectedRegion ? selectedRegion.solidColor : drawSolidColor;
  const activeSecurityLevel = getModeSecurityLevel(activeConfigMode, activeConfigBlockSize);

  const setActiveMode = (mode: RedactMode) => {
    if (selectedRegion) handleUpdateRegion(selectedRegion.id, { mode });
    else setDrawMode(mode);
  };

  const setActiveShape = (shape: RedactShape) => {
    if (selectedRegion) handleUpdateRegion(selectedRegion.id, { shape });
    else setDrawShape(shape);
  };

  const setActiveBlockSize = (blockSize: number) => {
    const safe = clampBlockSize(blockSize);
    if (selectedRegion) handleUpdateRegion(selectedRegion.id, { blockSize: safe });
    else setDrawBlockSize(safe);
  };

  const setActiveBlurRadius = (blurRadius: number) => {
    const safe = clampBlurRadius(blurRadius);
    if (selectedRegion) handleUpdateRegion(selectedRegion.id, { blurRadius: safe });
    else setDrawBlurRadius(safe);
  };

  const setActiveSolidColor = (solidColor: SolidColorId) => {
    if (selectedRegion) handleUpdateRegion(selectedRegion.id, { solidColor });
    else setDrawSolidColor(solidColor);
  };

  const redoEnabled = canRedo(history);
  const undoEnabled = canUndo(history);

  return (
    <div className="stack">
      <div className="panel stack">
        <div className="row" style={{ gap: '0.75rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <span
            className="meta"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <IconShieldCheck size={17} aria-hidden />
            {ui.privacyBadge}
          </span>
          {sourceMeta.isDemo && (
            <span
              className="meta"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <IconPhoto size={16} aria-hidden />
              {ui.demoBadge}
            </span>
          )}
        </div>

        <div
          className="row"
          style={{
            gap: '0.6rem',
            alignItems: 'flex-start',
            padding: '0.75rem 0.9rem',
            borderRadius: '0.65rem',
            border: '1px solid rgba(245, 158, 11, 0.45)',
            background: 'rgba(245, 158, 11, 0.08)',
          }}
        >
          <IconAlertTriangle size={19} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
          <div>
            <strong>{ui.securityWarningTitle}</strong>
            <div className="meta">{ui.securityWarningBody}</div>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="panel"
          style={{
            borderColor: 'rgba(239, 68, 68, 0.55)',
            background: 'rgba(239, 68, 68, 0.08)',
            display: 'flex',
            gap: '0.55rem',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ display: 'inline-flex', gap: '0.45rem', alignItems: 'center' }}>
            <IconAlertTriangle size={18} aria-hidden />
            {errorMsg}
          </span>
          <button
            type="button"
            className="btn"
            aria-label={ui.deselectButton}
            onClick={() => setErrorMsg('')}
          >
            <IconX size={16} aria-hidden />
          </button>
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          aria-live="polite"
          className="panel"
          style={{
            borderColor: 'rgba(34, 197, 94, 0.5)',
            background: 'rgba(34, 197, 94, 0.08)',
            display: 'inline-flex',
            gap: '0.45rem',
            alignItems: 'center',
          }}
        >
          <IconCheck size={18} aria-hidden />
          {statusMsg}
        </div>
      )}

      <div className="split">
        <div className="stack">
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2>{ui.editorHeading}</h2>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  disabled={!undoEnabled}
                  onClick={handleUndo}
                  title={ui.undoButton}
                >
                  <IconArrowBackUp size={17} aria-hidden />
                  {ui.undoButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!redoEnabled}
                  onClick={handleRedo}
                  title={ui.redoButton}
                >
                  <IconRefresh size={17} aria-hidden />
                  {ui.redoButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={regions.length === 0}
                  onClick={handleClearAll}
                >
                  <IconEraser size={17} aria-hidden />
                  {ui.clearAllButton}
                </button>
              </div>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <input
                  type="checkbox"
                  checked={showOutlines}
                  onChange={(e) => setShowOutlines(e.target.checked)}
                />
                <span>{ui.toggleOutlines}</span>
              </label>

              <button
                type="button"
                className="btn"
                onClick={() => setZoomFit((prev) => !prev)}
              >
                {zoomFit ? ui.zoomActual : ui.zoomFit}
              </button>

              <span className="meta">
                {ui.drawModeTip}{' '}
                <strong>
                  {getModeLabel(drawMode, ui)} · {getShapeLabel(drawShape, ui)}
                </strong>
              </span>
            </div>

            <div
              style={{
                overflow: 'auto',
                borderRadius: '0.65rem',
                border: '1px solid var(--border, rgba(148, 163, 184, 0.35))',
                background: '#0B1120',
                padding: '0.5rem',
                textAlign: 'center',
              }}
            >
              <canvas
                ref={canvasRef}
                aria-label={ui.canvasAria}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={(e) => finishPointerDrag(e, false)}
                onPointerCancel={(e) => finishPointerDrag(e, true)}
                style={{
                  display: 'inline-block',
                  maxWidth: zoomFit ? '100%' : 'none',
                  height: 'auto',
                  cursor: 'crosshair',
                  touchAction: 'none',
                  borderRadius: '0.35rem',
                }}
              />
            </div>

            <p className="meta" style={{ margin: 0 }}>
              {ui.canvasHint}
            </p>

            <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))' }}>
              <div className="stat">
                <span className="meta">{ui.statResolution}</span>
                <strong dir="ltr">
                  {formatNumber(lang, sourceMeta.width)} × {formatNumber(lang, sourceMeta.height)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statRegions}</span>
                <strong>{formatNumber(lang, stats.visibleRegions)}</strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statCoverage}</span>
                <strong>{formatPercent(lang, stats.coverageFraction)}</strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statSecurity}</span>
                <strong>
                  {formatNumber(lang, stats.highSecurityCount)} /{' '}
                  {formatNumber(lang, stats.visibleRegions)}
                </strong>
              </div>
            </div>

            {stats.weakBlurCount > 0 ? (
              <div
                className="meta"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  color: '#B91C1C',
                }}
              >
                <IconAlertTriangle size={17} aria-hidden style={{ flexShrink: 0 }} />
                <span>
                  {ui.weakBlurAlertPrefix} {formatNumber(lang, stats.weakBlurCount)}{' '}
                  {ui.weakBlurAlertSuffix}
                </span>
              </div>
            ) : (
              stats.visibleRegions > 0 &&
              stats.mediumSecurityCount === 0 && (
                <div
                  className="meta"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    color: '#15803D',
                  }}
                >
                  <IconLock size={16} aria-hidden style={{ flexShrink: 0 }} />
                  <span>{ui.allStrongNotice}</span>
                </div>
              )
            )}
          </div>

          <div className="panel stack">
            <h2>{ui.regionsHeading}</h2>
            {regions.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.noRegions}
              </p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colRegion}</th>
                      <th>{ui.colCoords}</th>
                      <th>{ui.colMode}</th>
                      <th>{ui.colActions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {regions.map((region, idx) => {
                      const isSelected = region.id === selectedId;
                      const sec = getModeSecurityLevel(region.mode, region.blockSize);
                      return (
                        <tr
                          key={region.id}
                          onClick={() => setSelectedId(region.id)}
                          style={{
                            cursor: 'pointer',
                            background: isSelected ? 'rgba(56, 189, 248, 0.12)' : undefined,
                            opacity: region.visible ? 1 : 0.65,
                          }}
                        >
                          <td>
                            <button
                              type="button"
                              className="btn"
                              aria-label={`${ui.selectRegionAria} ${idx + 1}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedId(region.id);
                              }}
                              style={{ padding: '0.2rem 0.5rem' }}
                            >
                              {ui.regionItemPrefix} {formatNumber(lang, idx + 1)}
                            </button>
                          </td>
                          <td>
                            <code className="output" dir="ltr">
                              {formatCoords(region, lang)}
                            </code>
                          </td>
                          <td>
                            <span style={{ display: 'inline-flex', flexDirection: 'column', gap: '0.15rem' }}>
                              <span>
                                {getModeLabel(region.mode, ui)} · {getShapeLabel(region.shape, ui)}
                              </span>
                              <span
                                className="meta"
                                style={{ color: getSecurityBadgeColor(sec), fontSize: '0.8em' }}
                              >
                                {region.visible ? getSecurityLabel(sec, ui) : ui.hiddenTag}
                              </span>
                            </span>
                          </td>
                          <td>
                            <div className="actions" style={{ gap: '0.35rem' }}>
                              <button
                                type="button"
                                className="btn"
                                aria-label={region.visible ? ui.hideRegionAria : ui.showRegionAria}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleVisible(region.id);
                                }}
                                style={{ padding: '0.3rem 0.5rem' }}
                              >
                                {region.visible ? (
                                  <IconEye size={16} aria-hidden />
                                ) : (
                                  <IconEyeOff size={16} aria-hidden />
                                )}
                              </button>
                              <button
                                type="button"
                                className="btn"
                                aria-label={ui.deleteRegionAria}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteRegion(region.id);
                                }}
                                style={{ padding: '0.3rem 0.5rem' }}
                              >
                                <IconTrash size={16} aria-hidden />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="stack">
          <div
            className="panel stack"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={handleDrop}
            style={{
              borderStyle: isDraggingFile ? 'dashed' : undefined,
              borderColor: isDraggingFile ? '#0EA5E9' : undefined,
            }}
          >
            <h2>{ui.sourceHeading}</h2>
            <p className="meta" style={{ margin: 0 }}>
              {ui.dropPrompt}
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_EXTENSIONS}
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconPhotoUp size={18} aria-hidden />
                {ui.chooseFile}
              </button>
              <button type="button" className="btn" onClick={loadDemo}>
                <IconUpload size={17} aria-hidden />
                {ui.loadDemo}
              </button>
            </div>
            <div className="meta">
              {ui.fileLoadedLabel}: <code dir="ltr">{sourceMeta.name}</code>
            </div>
            <div className="meta">{ui.formatsHint}</div>
          </div>

          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconAdjustments size={19} aria-hidden />
                {selectedRegion ? ui.selectedHeading : ui.toolHeading}
              </h2>
              {selectedRegion && (
                <button type="button" className="btn" onClick={() => setSelectedId(null)}>
                  {ui.deselectButton}
                </button>
              )}
            </div>

            {selectedRegion && (
              <div className="meta">
                {ui.colCoords}: <code dir="ltr">{formatCoords(selectedRegion, lang)}</code>
              </div>
            )}

            <label>
              <span>{ui.modeLabel}</span>
              <select
                value={activeConfigMode}
                onChange={(e) => setActiveMode(e.target.value as RedactMode)}
              >
                {REDACT_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {getModeLabel(mode, ui)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>{ui.shapeLabel}</span>
              <select
                value={activeConfigShape}
                onChange={(e) => setActiveShape(e.target.value as RedactShape)}
              >
                {REDACT_SHAPES.map((shape) => (
                  <option key={shape} value={shape}>
                    {getShapeLabel(shape, ui)}
                  </option>
                ))}
              </select>
            </label>

            {activeConfigMode === 'pixelate' && (
              <Range
                label={ui.blockSizeLabel}
                value={activeConfigBlockSize}
                min={MIN_BLOCK_SIZE}
                max={MAX_BLOCK_SIZE}
                step={2}
                unit={ui.pxUnit}
                onChange={setActiveBlockSize}
              />
            )}

            {activeConfigMode === 'blur' && (
              <Range
                label={ui.blurRadiusLabel}
                value={activeConfigBlurRadius}
                min={MIN_BLUR_RADIUS}
                max={MAX_BLUR_RADIUS}
                step={2}
                unit={ui.pxUnit}
                onChange={setActiveBlurRadius}
              />
            )}

            {activeConfigMode === 'solid' && (
              <div className="stack" style={{ gap: '0.4rem' }}>
                <span>{ui.solidColorLabel}</span>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  {SOLID_COLOR_IDS.map((colorId) => {
                    const active = activeConfigSolidColor === colorId;
                    return (
                      <button
                        key={colorId}
                        type="button"
                        className={active ? 'btn primary' : 'btn'}
                        onClick={() => setActiveSolidColor(colorId)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                      >
                        <span
                          aria-hidden
                          style={{
                            width: '0.85rem',
                            height: '0.85rem',
                            borderRadius: '999px',
                            background: SOLID_COLOR_HEX[colorId],
                            border: '1px solid rgba(148, 163, 184, 0.7)',
                            display: 'inline-block',
                          }}
                        />
                        {getColorLabel(colorId, ui)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div
              className="meta"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                color: getSecurityBadgeColor(activeSecurityLevel),
              }}
            >
              <IconInfoCircle size={17} aria-hidden style={{ flexShrink: 0 }} />
              <span>
                {ui.securityLabel}: <strong>{getSecurityLabel(activeSecurityLevel, ui)}</strong>
              </span>
            </div>

            {selectedRegion && (
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleToggleVisible(selectedRegion.id)}
                >
                  {selectedRegion.visible ? (
                    <IconEyeOff size={17} aria-hidden />
                  ) : (
                    <IconEye size={17} aria-hidden />
                  )}
                  {selectedRegion.visible ? ui.hideRegionAria : ui.showRegionAria}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleDeleteRegion(selectedRegion.id)}
                >
                  <IconTrash size={17} aria-hidden />
                  {ui.deleteRegionAria}
                </button>
              </div>
            )}
          </div>

          <div className="panel stack">
            <h2>{ui.exportHeading}</h2>
            <p className="meta" style={{ margin: 0 }}>
              {ui.exifStripNote}
            </p>

            <label>
              <span>{ui.formatLabel}</span>
              <select
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
              >
                {EXPORT_FORMATS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt === 'png' ? ui.formatPng : fmt === 'jpeg' ? ui.formatJpeg : ui.formatWebp}
                  </option>
                ))}
              </select>
            </label>

            {exportFormat !== 'png' && (
              <Range
                label={ui.qualityLabel}
                value={qualityPct}
                min={MIN_QUALITY_PCT}
                max={MAX_QUALITY_PCT}
                step={2}
                unit={ui.percentUnit}
                onChange={(v) => setQualityPct(clampQualityPct(v))}
              />
            )}

            <div className="meta">
              {ui.exportFilenameLabel}:{' '}
              <code className="output" dir="ltr">
                {exportFilename}
              </code>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                disabled={!redactedBuffer || busyExport}
                onClick={handleDownload}
              >
                <IconDownload size={18} aria-hidden />
                {busyExport ? ui.exportingLabel : ui.downloadButton}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!redactedBuffer || busyCopy}
                onClick={handleCopyImage}
              >
                <IconCopy size={18} aria-hidden />
                {busyCopy ? ui.copyingLabel : ui.copyImageButton}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
