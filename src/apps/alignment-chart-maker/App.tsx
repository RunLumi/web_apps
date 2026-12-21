import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  IconAlertTriangle,
  IconArrowDown,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUp,
  IconArrowsExchange,
  IconCheck,
  IconDownload,
  IconEraser,
  IconFileUpload,
  IconInfoCircle,
  IconLayoutGrid,
  IconPalette,
  IconPhoto,
  IconPhotoUp,
  IconRestore,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ALIGNMENT_THEMES,
  applyAxisPreset,
  AXIS_PRESET_IDS,
  BADGE_COLORS,
  changeGridSize,
  clearCell,
  clearCellImage,
  computeChartStats,
  computeExportLayout,
  computeResizedDimensions,
  contrastTextColor,
  createPresetChart,
  EXPORT_SCALE_OPTIONS,
  EXPORT_WIDTH_OPTIONS,
  formatMarkdownTable,
  formatPlainTextSummary,
  getAlignmentLabel,
  getCellAt,
  getMonogram,
  getThemePalette,
  GRID_SIZES,
  IMAGE_RESIZE_MAX_PX,
  isAcceptedImageFile,
  isValidHexColor,
  MAX_CELL_CAPTION_LENGTH,
  MAX_CELL_TITLE_LENGTH,
  MAX_HEADER_LENGTH,
  MAX_IMAGE_FILE_BYTES,
  MAX_SUBTITLE_LENGTH,
  MAX_TITLE_LENGTH,
  normalizeHexColor,
  parseChartJson,
  PRESET_IDS,
  serializeChartJson,
  shiftCell,
  slugifyFilename,
  swapCells,
  updateCell,
  updateChartMeta,
  updateColHeader,
  updateRowHeader,
  updateStyle,
  type AlignmentCell,
  type AlignmentChartState,
  type AlignmentTheme,
  type AxisPresetId,
  type ChartJsonErrorCode,
  type ExportScale,
  type ExportWidth,
  type GridSize,
  type ImageFit,
  type PresetId,
  type ThemePalette,
} from './alignment';

type NoticeTone = 'info' | 'success' | 'error';
type Notice = { tone: NoticeTone; message: string };
type SummaryTab = 'markdown' | 'plain';

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('decode-error'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('read-error'));
    };
    reader.onerror = () => reject(new Error('read-error'));
    reader.readAsDataURL(file);
  });
}

async function resizeImageFileToDataUrl(file: File): Promise<string> {
  const rawUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawUrl);
  const dims = computeResizedDimensions(img.naturalWidth, img.naturalHeight, IMAGE_RESIZE_MAX_PX);
  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas-error');
  ctx.drawImage(img, 0, 0, dims.width, dims.height);
  const webp = canvas.toDataURL('image/webp', 0.88);
  if (webp.startsWith('data:image/webp;base64,')) return webp;
  return canvas.toDataURL('image/png');
}

function drawFittedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  fit: ImageFit,
): void {
  const srcRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const dstRatio = w / Math.max(1, h);

  if (fit === 'contain') {
    let drawW = w;
    let drawH = h;
    if (srcRatio > dstRatio) {
      drawH = w / srcRatio;
    } else {
      drawW = h * srcRatio;
    }
    const dx = x + (w - drawW) / 2;
    const dy = y + (h - drawH) / 2;
    ctx.drawImage(img, dx, dy, drawW, drawH);
    return;
  }

  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (srcRatio > dstRatio) {
    sw = img.naturalHeight * dstRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / dstRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const words = trimmed.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else if (!current) {
      lines.push(word);
    } else {
      lines.push(current);
      current = word;
    }
    if (lines.length === maxLines) break;
  }
  if (lines.length < maxLines && current) {
    lines.push(current);
  }

  if (lines.length === 0) return [];
  if (lines.length > maxLines) {
    lines.length = maxLines;
  }
  const lastIdx = lines.length - 1;
  let last = lines[lastIdx];
  const hadOverflow =
    words.length > lines.join(' ').split(/\s+/).length ||
    ctx.measureText(last).width > maxWidth;
  if (hadOverflow) {
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[lastIdx] = `${last}…`;
  }
  return lines;
}

function hexWithAlpha(hex: string, alpha: number): string {
  const normalized = normalizeHexColor(hex) ?? '#64748B';
  const r = Number.parseInt(normalized.slice(1, 3), 16);
  const g = Number.parseInt(normalized.slice(3, 5), 16);
  const b = Number.parseInt(normalized.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

async function renderChartToPngBlob(
  chart: AlignmentChartState,
  palette: ThemePalette,
): Promise<Blob> {
  const layout = computeExportLayout(chart);
  const canvas = document.createElement('canvas');
  canvas.width = layout.pixelWidth;
  canvas.height = layout.pixelHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas-error');

  ctx.scale(layout.scale, layout.scale);

  const fontStack =
    '"Inter", "Segoe UI", system-ui, -apple-system, "Noto Sans", sans-serif';
  const radius = chart.style.roundedCorners ? (chart.gridSize === 5 ? 8 : 14) : 0;
  const borderWidth = chart.style.theme === 'high-contrast' ? 2.5 : 1.5;

  // Board background
  ctx.fillStyle = palette.boardBg;
  ctx.fillRect(0, 0, layout.width, layout.height);

  // Subtle decorative top bar on editorial dark/blueprint themes
  ctx.fillStyle = palette.accent;
  ctx.fillRect(layout.padding, 0, layout.width - layout.padding * 2, 4);

  // Title & Subtitle
  const titleText = chart.title.trim();
  const subtitleText = chart.subtitle.trim();
  if (titleText || subtitleText) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const cx = layout.width / 2;
    if (titleText && subtitleText) {
      ctx.fillStyle = palette.titleColor;
      ctx.font = `800 ${chart.gridSize === 5 ? 30 : 36}px ${fontStack}`;
      const titleLines = wrapCanvasText(ctx, titleText, layout.width - layout.padding * 2, 1);
      ctx.fillText(titleLines[0] ?? '', cx, layout.padding + 26);

      ctx.fillStyle = palette.subtitleColor;
      ctx.font = `500 17px ${fontStack}`;
      const subLines = wrapCanvasText(ctx, subtitleText, layout.width - layout.padding * 2, 1);
      ctx.fillText(subLines[0] ?? '', cx, layout.padding + 64);
    } else if (titleText) {
      ctx.fillStyle = palette.titleColor;
      ctx.font = `800 34px ${fontStack}`;
      const titleLines = wrapCanvasText(ctx, titleText, layout.width - layout.padding * 2, 1);
      ctx.fillText(titleLines[0] ?? '', cx, layout.padding + 28);
    } else {
      ctx.fillStyle = palette.subtitleColor;
      ctx.font = `500 19px ${fontStack}`;
      const subLines = wrapCanvasText(ctx, subtitleText, layout.width - layout.padding * 2, 1);
      ctx.fillText(subLines[0] ?? '', cx, layout.padding + 28);
    }
  }

  // Corner & Headers
  if (chart.style.showAxes) {
    if (layout.cornerRect) {
      const cr = layout.cornerRect;
      drawRoundedRectPath(ctx, cr.x, cr.y, cr.width, cr.height, Math.min(radius, 10));
      ctx.fillStyle = palette.surfaceBg;
      ctx.fill();
      if (chart.style.showBorders) {
        ctx.strokeStyle = palette.border;
        ctx.lineWidth = borderWidth;
        ctx.stroke();
      }
      ctx.strokeStyle = hexWithAlpha(palette.accent, 0.45);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cr.x + 12, cr.y + cr.height - 10);
      ctx.lineTo(cr.x + cr.width - 12, cr.y + 10);
      ctx.stroke();
    }

    layout.colHeaderRects.forEach((rect, col) => {
      drawRoundedRectPath(ctx, rect.x, rect.y, rect.width, rect.height, Math.min(radius, 10));
      ctx.fillStyle = palette.headerBg;
      ctx.fill();
      if (chart.style.showBorders) {
        ctx.strokeStyle = palette.border;
        ctx.lineWidth = borderWidth;
        ctx.stroke();
      }
      const label = (chart.colHeaders[col] ?? '').trim().toUpperCase();
      ctx.fillStyle = palette.headerText;
      ctx.font = `800 ${chart.gridSize === 5 ? 13 : 16}px ${fontStack}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lines = wrapCanvasText(ctx, label, rect.width - 16, 2);
      if (lines.length === 1) {
        ctx.fillText(lines[0], rect.x + rect.width / 2, rect.y + rect.height / 2);
      } else if (lines.length === 2) {
        const lh = chart.gridSize === 5 ? 14 : 18;
        ctx.fillText(lines[0], rect.x + rect.width / 2, rect.y + rect.height / 2 - lh / 2);
        ctx.fillText(lines[1], rect.x + rect.width / 2, rect.y + rect.height / 2 + lh / 2);
      }
    });

    layout.rowHeaderRects.forEach((rect, row) => {
      drawRoundedRectPath(ctx, rect.x, rect.y, rect.width, rect.height, Math.min(radius, 10));
      ctx.fillStyle = palette.headerBg;
      ctx.fill();
      if (chart.style.showBorders) {
        ctx.strokeStyle = palette.border;
        ctx.lineWidth = borderWidth;
        ctx.stroke();
      }
      const label = (chart.rowHeaders[row] ?? '').trim().toUpperCase();
      ctx.fillStyle = palette.headerText;
      ctx.font = `800 ${chart.gridSize === 5 ? 12 : 15}px ${fontStack}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lines = wrapCanvasText(ctx, label, rect.width - 16, 3);
      const lh = chart.gridSize === 5 ? 15 : 19;
      const startY = rect.y + rect.height / 2 - ((lines.length - 1) * lh) / 2;
      lines.forEach((line, idx) => {
        ctx.fillText(line, rect.x + rect.width / 2, startY + idx * lh);
      });
    });
  }

  // Preload cell images in parallel
  const loadedImages = new Map<string, HTMLImageElement>();
  await Promise.all(
    chart.cells.map(async (cell) => {
      if (!cell.imageDataUrl) return;
      try {
        const img = await loadImageElement(cell.imageDataUrl);
        loadedImages.set(cell.id, img);
      } catch {
        // Skip broken decode gracefully
      }
    }),
  );

  // Draw Cells
  const innerPad = chart.gridSize === 5 ? 8 : 14;
  for (const item of layout.cellRects) {
    const cell = getCellAt(chart, item.row, item.col);
    if (!cell) continue;
    const { x, y, width: cw, height: ch } = item.rect;

    // Cell card base
    drawRoundedRectPath(ctx, x, y, cw, ch, radius);
    ctx.fillStyle = palette.cellBg;
    ctx.fill();
    if (chart.style.showBorders) {
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = borderWidth;
      ctx.stroke();
    }

    // Accent strip on top edge inside clip
    ctx.save();
    drawRoundedRectPath(ctx, x, y, cw, ch, radius);
    ctx.clip();
    ctx.fillStyle = cell.color;
    ctx.fillRect(x, y, cw, chart.gridSize === 5 ? 3 : 4);
    ctx.restore();

    let cursorY = y + innerPad;

    // Optional alignment label
    if (chart.style.showCellLabels) {
      const alignLabel = getAlignmentLabel(chart, item.row, item.col).toUpperCase();
      ctx.fillStyle = palette.mutedText;
      ctx.font = `700 ${chart.gridSize === 5 ? 9 : 11}px ${fontStack}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const labelLines = wrapCanvasText(ctx, alignLabel, cw - innerPad * 2, 1);
      ctx.fillText(labelLines[0] ?? '', x + innerPad, cursorY + (chart.gridSize === 5 ? 6 : 9));
      cursorY += chart.gridSize === 5 ? 20 : 26;
    }

    // Media Box (Photo or Styled Monogram Tile)
    const mediaX = x + innerPad;
    const mediaW = cw - innerPad * 2;
    const mediaH = layout.mediaHeight;
    const mediaRadius = chart.style.roundedCorners ? (chart.gridSize === 5 ? 6 : 10) : 0;

    ctx.save();
    drawRoundedRectPath(ctx, mediaX, cursorY, mediaW, mediaH, mediaRadius);
    ctx.fillStyle = hexWithAlpha(cell.color, palette.isDark ? 0.16 : 0.14);
    ctx.fill();
    ctx.clip();

    const img = loadedImages.get(cell.id);
    if (img) {
      if (cell.imageFit === 'contain') {
        ctx.fillStyle = palette.surfaceBg;
        ctx.fillRect(mediaX, cursorY, mediaW, mediaH);
      }
      drawFittedImage(ctx, img, mediaX, cursorY, mediaW, mediaH, cell.imageFit);
    } else {
      // Soft radial spotlight behind crisp monogram badge
      const grad = ctx.createRadialGradient(
        mediaX + mediaW / 2,
        cursorY + mediaH / 2,
        Math.min(mediaW, mediaH) * 0.08,
        mediaX + mediaW / 2,
        cursorY + mediaH / 2,
        Math.max(mediaW, mediaH) * 0.72,
      );
      grad.addColorStop(0, hexWithAlpha(cell.color, palette.isDark ? 0.34 : 0.25));
      grad.addColorStop(1, hexWithAlpha(cell.color, palette.isDark ? 0.06 : 0.05));
      ctx.fillStyle = grad;
      ctx.fillRect(mediaX, cursorY, mediaW, mediaH);

      const badgeSize = Math.min(mediaW, mediaH) * (chart.gridSize === 5 ? 0.62 : 0.56);
      const bx = mediaX + (mediaW - badgeSize) / 2;
      const by = cursorY + (mediaH - badgeSize) / 2;
      drawRoundedRectPath(ctx, bx, by, badgeSize, badgeSize, badgeSize * 0.28);
      ctx.fillStyle = cell.color;
      ctx.fill();

      ctx.fillStyle = contrastTextColor(cell.color);
      ctx.font = `800 ${Math.round(badgeSize * 0.42)}px ${fontStack}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        getMonogram(cell.title, '·'),
        mediaX + mediaW / 2,
        cursorY + mediaH / 2 + 1,
      );
    }
    ctx.restore();

    if (chart.style.showBorders) {
      drawRoundedRectPath(ctx, mediaX, cursorY, mediaW, mediaH, mediaRadius);
      ctx.strokeStyle = hexWithAlpha(cell.color, 0.45);
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    cursorY += mediaH + (chart.gridSize === 5 ? 8 : 12);

    // Cell Title
    const cellTitleText = cell.title.trim();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = cellTitleText ? palette.cellTitle : palette.mutedText;
    ctx.font = `700 ${chart.gridSize === 5 ? 12 : 17}px ${fontStack}`;
    const titleLines = wrapCanvasText(ctx, cellTitleText || '—', cw - innerPad * 2, 1);
    ctx.fillText(titleLines[0] ?? '—', x + cw / 2, cursorY);
    cursorY += chart.gridSize === 5 ? 20 : 28;

    // Optional Caption
    if (chart.style.showCaptions && cell.caption.trim()) {
      ctx.fillStyle = palette.cellCaption;
      ctx.font = `400 ${chart.gridSize === 5 ? 10 : 13}px ${fontStack}`;
      const capLines = wrapCanvasText(ctx, cell.caption, cw - innerPad * 2, 2);
      const capLh = chart.gridSize === 5 ? 13 : 17;
      capLines.forEach((line, idx) => {
        ctx.fillText(line, x + cw / 2, cursorY + idx * capLh);
      });
    }
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('blob-error'));
      },
      'image/png',
      1,
    );
  });
}

function getJsonErrorMessage(code: ChartJsonErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'empty':
      return ui.errorJsonEmpty;
    case 'too-large':
      return ui.errorJsonTooLarge;
    case 'invalid-json':
      return ui.errorJsonInvalid;
    case 'not-object':
      return ui.errorJsonNotObject;
    case 'bad-version':
      return ui.errorJsonVersion;
    case 'bad-grid-size':
      return ui.errorJsonGridSize;
    case 'bad-headers':
      return ui.errorJsonHeaders;
    case 'bad-cells':
      return ui.errorJsonCells;
    case 'bad-image-url':
      return ui.errorJsonImageUrl;
    case 'bad-style':
      return ui.errorJsonStyle;
  }
}

function getPresetLabel(id: PresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'dnd-dev':
      return ui.presetDndDev;
    case 'quadrant-matrix':
      return ui.presetQuadrant;
    case 'sandwich-meme':
      return ui.presetSandwich;
    case 'blank-3x3':
      return ui.presetBlank;
  }
}

function getGridSizeLabel(size: GridSize, ui: Record<string, string>): string {
  if (size === 2) return ui.gridSize2;
  if (size === 3) return ui.gridSize3;
  return ui.gridSize5;
}

function getAxisPresetLabel(id: AxisPresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'classic-dnd':
      return ui.axisClassicDnd;
    case 'quadrant-impact':
      return ui.axisQuadrantImpact;
    case 'sandwich-purist':
      return ui.axisSandwichPurist;
    case 'agree-disagree':
      return ui.axisAgreeDisagree;
  }
}

function getThemeLabel(id: AlignmentTheme, ui: Record<string, string>): string {
  switch (id) {
    case 'dark-parchment':
      return ui.themeDarkParchment;
    case 'studio-dark':
      return ui.themeStudioDark;
    case 'light-editorial':
      return ui.themeLightEditorial;
    case 'blueprint':
      return ui.themeBlueprint;
    case 'warm-cream':
      return ui.themeWarmCream;
    case 'high-contrast':
      return ui.themeHighContrast;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;

  const [chart, setChart] = useState<AlignmentChartState>(() => createPresetChart('dnd-dev'));
  const [selectedCellId, setSelectedCellId] = useState<string>('r0c0');
  const [swapSourceId, setSwapSourceId] = useState<string | null>(null);
  const [draggedCellId, setDraggedCellId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [hexDraft, setHexDraft] = useState<string>('#10B981');
  const [summaryTab, setSummaryTab] = useState<SummaryTab>('markdown');
  const [exporting, setExporting] = useState<boolean>(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const palette = useMemo(() => getThemePalette(chart.style.theme), [chart.style.theme]);
  const stats = useMemo(() => computeChartStats(chart), [chart]);
  const exportLayout = useMemo(() => computeExportLayout(chart), [chart]);

  const selectedCell: AlignmentCell | null = useMemo(
    () => chart.cells.find((c) => c.id === selectedCellId) ?? chart.cells[0] ?? null,
    [chart.cells, selectedCellId],
  );

  const summaryText = useMemo(
    () => (summaryTab === 'markdown' ? formatMarkdownTable(chart) : formatPlainTextSummary(chart)),
    [chart, summaryTab],
  );

  const selectCell = useCallback(
    (cell: AlignmentCell) => {
      setSelectedCellId(cell.id);
      setHexDraft(cell.color);
    },
    [],
  );

  const handleLoadPreset = (presetId: PresetId) => {
    const next = createPresetChart(presetId);
    setChart(next);
    setSelectedCellId(next.cells[0].id);
    setHexDraft(next.cells[0].color);
    setSwapSourceId(null);
    setNotice({ tone: 'info', message: ui.statusPresetLoaded });
  };

  const handleGridSizeChange = (size: GridSize) => {
    const next = changeGridSize(chart, size);
    setChart(next);
    if (!next.cells.some((c) => c.id === selectedCellId) && next.cells[0]) {
      setSelectedCellId(next.cells[0].id);
      setHexDraft(next.cells[0].color);
    }
    setSwapSourceId(null);
  };

  const handleCellClick = (cell: AlignmentCell) => {
    if (swapSourceId) {
      if (swapSourceId === cell.id) {
        setSwapSourceId(null);
        setNotice({ tone: 'info', message: ui.swapCancelledStatus });
        return;
      }
      setChart((prev) => swapCells(prev, swapSourceId, cell.id));
      selectCell(cell);
      setSwapSourceId(null);
      setNotice({ tone: 'success', message: ui.swapDoneStatus });
      return;
    }
    selectCell(cell);
  };

  const handleToggleSwapMode = () => {
    if (swapSourceId) {
      setSwapSourceId(null);
      setNotice({ tone: 'info', message: ui.swapCancelledStatus });
    } else if (selectedCell) {
      setSwapSourceId(selectedCell.id);
    }
  };

  const handleShiftSelected = (direction: 'up' | 'down' | 'left' | 'right') => {
    if (!selectedCell) return;
    const result = shiftCell(chart, selectedCell.id, direction);
    if (result.nextSelectedId !== selectedCell.id) {
      setChart(result.state);
      setSelectedCellId(result.nextSelectedId);
      const moved = result.state.cells.find((c) => c.id === result.nextSelectedId);
      if (moved) setHexDraft(moved.color);
      setNotice({ tone: 'success', message: ui.swapDoneStatus });
    }
  };

  const handleDragStart = (e: DragEvent<HTMLButtonElement>, cellId: string) => {
    setDraggedCellId(cellId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', cellId);
  };

  const handleDragOver = (e: DragEvent<HTMLButtonElement>, cellId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dropTargetId !== cellId) setDropTargetId(cellId);
  };

  const handleDrop = (e: DragEvent<HTMLButtonElement>, targetCellId: string) => {
    e.preventDefault();
    const sourceId = draggedCellId ?? e.dataTransfer.getData('text/plain');
    setDraggedCellId(null);
    setDropTargetId(null);
    if (!sourceId || sourceId === targetCellId) return;
    setChart((prev) => swapCells(prev, sourceId, targetCellId));
    setSelectedCellId(targetCellId);
    setNotice({ tone: 'success', message: ui.swapDoneStatus });
  };

  const handleDragEnd = () => {
    setDraggedCellId(null);
    setDropTargetId(null);
  };

  const handleApplyHex = () => {
    if (!selectedCell) return;
    if (!isValidHexColor(hexDraft)) {
      setNotice({ tone: 'error', message: ui.errorHexInvalid });
      return;
    }
    const normalized = normalizeHexColor(hexDraft)!;
    setChart((prev) => updateCell(prev, selectedCell.id, { color: normalized }));
    setHexDraft(normalized);
    setNotice(null);
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedCell) return;

    if (!isAcceptedImageFile(file.name, file.type)) {
      setNotice({ tone: 'error', message: ui.errorImageType });
      return;
    }
    if (file.size > MAX_IMAGE_FILE_BYTES) {
      setNotice({ tone: 'error', message: ui.errorImageSize });
      return;
    }

    try {
      const dataUrl = await resizeImageFileToDataUrl(file);
      setChart((prev) => updateCell(prev, selectedCell.id, { imageDataUrl: dataUrl }));
      setNotice({ tone: 'success', message: ui.statusPhotoAdded });
    } catch {
      setNotice({ tone: 'error', message: ui.errorImageDecode });
    }
  };

  const handleExportPng = async () => {
    setExporting(true);
    setNotice({ tone: 'info', message: ui.exportingStatus });
    try {
      const blob = await renderChartToPngBlob(chart, palette);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slugifyFilename(chart.title)}-${chart.gridSize}x${chart.gridSize}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setNotice({ tone: 'success', message: ui.exportDoneStatus });
    } catch {
      setNotice({ tone: 'error', message: ui.errorExportCanvas });
    } finally {
      setExporting(false);
    }
  };

  const handleSaveJson = () => {
    const json = serializeChartJson(chart);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugifyFilename(chart.title)}-backup.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    setNotice({ tone: 'success', message: ui.statusJsonSaved });
  };

  const handleLoadJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = await file.text();
      const result = parseChartJson(raw);
      if (!result.ok) {
        setNotice({ tone: 'error', message: getJsonErrorMessage(result.code, ui) });
        return;
      }
      setChart(result.state);
      setSelectedCellId(result.state.cells[0].id);
      setHexDraft(result.state.cells[0].color);
      setSwapSourceId(null);
      setNotice({ tone: 'success', message: ui.statusJsonLoaded });
    } catch {
      setNotice({ tone: 'error', message: ui.errorJsonRead });
    }
  };

  const handleReset = () => {
    const next = createPresetChart('dnd-dev');
    setChart(next);
    setSelectedCellId(next.cells[0].id);
    setHexDraft(next.cells[0].color);
    setSwapSourceId(null);
    setNotice({ tone: 'info', message: ui.statusReset });
  };

  const minBoardWidthPx = chart.gridSize === 5 ? 640 : chart.gridSize === 3 ? 460 : 320;
  const gridRadius = chart.style.roundedCorners ? (chart.gridSize === 5 ? '8px' : '12px') : '0px';
  const gridBorder = chart.style.showBorders
    ? `${chart.style.theme === 'high-contrast' ? 2 : 1}px solid ${palette.border}`
    : '1px solid transparent';

  const photoPct = stats.totalCells > 0 ? stats.imageCells / stats.totalCells : 0;
  const textPct = stats.totalCells > 0 ? stats.textOnlyCells / stats.totalCells : 0;

  return (
    <div className="stack" dir={dir}>
      {/* Hidden File Inputs */}
      <input
        ref={photoInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
        hidden
        onChange={handlePhotoUpload}
      />
      <input
        ref={jsonInputRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={handleLoadJson}
      />

      {/* Top Controls Bar */}
      <section className="panel stack">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
          }}
        >
          <div className="stack" style={{ gap: '0.35rem', flex: '1 1 280px' }}>
            <span className="meta" style={{ fontWeight: 600 }}>
              {ui.presetsLabel}
            </span>
            <div className="actions">
              {PRESET_IDS.map((presetId) => (
                <button
                  key={presetId}
                  type="button"
                  className="btn"
                  onClick={() => handleLoadPreset(presetId)}
                >
                  {getPresetLabel(presetId, ui)}
                </button>
              ))}
            </div>
          </div>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta" style={{ fontWeight: 600 }}>
              {ui.gridSizeLabel}
            </span>
            <div className="actions">
              {GRID_SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  className={chart.gridSize === size ? 'btn primary' : 'btn'}
                  aria-pressed={chart.gridSize === size}
                  onClick={() => handleGridSizeChange(size)}
                >
                  <IconLayoutGrid size={16} aria-hidden />
                  {getGridSizeLabel(size, ui)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pair">
          <label>
            {ui.chartTitleLabel}
            <input
              type="text"
              maxLength={MAX_TITLE_LENGTH}
              value={chart.title}
              placeholder={ui.chartTitlePlaceholder}
              onChange={(e) => setChart((prev) => updateChartMeta(prev, { title: e.target.value }))}
            />
          </label>
          <label>
            {ui.chartSubtitleLabel}
            <input
              type="text"
              maxLength={MAX_SUBTITLE_LENGTH}
              value={chart.subtitle}
              placeholder={ui.chartSubtitlePlaceholder}
              onChange={(e) =>
                setChart((prev) => updateChartMeta(prev, { subtitle: e.target.value }))
              }
            />
          </label>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.6rem',
          }}
        >
          <div className="actions">
            <button
              type="button"
              className="btn primary"
              disabled={exporting}
              onClick={handleExportPng}
            >
              <IconDownload size={18} aria-hidden />
              {exporting ? ui.exportingStatus : ui.exportPngButton}
            </button>
            <button type="button" className="btn" onClick={handleSaveJson}>
              <IconUpload size={17} aria-hidden />
              {ui.saveJsonButton}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => jsonInputRef.current?.click()}
            >
              <IconFileUpload size={17} aria-hidden />
              {ui.loadJsonButton}
            </button>
            <button
              type="button"
              className={swapSourceId ? 'btn primary' : 'btn'}
              aria-pressed={Boolean(swapSourceId)}
              onClick={handleToggleSwapMode}
            >
              <IconArrowsExchange size={17} aria-hidden />
              {swapSourceId ? ui.swapModeActiveButton : ui.swapModeButton}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={17} aria-hidden />
              {ui.resetChartButton}
            </button>
          </div>
          <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {ui.outputSizeLabel}: <strong>{exportLayout.pixelWidth} × {exportLayout.pixelHeight} px</strong>
          </span>
        </div>

        {notice && (
          <div
            role={notice.tone === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.55rem 0.8rem',
              borderRadius: '8px',
              fontSize: '0.9rem',
              fontWeight: 500,
              border:
                notice.tone === 'error'
                  ? '1px solid rgba(239, 68, 68, 0.45)'
                  : notice.tone === 'success'
                    ? '1px solid rgba(16, 185, 129, 0.45)'
                    : '1px solid rgba(59, 130, 246, 0.35)',
              background:
                notice.tone === 'error'
                  ? 'rgba(239, 68, 68, 0.12)'
                  : notice.tone === 'success'
                    ? 'rgba(16, 185, 129, 0.12)'
                    : 'rgba(59, 130, 246, 0.10)',
            }}
          >
            {notice.tone === 'error' ? (
              <IconAlertTriangle size={17} aria-hidden />
            ) : notice.tone === 'success' ? (
              <IconCheck size={17} aria-hidden />
            ) : (
              <IconInfoCircle size={17} aria-hidden />
            )}
            <span>{notice.message}</span>
          </div>
        )}
      </section>

      {/* Live Interactive Alignment Chart Preview */}
      <section className="panel stack">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: '0.5rem',
          }}
        >
          <h2 style={{ margin: 0 }}>{ui.chartHeading}</h2>
          <span className="meta">
            {swapSourceId
              ? `${ui.swapPromptPrefix}: ${getAlignmentLabel(
                  chart,
                  Number(swapSourceId.slice(1, 2)),
                  Number(swapSourceId.slice(3, 4)),
                )}`
              : ui.chartHint}
          </span>
        </div>

        <div className="table-scroll" style={{ borderRadius: '14px' }}>
          <div
            style={{
              minWidth: `${minBoardWidthPx}px`,
              background: palette.boardBg,
              borderRadius: '14px',
              border: `1px solid ${palette.border}`,
              padding: chart.gridSize === 5 ? '1rem' : '1.35rem',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {/* Top accent rule matching PNG export */}
            <div
              aria-hidden
              style={{
                position: 'absolute',
                top: 0,
                insetInline: chart.gridSize === 5 ? '1rem' : '1.35rem',
                height: '4px',
                background: palette.accent,
              }}
            />

            {/* Header block */}
            {(chart.title.trim() || chart.subtitle.trim()) && (
              <div style={{ textAlign: 'center', marginBottom: '1rem' }}>
                {chart.title.trim() && (
                  <div
                    style={{
                      color: palette.titleColor,
                      fontWeight: 800,
                      fontSize: chart.gridSize === 5 ? '1.3rem' : '1.65rem',
                      lineHeight: 1.2,
                    }}
                  >
                    {chart.title}
                  </div>
                )}
                {chart.subtitle.trim() && (
                  <div
                    style={{
                      color: palette.subtitleColor,
                      fontSize: '0.92rem',
                      marginTop: '0.3rem',
                    }}
                  >
                    {chart.subtitle}
                  </div>
                )}
              </div>
            )}

            {/* Alignment Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: chart.style.showAxes
                  ? `${chart.gridSize === 5 ? '88px' : '112px'} repeat(${chart.gridSize}, minmax(0, 1fr))`
                  : `repeat(${chart.gridSize}, minmax(0, 1fr))`,
                gap: chart.gridSize === 5 ? '0.45rem' : '0.7rem',
                alignItems: 'stretch',
              }}
            >
              {/* Corner Cell + Column Headers */}
              {chart.style.showAxes && (
                <>
                  <div
                    style={{
                      background: palette.surfaceBg,
                      border: gridBorder,
                      borderRadius: gridRadius,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '0.35rem',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      color: palette.mutedText,
                    }}
                  >
                    {ui.cornerAxisHint}
                  </div>
                  {chart.colHeaders.map((header, colIdx) => (
                    <div
                      key={`col-${colIdx}`}
                      style={{
                        background: palette.headerBg,
                        border: gridBorder,
                        borderRadius: gridRadius,
                        display: 'flex',
                        alignItems: 'center',
                        padding: '0.3rem 0.45rem',
                      }}
                    >
                      <input
                        type="text"
                        aria-label={`${ui.colHeaderAria} ${colIdx + 1}`}
                        maxLength={MAX_HEADER_LENGTH}
                        value={header}
                        onChange={(e) =>
                          setChart((prev) => updateColHeader(prev, colIdx, e.target.value))
                        }
                        style={{
                          width: '100%',
                          background: 'transparent',
                          border: '1px solid transparent',
                          color: palette.headerText,
                          fontWeight: 800,
                          fontSize: chart.gridSize === 5 ? '0.72rem' : '0.86rem',
                          textAlign: 'center',
                          textTransform: 'uppercase',
                          letterSpacing: '0.03em',
                          padding: '0.2rem',
                        }}
                      />
                    </div>
                  ))}
                </>
              )}

              {/* Rows */}
              {Array.from({ length: chart.gridSize }, (_, rowIdx) => (
                <div key={`row-wrap-${rowIdx}`} style={{ display: 'contents' }}>
                  {chart.style.showAxes && (
                    <div
                      style={{
                        background: palette.headerBg,
                        border: gridBorder,
                        borderRadius: gridRadius,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '0.35rem',
                      }}
                    >
                      <input
                        type="text"
                        aria-label={`${ui.rowHeaderAria} ${rowIdx + 1}`}
                        maxLength={MAX_HEADER_LENGTH}
                        value={chart.rowHeaders[rowIdx] ?? ''}
                        onChange={(e) =>
                          setChart((prev) => updateRowHeader(prev, rowIdx, e.target.value))
                        }
                        style={{
                          width: '100%',
                          background: 'transparent',
                          border: '1px solid transparent',
                          color: palette.headerText,
                          fontWeight: 800,
                          fontSize: chart.gridSize === 5 ? '0.7rem' : '0.82rem',
                          textAlign: 'center',
                          textTransform: 'uppercase',
                          letterSpacing: '0.03em',
                          padding: '0.2rem',
                        }}
                      />
                    </div>
                  )}

                  {Array.from({ length: chart.gridSize }, (_, colIdx) => {
                    const cell = getCellAt(chart, rowIdx, colIdx);
                    if (!cell) return null;
                    const isSelected = selectedCell?.id === cell.id;
                    const isSwapSource = swapSourceId === cell.id;
                    const isDropTarget = dropTargetId === cell.id;
                    const alignLabel = getAlignmentLabel(chart, rowIdx, colIdx);
                    const hasTitle = cell.title.trim().length > 0;
                    const badgeFg = contrastTextColor(cell.color);

                    return (
                      <button
                        key={cell.id}
                        type="button"
                        draggable
                        aria-pressed={isSelected}
                        aria-label={`${alignLabel}: ${hasTitle ? cell.title : ui.emptyCellPlaceholder}`}
                        onClick={() => handleCellClick(cell)}
                        onDragStart={(e) => handleDragStart(e, cell.id)}
                        onDragOver={(e) => handleDragOver(e, cell.id)}
                        onDrop={(e) => handleDrop(e, cell.id)}
                        onDragEnd={handleDragEnd}
                        style={{
                          position: 'relative',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'stretch',
                          justifyContent: 'flex-start',
                          gap: chart.gridSize === 5 ? '0.3rem' : '0.45rem',
                          padding: chart.gridSize === 5 ? '0.45rem' : '0.65rem',
                          background: palette.cellBg,
                          border: isSwapSource
                            ? `2px dashed ${palette.accent}`
                            : isDropTarget
                              ? '2px dashed #38BDF8'
                              : isSelected
                                ? `2px solid ${cell.color}`
                                : gridBorder,
                          borderRadius: gridRadius,
                          boxShadow: isSelected ? `0 0 0 2px ${hexWithAlpha(cell.color, 0.28)}` : 'none',
                          cursor: swapSourceId ? 'crosshair' : 'pointer',
                          textAlign: 'center',
                          overflow: 'hidden',
                          minHeight: chart.gridSize === 5 ? '138px' : chart.gridSize === 3 ? '196px' : '240px',
                          width: '100%',
                          opacity: draggedCellId === cell.id ? 0.55 : 1,
                          transition: 'transform 120ms ease, border-color 120ms ease',
                        }}
                      >
                        {/* Top color bar */}
                        <span
                          aria-hidden
                          style={{
                            position: 'absolute',
                            top: 0,
                            insetInline: 0,
                            height: '3px',
                            background: cell.color,
                          }}
                        />

                        {chart.style.showCellLabels && (
                          <span
                            style={{
                              fontSize: chart.gridSize === 5 ? '0.58rem' : '0.66rem',
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              letterSpacing: '0.04em',
                              color: palette.mutedText,
                              textAlign: 'start',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {alignLabel}
                          </span>
                        )}

                        {/* Media Frame (Uploaded photo OR Colored monogram badge) */}
                        <div
                          style={{
                            position: 'relative',
                            width: '100%',
                            aspectRatio: chart.gridSize === 5 ? '16 / 10' : '16 / 9',
                            borderRadius: chart.style.roundedCorners ? '8px' : '0px',
                            overflow: 'hidden',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: cell.imageDataUrl && cell.imageFit === 'contain'
                              ? palette.surfaceBg
                              : `radial-gradient(circle, ${hexWithAlpha(
                                  cell.color,
                                  palette.isDark ? 0.34 : 0.25,
                                )} 0%, ${hexWithAlpha(
                                  cell.color,
                                  palette.isDark ? 0.08 : 0.06,
                                )} 75%)`,
                            border: chart.style.showBorders
                              ? `1px solid ${hexWithAlpha(cell.color, 0.45)}`
                              : 'none',
                          }}
                        >
                          {cell.imageDataUrl ? (
                            <img
                              src={cell.imageDataUrl}
                              alt={cell.title || alignLabel}
                              style={{
                                width: '100%',
                                height: '100%',
                                objectFit: cell.imageFit,
                                display: 'block',
                              }}
                            />
                          ) : (
                            <span
                              aria-hidden
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: chart.gridSize === 5 ? '36px' : chart.gridSize === 3 ? '52px' : '68px',
                                height: chart.gridSize === 5 ? '36px' : chart.gridSize === 3 ? '52px' : '68px',
                                borderRadius: '28%',
                                background: cell.color,
                                color: badgeFg,
                                fontWeight: 800,
                                fontSize: chart.gridSize === 5 ? '0.9rem' : chart.gridSize === 3 ? '1.25rem' : '1.6rem',
                                boxShadow: `0 6px 18px ${hexWithAlpha(cell.color, 0.35)}`,
                              }}
                            >
                              {getMonogram(cell.title, '·')}
                            </span>
                          )}
                        </div>

                        {/* Title */}
                        <span
                          style={{
                            color: hasTitle ? palette.cellTitle : palette.mutedText,
                            fontWeight: 700,
                            fontSize: chart.gridSize === 5 ? '0.72rem' : chart.gridSize === 3 ? '0.9rem' : '1.05rem',
                            lineHeight: 1.25,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {hasTitle ? cell.title : ui.emptyCellHint}
                        </span>

                        {/* Optional Caption */}
                        {chart.style.showCaptions && cell.caption.trim() && (
                          <span
                            style={{
                              color: palette.cellCaption,
                              fontWeight: 400,
                              fontSize: chart.gridSize === 5 ? '0.62rem' : '0.76rem',
                              lineHeight: 1.32,
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                            }}
                          >
                            {cell.caption}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Split Workspace: Cell Inspector + Theme & Export */}
      <div className="split">
        {/* Left: Selected Cell Inspector + Axes */}
        <div className="stack">
          <section className="panel stack">
            <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0 }}>{ui.inspectorHeading}</h2>
              {selectedCell && (
                <span className="meta" style={{ fontWeight: 700 }}>
                  {ui.selectedSlotLabel}: {getAlignmentLabel(chart, selectedCell.row, selectedCell.col)}
                </span>
              )}
            </div>

            {!selectedCell ? (
              <p className="meta">{ui.noCellSelectedHint}</p>
            ) : (
              <div className="stack">
                <label>
                  {ui.cellTitleLabel}
                  <input
                    type="text"
                    maxLength={MAX_CELL_TITLE_LENGTH}
                    value={selectedCell.title}
                    placeholder={ui.cellTitlePlaceholder}
                    onChange={(e) =>
                      setChart((prev) =>
                        updateCell(prev, selectedCell.id, { title: e.target.value }),
                      )
                    }
                  />
                </label>

                <label>
                  {ui.cellCaptionLabel}
                  <textarea
                    rows={2}
                    maxLength={MAX_CELL_CAPTION_LENGTH}
                    value={selectedCell.caption}
                    placeholder={ui.cellCaptionPlaceholder}
                    onChange={(e) =>
                      setChart((prev) =>
                        updateCell(prev, selectedCell.id, { caption: e.target.value }),
                      )
                    }
                  />
                </label>

                {/* Accent Color Swatches + Hex */}
                <div className="stack" style={{ gap: '0.4rem' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                    <IconPalette size={15} aria-hidden style={{ verticalAlign: '-2px', marginInlineEnd: '0.3rem' }} />
                    {ui.cellColorLabel}
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {BADGE_COLORS.map((swatch) => {
                      const active = selectedCell.color === swatch;
                      return (
                        <button
                          key={swatch}
                          type="button"
                          aria-label={swatch}
                          aria-pressed={active}
                          onClick={() => {
                            setHexDraft(swatch);
                            setChart((prev) => updateCell(prev, selectedCell.id, { color: swatch }));
                          }}
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '999px',
                            background: swatch,
                            border: active ? '3px solid currentColor' : '1px solid rgba(148,163,184,0.45)',
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        />
                      );
                    })}
                  </div>
                  <div className="actions" style={{ alignItems: 'flex-end' }}>
                    <label style={{ flex: '1 1 130px' }}>
                      {ui.customHexLabel}
                      <input
                        type="text"
                        dir="ltr"
                        maxLength={7}
                        value={hexDraft}
                        onChange={(e) => setHexDraft(e.target.value)}
                      />
                    </label>
                    <button type="button" className="btn" onClick={handleApplyHex}>
                      {ui.applyHexButton}
                    </button>
                  </div>
                </div>

                {/* Local Photo Upload & Crop Fit */}
                <div className="stack" style={{ gap: '0.45rem' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                    <IconPhoto size={15} aria-hidden style={{ verticalAlign: '-2px', marginInlineEnd: '0.3rem' }} />
                    {ui.photoSectionLabel}
                  </span>
                  <div className="actions">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => photoInputRef.current?.click()}
                    >
                      <IconPhotoUp size={17} aria-hidden />
                      {selectedCell.imageDataUrl ? ui.replacePhotoButton : ui.uploadPhotoButton}
                    </button>
                    {selectedCell.imageDataUrl && (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setChart((prev) => clearCellImage(prev, selectedCell.id));
                          setNotice({ tone: 'info', message: ui.statusPhotoRemoved });
                        }}
                      >
                        <IconX size={16} aria-hidden />
                        {ui.removePhotoButton}
                      </button>
                    )}
                  </div>
                  <span className="meta">{ui.photoHint}</span>
                  {selectedCell.imageDataUrl && (
                    <div className="stack" style={{ gap: '0.35rem' }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{ui.imageFitLabel}</span>
                      <div className="actions">
                        <button
                          type="button"
                          className={selectedCell.imageFit === 'cover' ? 'btn primary' : 'btn'}
                          aria-pressed={selectedCell.imageFit === 'cover'}
                          onClick={() =>
                            setChart((prev) =>
                              updateCell(prev, selectedCell.id, { imageFit: 'cover' }),
                            )
                          }
                        >
                          {ui.fitCover}
                        </button>
                        <button
                          type="button"
                          className={selectedCell.imageFit === 'contain' ? 'btn primary' : 'btn'}
                          aria-pressed={selectedCell.imageFit === 'contain'}
                          onClick={() =>
                            setChart((prev) =>
                              updateCell(prev, selectedCell.id, { imageFit: 'contain' }),
                            )
                          }
                        >
                          {ui.fitContain}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Move & Clear Controls */}
                <div className="stack" style={{ gap: '0.45rem' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{ui.moveCellLabel}</span>
                  <div className="actions">
                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.moveUpAria}
                      disabled={selectedCell.row === 0}
                      onClick={() => handleShiftSelected('up')}
                    >
                      <IconArrowUp size={16} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.moveDownAria}
                      disabled={selectedCell.row === chart.gridSize - 1}
                      onClick={() => handleShiftSelected('down')}
                    >
                      <IconArrowDown size={16} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.moveLeftAria}
                      disabled={selectedCell.col === 0}
                      onClick={() => handleShiftSelected('left')}
                    >
                      <IconArrowLeft size={16} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.moveRightAria}
                      disabled={selectedCell.col === chart.gridSize - 1}
                      onClick={() => handleShiftSelected('right')}
                    >
                      <IconArrowRight size={16} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className={swapSourceId === selectedCell.id ? 'btn primary' : 'btn'}
                      onClick={() => setSwapSourceId(swapSourceId === selectedCell.id ? null : selectedCell.id)}
                    >
                      <IconArrowsExchange size={16} aria-hidden />
                      {ui.swapThisCellButton}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setChart((prev) => clearCell(prev, selectedCell.id))}
                    >
                      <IconEraser size={16} aria-hidden />
                      {ui.clearCellButton}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className="panel stack">
            <h2 style={{ margin: 0 }}>{ui.axesHeading}</h2>
            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.axisPresetLabel}
              </span>
              <div className="actions">
                {AXIS_PRESET_IDS.map((axisId) => (
                  <button
                    key={axisId}
                    type="button"
                    className="btn"
                    onClick={() => setChart((prev) => applyAxisPreset(prev, axisId))}
                  >
                    {getAxisPresetLabel(axisId, ui)}
                  </button>
                ))}
              </div>
            </div>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <label className="row" style={{ cursor: 'pointer', gap: '0.6rem', justifyContent: 'flex-start' }}>
                <input
                  type="checkbox"
                  checked={chart.style.showAxes}
                  onChange={(e) =>
                    setChart((prev) => updateStyle(prev, { showAxes: e.target.checked }))
                  }
                />
                <span>{ui.toggleShowAxes}</span>
              </label>
              <label className="row" style={{ cursor: 'pointer', gap: '0.6rem', justifyContent: 'flex-start' }}>
                <input
                  type="checkbox"
                  checked={chart.style.showCellLabels}
                  onChange={(e) =>
                    setChart((prev) => updateStyle(prev, { showCellLabels: e.target.checked }))
                  }
                />
                <span>{ui.toggleShowCellLabels}</span>
              </label>
              <label className="row" style={{ cursor: 'pointer', gap: '0.6rem', justifyContent: 'flex-start' }}>
                <input
                  type="checkbox"
                  checked={chart.style.showCaptions}
                  onChange={(e) =>
                    setChart((prev) => updateStyle(prev, { showCaptions: e.target.checked }))
                  }
                />
                <span>{ui.toggleShowCaptions}</span>
              </label>
              <label className="row" style={{ cursor: 'pointer', gap: '0.6rem', justifyContent: 'flex-start' }}>
                <input
                  type="checkbox"
                  checked={chart.style.showBorders}
                  onChange={(e) =>
                    setChart((prev) => updateStyle(prev, { showBorders: e.target.checked }))
                  }
                />
                <span>{ui.toggleShowBorders}</span>
              </label>
              <label className="row" style={{ cursor: 'pointer', gap: '0.6rem', justifyContent: 'flex-start' }}>
                <input
                  type="checkbox"
                  checked={chart.style.roundedCorners}
                  onChange={(e) =>
                    setChart((prev) => updateStyle(prev, { roundedCorners: e.target.checked }))
                  }
                />
                <span>{ui.toggleRoundedCorners}</span>
              </label>
            </div>
          </section>
        </div>

        {/* Right: Themes, Export Options & Stats */}
        <div className="stack">
          <section className="panel stack">
            <h2 style={{ margin: 0 }}>{ui.themeExportHeading}</h2>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{ui.themeLabel}</span>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                  gap: '0.5rem',
                }}
              >
                {ALIGNMENT_THEMES.map((themeId) => {
                  const tp = getThemePalette(themeId);
                  const active = chart.style.theme === themeId;
                  return (
                    <button
                      key={themeId}
                      type="button"
                      className="btn"
                      aria-pressed={active}
                      onClick={() => setChart((prev) => updateStyle(prev, { theme: themeId }))}
                      style={{
                        justifyContent: 'flex-start',
                        gap: '0.55rem',
                        borderColor: active ? tp.accent : undefined,
                        boxShadow: active ? `0 0 0 2px ${hexWithAlpha(tp.accent, 0.35)}` : undefined,
                      }}
                    >
                      <span
                        aria-hidden
                        style={{
                          width: '22px',
                          height: '22px',
                          borderRadius: '6px',
                          background: `linear-gradient(135deg, ${tp.boardBg} 50%, ${tp.accent} 50%)`,
                          border: `1px solid ${tp.border}`,
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ textAlign: 'start', fontSize: '0.84rem' }}>
                        {getThemeLabel(themeId, ui)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pair">
              <div className="stack" style={{ gap: '0.35rem' }}>
                <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{ui.exportWidthLabel}</span>
                <div className="actions">
                  {EXPORT_WIDTH_OPTIONS.map((w: ExportWidth) => (
                    <button
                      key={w}
                      type="button"
                      className={chart.style.exportWidth === w ? 'btn primary' : 'btn'}
                      aria-pressed={chart.style.exportWidth === w}
                      onClick={() => setChart((prev) => updateStyle(prev, { exportWidth: w }))}
                    >
                      {w} px
                    </button>
                  ))}
                </div>
              </div>

              <div className="stack" style={{ gap: '0.35rem' }}>
                <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{ui.exportScaleLabel}</span>
                <div className="actions">
                  {EXPORT_SCALE_OPTIONS.map((s: ExportScale) => (
                    <button
                      key={s}
                      type="button"
                      className={chart.style.exportScale === s ? 'btn primary' : 'btn'}
                      aria-pressed={chart.style.exportScale === s}
                      onClick={() => setChart((prev) => updateStyle(prev, { exportScale: s }))}
                    >
                      {s === 1 ? ui.scale1x : ui.scale2x}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="stat">
              <span>{ui.outputSizeLabel}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {exportLayout.pixelWidth} × {exportLayout.pixelHeight} px
              </strong>
            </div>

            <button
              type="button"
              className="btn primary"
              disabled={exporting}
              onClick={handleExportPng}
              style={{ width: '100%', justifyContent: 'center' }}
            >
              <IconDownload size={18} aria-hidden />
              {exporting ? ui.exportingStatus : ui.exportPngButton}
            </button>
          </section>

          <section className="panel stack">
            <h2 style={{ margin: 0 }}>{ui.statsHeading}</h2>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                gap: '0.6rem',
              }}
            >
              <div className="stat">
                <span>{ui.statTotalCells}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{stats.totalCells}</strong>
              </div>
              <div className="stat">
                <span>{ui.statFilledCells}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{stats.filledCells}</strong>
              </div>
              <div className="stat">
                <span>{ui.statImageCells}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{stats.imageCells}</strong>
              </div>
              <div className="stat">
                <span>{ui.statCompletion}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatPercent(lang, stats.completionRatio)}
                </strong>
              </div>
            </div>

            {/* Segmented Breakdown SVG */}
            <svg
              viewBox="0 0 360 30"
              width="100%"
              height="30"
              role="img"
              aria-label={ui.breakdownBarAria}
            >
              <rect x="0" y="6" width="360" height="18" rx="9" fill="#334155" opacity="0.28" />
              {photoPct > 0 && (
                <rect
                  x="0"
                  y="6"
                  width={Math.max(4, Math.round(360 * photoPct))}
                  height="18"
                  rx="4"
                  fill="#10B981"
                />
              )}
              {textPct > 0 && (
                <rect
                  x={Math.round(360 * photoPct)}
                  y="6"
                  width={Math.max(4, Math.round(360 * textPct))}
                  height="18"
                  rx="4"
                  fill="#3B82F6"
                />
              )}
              <text
                x="352"
                y="19"
                textAnchor="end"
                fontSize="11"
                fontWeight="700"
                fill="currentColor"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {stats.filledCells}/{stats.totalCells}
              </text>
            </svg>

            <div className="actions" style={{ gap: '1rem', fontSize: '0.84rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span aria-hidden style={{ width: '10px', height: '10px', borderRadius: '3px', background: '#10B981' }} />
                {ui.legendPhoto}: <strong>{stats.imageCells}</strong>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span aria-hidden style={{ width: '10px', height: '10px', borderRadius: '3px', background: '#3B82F6' }} />
                {ui.legendText}: <strong>{stats.textOnlyCells}</strong>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span aria-hidden style={{ width: '10px', height: '10px', borderRadius: '3px', background: '#64748B' }} />
                {ui.legendEmpty}: <strong>{stats.emptyCells}</strong>
              </span>
            </div>
          </section>
        </div>
      </div>

      {/* Markdown / Plain-Text Summary */}
      <section className="panel stack">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.6rem',
          }}
        >
          <h2 style={{ margin: 0 }}>{ui.summaryHeading}</h2>
          <div className="actions">
            <button
              type="button"
              className={summaryTab === 'markdown' ? 'btn primary' : 'btn'}
              aria-pressed={summaryTab === 'markdown'}
              onClick={() => setSummaryTab('markdown')}
            >
              {ui.summaryTabMarkdown}
            </button>
            <button
              type="button"
              className={summaryTab === 'plain' ? 'btn primary' : 'btn'}
              aria-pressed={summaryTab === 'plain'}
              onClick={() => setSummaryTab('plain')}
            >
              {ui.summaryTabPlain}
            </button>
            <Copy text={summaryText} common={common}>
              {ui.copySummaryButton}
            </Copy>
          </div>
        </div>
        <pre
          dir="ltr"
          className="output"
          style={{
            margin: 0,
            overflowX: 'auto',
            whiteSpace: 'pre',
            fontSize: '0.84rem',
          }}
        >
          {summaryText}
        </pre>
      </section>

      <p className="meta" style={{ textAlign: 'center', margin: 0 }}>
        {ui.localPrivacyNote}
      </p>
    </div>
  );
}
