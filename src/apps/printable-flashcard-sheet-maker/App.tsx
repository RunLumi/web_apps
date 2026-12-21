import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconCopy,
  IconDownload,
  IconFlipHorizontal,
  IconInfoCircle,
  IconLayoutGrid,
  IconPalette,
  IconPlus,
  IconPrinter,
  IconRefresh,
  IconScissors,
  IconSparkles,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  buildSheetSlots,
  buildSheetSvg,
  computeSheetLayout,
  DEFAULT_OPTIONS,
  fitCardText,
  formatPaperSummary,
  getFlipAxis,
  getSheetCount,
  GRID_ORDER,
  GRIDS,
  mmToPx,
  normalizeOptions,
  PAPER_ORDER,
  PAPER_SIZES,
  parseBulkCards,
  round2,
  serializeCardsCsv,
  serializeCardsTxt,
  STARTER_DECK_ORDER,
  THEME_ORDER,
  THEMES,
  type CardThemeId,
  type ExportDpi,
  type Flashcard,
  type FlipEdgeId,
  type GridId,
  type OrientationId,
  type PaperSizeId,
  type ParseWarning,
  type PreviewMode,
  type SheetLabels,
  type SheetOptions,
  type SheetSide,
  type StarterDeckId,
} from './flashcardSheet';

const DECK_TITLE_KEYS: Record<StarterDeckId, string> = {
  spanish: 'deckSpanish',
  http: 'deckHttp',
  periodic: 'deckPeriodic',
};

const DECK_DATA_KEYS: Record<StarterDeckId, string> = {
  spanish: 'deckSpanishData',
  http: 'deckHttpData',
  periodic: 'deckPeriodicData',
};

const FONT_STACK =
  "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

function slugifyFileName(raw: string): string {
  const cleaned = raw
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return cleaned || 'flashcards';
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function renderSheetToCanvas(
  cards: readonly Flashcard[],
  pageIndex: number,
  options: SheetOptions,
  side: SheetSide,
  labels: SheetLabels,
  dpi: ExportDpi,
): HTMLCanvasElement | null {
  const norm = normalizeOptions(options);
  const layout = computeSheetLayout(norm);
  const theme = THEMES[norm.theme];
  const slots = buildSheetSlots(cards, pageIndex, norm, side);
  const totalPages = getSheetCount(cards.length, norm.grid);
  const clampedPage = Math.max(0, Math.min(pageIndex, totalPages - 1));
  const totalCards = cards.length;

  const scale = dpi / 25.4;
  const widthPx = mmToPx(layout.widthMm, dpi);
  const heightPx = mmToPx(layout.heightMm, dpi);

  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  ctx.scale(scale, scale);

  // Paper background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, layout.widthMm, layout.heightMm);

  const sideLabel = side === 'front' ? labels.frontLabel : labels.backLabel;
  const sideShort = side === 'front' ? labels.frontShort : labels.backShort;

  // Optional header strip
  if (norm.showHeader) {
    const hx = layout.originXMm;
    const hy = norm.marginMm;
    const hw = layout.gridWidthMm;
    const hh = 7;
    const pageText = `${labels.pageLabel} ${clampedPage + 1} / ${totalPages}`;

    drawRoundedRectPath(ctx, hx, hy, hw, hh, 1.4);
    ctx.fillStyle = theme.headerBg;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 0.2;
    ctx.stroke();

    ctx.textBaseline = 'middle';
    const midY = hy + hh / 2 + 0.12;

    ctx.fillStyle = theme.headerInk;
    ctx.font = `700 2.9px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.fillText(labels.deckTitle, hx + 2.6, midY, hw * 0.36);

    ctx.font = `600 2.6px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${sideLabel} · ${pageText}`, hx + hw / 2, midY, hw * 0.3);

    ctx.font = `500 2.35px ${FONT_STACK}`;
    ctx.textAlign = 'right';
    ctx.fillText(labels.flipHint, hx + hw - 2.6, midY, hw * 0.3);
  }

  // Optional dashed cut guides
  if (norm.cutGuides) {
    ctx.save();
    ctx.strokeStyle = theme.guide;
    ctx.lineWidth = 0.24;
    ctx.setLineDash([1.8, 1.4]);
    for (const line of layout.cutLines) {
      ctx.beginPath();
      ctx.moveTo(line.x1, line.y1);
      ctx.lineTo(line.x2, line.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Card slots
  for (const slot of slots) {
    const r = layout.cornerRadiusMm;
    if (!slot.card) {
      ctx.save();
      drawRoundedRectPath(ctx, slot.xMm, slot.yMm, slot.wMm, slot.hMm, r);
      ctx.fillStyle = theme.emptyFill;
      ctx.fill();
      ctx.strokeStyle = theme.emptyBorder;
      ctx.lineWidth = 0.22;
      ctx.setLineDash([1.4, 1.4]);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    drawRoundedRectPath(ctx, slot.xMm, slot.yMm, slot.wMm, slot.hMm, r);
    ctx.fillStyle = side === 'front' ? theme.frontBg : theme.backBg;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = theme.borderWidthMm;
    ctx.stroke();

    if (theme.accentBarMm > 0) {
      ctx.save();
      ctx.globalAlpha = side === 'front' ? 1 : 0.68;
      const barY = slot.yMm + 0.05;
      const barInset = Math.min(r * 0.55, 1.5);
      drawRoundedRectPath(
        ctx,
        slot.xMm + barInset,
        barY,
        slot.wMm - barInset * 2,
        theme.accentBarMm,
        Math.min(0.8, theme.accentBarMm / 2),
      );
      ctx.fillStyle = theme.accent;
      ctx.fill();
      ctx.restore();
    }

    const padX = Math.max(3.6, slot.wMm * 0.08);
    const padTop = theme.accentBarMm + (norm.showSideTag ? 6.4 : 4.2);
    const padBottom = norm.showIndex ? 6.4 : 4.2;

    if (norm.showSideTag) {
      const tagW = Math.max(8, sideShort.length * 1.9 + 3.8);
      const tagH = 3.8;
      const tagX = slot.xMm + padX * 0.65;
      const tagY = slot.yMm + theme.accentBarMm + 2.0;

      drawRoundedRectPath(ctx, tagX, tagY, tagW, tagH, 0.9);
      ctx.fillStyle = theme.tagBg;
      ctx.fill();
      if (norm.theme === 'inksaver') {
        ctx.strokeStyle = theme.border;
        ctx.lineWidth = 0.2;
        ctx.stroke();
      }
      ctx.fillStyle = theme.tagInk;
      ctx.font = `700 2.0px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sideShort, tagX + tagW / 2, tagY + tagH / 2 + 0.08);
    }

    const text = side === 'front' ? slot.card.front : slot.card.back;
    const textBoxW = Math.max(12, slot.wMm - padX * 2);
    const textBoxH = Math.max(8, slot.hMm - padTop - padBottom);
    const wrapped = fitCardText(text, textBoxW, textBoxH, side, norm.fontScale);
    const totalTextH = wrapped.lines.length * wrapped.lineHeightMm;
    const centerX = slot.xMm + slot.wMm / 2;
    const startY = slot.yMm + padTop + (textBoxH - totalTextH) / 2 + wrapped.lineHeightMm / 2;

    ctx.fillStyle = theme.ink;
    ctx.font = `${side === 'front' ? 700 : 500} ${wrapped.fontSizeMm}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let li = 0; li < wrapped.lines.length; li++) {
      ctx.fillText(wrapped.lines[li], centerX, startY + li * wrapped.lineHeightMm, textBoxW);
    }

    if (norm.showIndex && slot.globalIndex !== null) {
      ctx.fillStyle = theme.mutedInk;
      ctx.font = `600 2.1px ${FONT_STACK}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(
        `#${slot.globalIndex} / ${totalCards}`,
        slot.xMm + slot.wMm - padX * 0.65,
        slot.yMm + slot.hMm - 2.3,
      );
    }
  }

  // Optional corner fold marks
  if (norm.foldMarks) {
    ctx.save();
    ctx.strokeStyle = theme.mutedInk;
    ctx.lineWidth = 0.22;
    ctx.lineCap = 'square';
    ctx.globalAlpha = 0.65;
    for (const mark of layout.foldMarks) {
      ctx.beginPath();
      ctx.moveTo(mark.x + mark.dx, mark.y);
      ctx.lineTo(mark.x, mark.y);
      ctx.lineTo(mark.x, mark.y + mark.dy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Footer caption
  const paperSummary = formatPaperSummary(norm.paperSize, norm.orientation);
  const footY = layout.heightMm - Math.max(2.6, norm.marginMm * 0.42);
  ctx.fillStyle = theme.mutedInk;
  ctx.font = `400 2.1px ${FONT_STACK}`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText(`${paperSummary} · ${layout.cols}×${layout.rows}`, layout.originXMm, footY);
  ctx.textAlign = 'right';
  ctx.fillText(
    `${sideLabel} · ${clampedPage + 1}/${totalPages}`,
    layout.originXMm + layout.gridWidthMm,
    footY,
  );

  ctx.restore();
  return canvas;
}

function SheetSvgPreview({
  cards,
  pageIndex,
  options,
  side,
  labels,
  className,
}: {
  cards: readonly Flashcard[];
  pageIndex: number;
  options: SheetOptions;
  side: SheetSide;
  labels: SheetLabels;
  className?: string;
}) {
  const norm = useMemo(() => normalizeOptions(options), [options]);
  const layout = useMemo(() => computeSheetLayout(norm), [norm]);
  const theme = THEMES[norm.theme];
  const slots = useMemo(
    () => buildSheetSlots(cards, pageIndex, norm, side),
    [cards, pageIndex, norm, side],
  );
  const totalPages = getSheetCount(cards.length, norm.grid);
  const clampedPage = Math.max(0, Math.min(pageIndex, totalPages - 1));
  const totalCards = cards.length;
  const sideLabel = side === 'front' ? labels.frontLabel : labels.backLabel;
  const sideShort = side === 'front' ? labels.frontShort : labels.backShort;
  const ariaLabel = side === 'front' ? labels.sheetAriaFront : labels.sheetAriaBack;
  const paperSummary = formatPaperSummary(norm.paperSize, norm.orientation);
  const footY = round2(layout.heightMm - Math.max(2.6, norm.marginMm * 0.42));

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${layout.widthMm} ${layout.heightMm}`}
      className={className}
      role="img"
      aria-label={ariaLabel}
      style={{
        display: 'block',
        width: '100%',
        height: 'auto',
        background: '#ffffff',
        fontFamily: FONT_STACK,
        direction: 'ltr',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <rect x={0} y={0} width={layout.widthMm} height={layout.heightMm} fill="#ffffff" />

      {norm.showHeader && (
        <g>
          <rect
            x={layout.originXMm}
            y={norm.marginMm}
            width={layout.gridWidthMm}
            height={7}
            rx={1.4}
            ry={1.4}
            fill={theme.headerBg}
            stroke={theme.border}
            strokeWidth={0.2}
          />
          <text
            x={round2(layout.originXMm + 2.6)}
            y={round2(norm.marginMm + 4.55)}
            fill={theme.headerInk}
            fontSize={2.9}
            fontWeight={700}
          >
            {labels.deckTitle}
          </text>
          <text
            x={round2(layout.originXMm + layout.gridWidthMm / 2)}
            y={round2(norm.marginMm + 4.55)}
            fill={theme.headerInk}
            fontSize={2.6}
            fontWeight={600}
            textAnchor="middle"
          >
            {`${sideLabel} · ${labels.pageLabel} ${clampedPage + 1} / ${totalPages}`}
          </text>
          <text
            x={round2(layout.originXMm + layout.gridWidthMm - 2.6)}
            y={round2(norm.marginMm + 4.55)}
            fill={theme.headerInk}
            fontSize={2.35}
            fontWeight={500}
            textAnchor="end"
          >
            {labels.flipHint}
          </text>
        </g>
      )}

      {norm.cutGuides && (
        <g>
          {layout.cutLines.map((line, idx) => (
            <line
              key={idx}
              x1={line.x1}
              y1={line.y1}
              x2={line.x2}
              y2={line.y2}
              stroke={theme.guide}
              strokeWidth={0.24}
              strokeDasharray="1.8 1.4"
            />
          ))}
        </g>
      )}

      {slots.map((slot) => {
        const r = layout.cornerRadiusMm;
        if (!slot.card) {
          return (
            <rect
              key={`empty-${slot.row}-${slot.col}`}
              x={slot.xMm}
              y={slot.yMm}
              width={slot.wMm}
              height={slot.hMm}
              rx={r}
              ry={r}
              fill={theme.emptyFill}
              stroke={theme.emptyBorder}
              strokeWidth={0.22}
              strokeDasharray="1.4 1.4"
            />
          );
        }

        const bg = side === 'front' ? theme.frontBg : theme.backBg;
        const padX = Math.max(3.6, slot.wMm * 0.08);
        const padTop = theme.accentBarMm + (norm.showSideTag ? 6.4 : 4.2);
        const padBottom = norm.showIndex ? 6.4 : 4.2;
        const tagW = Math.max(8, sideShort.length * 1.9 + 3.8);
        const tagH = 3.8;
        const tagX = round2(slot.xMm + padX * 0.65);
        const tagY = round2(slot.yMm + theme.accentBarMm + 2.0);
        const text = side === 'front' ? slot.card.front : slot.card.back;
        const textBoxW = Math.max(12, slot.wMm - padX * 2);
        const textBoxH = Math.max(8, slot.hMm - padTop - padBottom);
        const wrapped = fitCardText(text, textBoxW, textBoxH, side, norm.fontScale);
        const totalTextH = wrapped.lines.length * wrapped.lineHeightMm;
        const centerX = round2(slot.xMm + slot.wMm / 2);
        const startY = round2(
          slot.yMm + padTop + (textBoxH - totalTextH) / 2 + wrapped.fontSizeMm * 0.85,
        );
        const barInset = Math.min(r * 0.55, 1.5);

        return (
          <g key={`${slot.card.id}-${slot.row}-${slot.col}`}>
            <rect
              x={slot.xMm}
              y={slot.yMm}
              width={slot.wMm}
              height={slot.hMm}
              rx={r}
              ry={r}
              fill={bg}
              stroke={theme.border}
              strokeWidth={theme.borderWidthMm}
            />
            {theme.accentBarMm > 0 && (
              <rect
                x={round2(slot.xMm + barInset)}
                y={round2(slot.yMm + 0.05)}
                width={round2(slot.wMm - barInset * 2)}
                height={theme.accentBarMm}
                rx={round2(Math.min(0.8, theme.accentBarMm / 2))}
                fill={theme.accent}
                opacity={side === 'front' ? 1 : 0.68}
              />
            )}
            {norm.showSideTag && (
              <g>
                <rect
                  x={tagX}
                  y={tagY}
                  width={round2(tagW)}
                  height={tagH}
                  rx={0.9}
                  fill={theme.tagBg}
                  stroke={norm.theme === 'inksaver' ? theme.border : 'none'}
                  strokeWidth={norm.theme === 'inksaver' ? 0.2 : 0}
                />
                <text
                  x={round2(tagX + tagW / 2)}
                  y={round2(tagY + 2.65)}
                  fill={theme.tagInk}
                  fontSize={2.0}
                  fontWeight={700}
                  textAnchor="middle"
                  letterSpacing={0.2}
                >
                  {sideShort}
                </text>
              </g>
            )}
            {wrapped.lines.map((line, li) => (
              <text
                key={li}
                x={centerX}
                y={round2(startY + li * wrapped.lineHeightMm)}
                fill={theme.ink}
                fontSize={wrapped.fontSizeMm}
                fontWeight={side === 'front' ? 700 : 500}
                textAnchor="middle"
              >
                {line}
              </text>
            ))}
            {norm.showIndex && slot.globalIndex !== null && (
              <text
                x={round2(slot.xMm + slot.wMm - padX * 0.65)}
                y={round2(slot.yMm + slot.hMm - 2.3)}
                fill={theme.mutedInk}
                fontSize={2.1}
                fontWeight={600}
                textAnchor="end"
              >
                {`#${slot.globalIndex} / ${totalCards}`}
              </text>
            )}
          </g>
        );
      })}

      {norm.foldMarks && (
        <g>
          {layout.foldMarks.map((mark, idx) => (
            <path
              key={idx}
              d={`M ${round2(mark.x + mark.dx)} ${mark.y} L ${mark.x} ${mark.y} L ${mark.x} ${round2(mark.y + mark.dy)}`}
              fill="none"
              stroke={theme.mutedInk}
              strokeWidth={0.22}
              strokeLinecap="square"
              opacity={0.65}
            />
          ))}
        </g>
      )}

      <text x={layout.originXMm} y={footY} fill={theme.mutedInk} fontSize={2.1}>
        {`${paperSummary} · ${layout.cols}×${layout.rows}`}
      </text>
      <text
        x={round2(layout.originXMm + layout.gridWidthMm)}
        y={footY}
        fill={theme.mutedInk}
        fontSize={2.1}
        textAnchor="end"
      >
        {`${sideLabel} · ${clampedPage + 1}/${totalPages}`}
      </text>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const deckTitleId = useId();
  const bulkInputId = useId();
  const paperSelectId = useId();
  const orientationSelectId = useId();
  const gridSelectId = useId();
  const flipSelectId = useId();
  const dpiSelectId = useId();
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [activeDeckId, setActiveDeckId] = useState<StarterDeckId>('spanish');
  const [deckTitle, setDeckTitle] = useState<string>(ui.deckSpanish);
  const [bulkText, setBulkText] = useState<string>(ui.deckSpanishData);
  const [editableCards, setEditableCards] = useState<Flashcard[]>(
    () => parseBulkCards(ui.deckSpanishData).cards,
  );
  const [editorMode, setEditorMode] = useState<'bulk' | 'cards'>('bulk');
  const [options, setOptions] = useState<SheetOptions>(DEFAULT_OPTIONS);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('both');
  const [pageIndex, setPageIndex] = useState<number>(0);
  const [exportDpi, setExportDpi] = useState<ExportDpi>(300);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [busyExport, setBusyExport] = useState<boolean>(false);

  const parsed = useMemo(() => parseBulkCards(bulkText), [bulkText]);
  const cards: Flashcard[] = useMemo(() => {
    const source: Flashcard[] = editorMode === 'cards' ? editableCards : parsed.cards;
    return source.filter((c) => c.front.trim().length > 0 && c.back.trim().length > 0);
  }, [editorMode, editableCards, parsed.cards]);
  const layout = useMemo(() => computeSheetLayout(options), [options]);
  const totalPages = getSheetCount(cards.length, options.grid);
  const safePageIndex = Math.max(0, Math.min(pageIndex, totalPages - 1));
  const flipAxis = getFlipAxis(options.orientation, options.flipEdge);
  const exportWidthPx = mmToPx(layout.widthMm, exportDpi);
  const exportHeightPx = mmToPx(layout.heightMm, exportDpi);

  useEffect(() => {
    if (pageIndex > totalPages - 1) {
      setPageIndex(Math.max(0, totalPages - 1));
    }
  }, [pageIndex, totalPages]);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    };
  }, []);

  const flashStatus = (msg: string) => {
    setErrorMessage('');
    setStatusMessage(msg);
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    statusTimerRef.current = setTimeout(() => setStatusMessage(''), 3200);
  };

  const showError = (msg: string) => {
    setStatusMessage('');
    setErrorMessage(msg);
  };

  const flipHintText = useMemo(() => {
    if (options.orientation === 'portrait') {
      return options.flipEdge === 'long' ? ui.flipHintLongColumns : ui.flipHintShortRows;
    }
    return options.flipEdge === 'long' ? ui.flipHintLongRows : ui.flipHintShortColumns;
  }, [options.flipEdge, options.orientation, ui]);

  const sheetLabels: SheetLabels = useMemo(
    () => ({
      deckTitle: deckTitle.trim() || ui.deckSpanish,
      frontLabel: ui.frontSheetTitle,
      backLabel: ui.backSheetTitle,
      frontShort: ui.frontShort,
      backShort: ui.backShort,
      pageLabel: ui.pageLabel,
      flipHint: flipHintText,
      sheetAriaFront: ui.sheetAriaFront,
      sheetAriaBack: ui.sheetAriaBack,
    }),
    [deckTitle, flipHintText, ui],
  );

  const detectedFormatLabel = useMemo(() => {
    switch (parsed.detectedFormat) {
      case 'pipe':
        return ui.formatPipe;
      case 'tab':
        return ui.formatTab;
      case 'csv':
        return ui.formatCsv;
      case 'mixed':
        return ui.formatMixed;
      default:
        return ui.formatEmpty;
    }
  }, [parsed.detectedFormat, ui]);

  const warningText = (warning: ParseWarning): string => {
    let reason = ui.warnMissingDelimiter;
    if (warning.reason === 'emptyFront') reason = ui.warnEmptyFront;
    else if (warning.reason === 'emptyBack') reason = ui.warnEmptyBack;
    else if (warning.reason === 'truncatedDeck') reason = ui.warnTruncatedDeck;
    else if (warning.reason === 'truncatedText') reason = ui.warnTruncatedText;
    return `${ui.warnLinePrefix} ${warning.lineNumber}: ${reason}`;
  };

  const loadStarterDeck = (deckId: StarterDeckId) => {
    const data = ui[DECK_DATA_KEYS[deckId]];
    setActiveDeckId(deckId);
    setDeckTitle(ui[DECK_TITLE_KEYS[deckId]]);
    setBulkText(data);
    setEditableCards(parseBulkCards(data).cards);
    setPageIndex(0);
    setErrorMessage('');
  };

  const handleBulkChange = (value: string) => {
    setBulkText(value);
    setEditableCards(parseBulkCards(value).cards);
  };

  const updateOption = <K extends keyof SheetOptions>(key: K, value: SheetOptions[K]) => {
    setOptions((prev) => normalizeOptions({ ...prev, [key]: value }));
  };

  const handleCardEdit = (idx: number, field: 'front' | 'back', value: string) => {
    const next: Flashcard[] = editableCards.map((card, i) =>
      i === idx ? { ...card, [field]: value.slice(0, BOUNDS.maxTextLength) } : card,
    );
    setEditableCards(next);
    const complete: Flashcard[] = next.filter((c) => c.front.trim().length > 0 && c.back.trim().length > 0);
    setBulkText(serializeCardsTxt(complete));
  };

  const handleAddCard = () => {
    if (editableCards.length >= BOUNDS.maxCards) return;
    const next: Flashcard[] = [
      ...editableCards,
      {
        id: `card-new-${Date.now()}-${editableCards.length + 1}`,
        front: '',
        back: '',
      },
    ];
    setEditableCards(next);
    setPageIndex(Math.max(0, getSheetCount(next.length, options.grid) - 1));
  };

  const handleRemoveCard = (idx: number) => {
    const next: Flashcard[] = editableCards.filter((_, i) => i !== idx);
    setEditableCards(next);
    const complete: Flashcard[] = next.filter((c) => c.front.trim().length > 0 && c.back.trim().length > 0);
    setBulkText(serializeCardsTxt(complete));
  };

  const handleClearDeck = () => {
    setBulkText('');
    setEditableCards([]);
    setPageIndex(0);
    setErrorMessage('');
  };

  const handleResetLayout = () => {
    setOptions(DEFAULT_OPTIONS);
    setExportDpi(300);
    setPreviewMode('both');
    setErrorMessage('');
  };

  const exportPngSide = async (side: SheetSide, targetPage = safePageIndex): Promise<boolean> => {
    if (cards.length === 0) {
      showError(ui.errorTooFewCards);
      return false;
    }
    const canvas = renderSheetToCanvas(cards, targetPage, options, side, sheetLabels, exportDpi);
    if (!canvas) {
      showError(ui.errorCanvasUnavailable);
      return false;
    }
    const fileSlug = slugifyFileName(deckTitle);
    const fileName = `${fileSlug}-sheet-${targetPage + 1}-${side}-${exportDpi}dpi.png`;
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (!blob) {
          showError(ui.exportErrorPng);
          resolve(false);
          return;
        }
        triggerBlobDownload(blob, fileName);
        resolve(true);
      }, 'image/png');
    });
  };

  const handleDownloadPng = async (side: SheetSide) => {
    setBusyExport(true);
    try {
      const ok = await exportPngSide(side);
      if (ok) flashStatus(ui.exportSuccessPng);
    } catch {
      showError(ui.exportErrorPng);
    } finally {
      setBusyExport(false);
    }
  };

  const handleDownloadBothPng = async () => {
    if (cards.length === 0) {
      showError(ui.errorTooFewCards);
      return;
    }
    setBusyExport(true);
    try {
      const frontOk = await exportPngSide('front');
      if (frontOk) {
        await new Promise((resolve) => setTimeout(resolve, 180));
        const backOk = await exportPngSide('back');
        if (backOk) flashStatus(ui.exportSuccessPng);
      }
    } catch {
      showError(ui.exportErrorPng);
    } finally {
      setBusyExport(false);
    }
  };

  const handleDownloadSvg = (side: SheetSide) => {
    if (cards.length === 0) {
      showError(ui.errorTooFewCards);
      return;
    }
    const svgString = buildSheetSvg(cards, safePageIndex, options, side, sheetLabels);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const fileSlug = slugifyFileName(deckTitle);
    triggerBlobDownload(blob, `${fileSlug}-sheet-${safePageIndex + 1}-${side}.svg`);
    flashStatus(ui.exportSuccessSvg);
  };

  const handleDownloadCsv = () => {
    if (cards.length === 0) {
      showError(ui.errorTooFewCards);
      return;
    }
    const csv = serializeCardsCsv(cards, ui.csvHeaderFront, ui.csvHeaderBack);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const fileSlug = slugifyFileName(deckTitle);
    triggerBlobDownload(blob, `${fileSlug}.csv`);
  };

  const handlePrint = () => {
    if (cards.length === 0) {
      showError(ui.errorTooFewCards);
      return;
    }
    setErrorMessage('');
    window.print();
  };

  const txtExport = useMemo(() => serializeCardsTxt(cards), [cards]);
  const printSheets: { pageIndex: number; side: SheetSide }[] = useMemo(() => {
    const list: { pageIndex: number; side: SheetSide }[] = [];
    for (let i = 0; i < totalPages; i++) {
      list.push({ pageIndex: i, side: 'front' });
      list.push({ pageIndex: i, side: 'back' });
    }
    return list;
  }, [totalPages]);
  const paperDimCss = `${layout.widthMm}mm ${layout.heightMm}mm`;

  const formatMm = (value: number): string =>
    `${formatNumber(lang, value, { minimumFractionDigits: value % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })} ${ui.unitMm}`;

  const themeSwatchDot = (themeId: CardThemeId) => {
    const t = THEMES[themeId];
    return (
      <span
        aria-hidden="true"
        style={{
          display: 'inline-block',
          width: 12,
          height: 12,
          borderRadius: 999,
          background: t.accent,
          border: `1.5px solid ${t.border}`,
          flexShrink: 0,
        }}
      />
    );
  };

  return (
    <div dir={dir} className="fc-studio">
      <style>{`
        .fc-studio {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
        }
        .fc-preview-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
          gap: 1rem;
          align-items: start;
        }
        .fc-sheet-card {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          min-width: 0;
        }
        .fc-sheet-frame {
          background: #ffffff;
          border: 1px solid var(--border, #d4d4d8);
          border-radius: 10px;
          overflow: hidden;
          box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08);
        }
        .fc-card-list {
          display: flex;
          flex-direction: column;
          gap: 0.55rem;
          max-height: 360px;
          overflow-y: auto;
          padding-inline-end: 0.25rem;
        }
        .fc-card-row {
          display: grid;
          grid-template-columns: auto 1fr 1fr auto;
          gap: 0.45rem;
          align-items: center;
          padding: 0.45rem;
          border: 1px solid var(--border, #e4e4e7);
          border-radius: 8px;
          background: var(--surface, #fafafa);
        }
        .fc-card-row input {
          min-width: 0;
          width: 100%;
        }
        .fc-chip-group {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
        }
        .fc-check-row {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.92rem;
          cursor: pointer;
        }
        .fc-check-row input[type="checkbox"] {
          width: 1rem;
          height: 1rem;
          flex-shrink: 0;
        }
        .fc-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          padding: 0.2rem 0.6rem;
          border-radius: 999px;
          border: 1px solid var(--border, #d4d4d8);
          font-size: 0.78rem;
          font-weight: 600;
          background: var(--surface, #f8fafc);
          color: var(--ink, #18181b);
        }
        .fc-stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(135px, 1fr));
          gap: 0.65rem;
        }
        .fc-alert {
          padding: 0.65rem 0.85rem;
          border-radius: 8px;
          border: 1px solid #fca5a5;
          background: #fef2f2;
          color: #991b1b;
          font-size: 0.9rem;
        }
        .fc-status {
          padding: 0.6rem 0.85rem;
          border-radius: 8px;
          border: 1px solid #86efac;
          background: #f0fdf4;
          color: #166534;
          font-size: 0.9rem;
        }
        .fc-warn-box {
          padding: 0.6rem 0.8rem;
          border-radius: 8px;
          border: 1px solid #fcd34d;
          background: #fffbeb;
          color: #92400e;
          font-size: 0.84rem;
        }
        .fc-warn-box ul {
          margin: 0.35rem 0 0;
          padding-inline-start: 1.15rem;
        }
        .fc-print-only {
          display: none;
        }
        @media (max-width: 600px) {
          .fc-card-row {
            grid-template-columns: auto 1fr auto;
          }
          .fc-card-row .fc-card-back {
            grid-column: 1 / -1;
          }
        }
        @media print {
          @page {
            size: ${paperDimCss};
            margin: 0;
          }
          body * {
            visibility: hidden !important;
          }
          .fc-print-only,
          .fc-print-only * {
            visibility: visible !important;
          }
          .fc-print-only {
            display: block !important;
            position: fixed;
            inset: 0;
            width: 100%;
            background: #ffffff;
            z-index: 99999;
          }
          .fc-print-sheet {
            width: ${layout.widthMm}mm;
            height: ${layout.heightMm}mm;
            break-after: page;
            page-break-after: always;
            overflow: hidden;
          }
          .fc-print-sheet:last-child {
            break-after: auto;
            page-break-after: auto;
          }
        }
      `}</style>

      <div className="split">
        {/* LEFT COLUMN: Deck Editor, Sheet Geometry, Style & Overlays */}
        <div className="stack">
          {/* Deck & Cards Panel */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
                <IconTable size={20} aria-hidden="true" />
                {ui.deckSectionTitle}
              </h2>
              <span className="fc-pill" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {`${cards.length} ${ui.cardsCountLabel} · ${totalPages} ${ui.sheetsCountLabel}`}
              </span>
            </div>

            <label htmlFor={deckTitleId} className="stack" style={{ gap: '0.3rem' }}>
              <span>{ui.deckTitleLabel}</span>
              <input
                id={deckTitleId}
                type="text"
                maxLength={80}
                value={deckTitle}
                placeholder={ui.deckTitlePlaceholder}
                onChange={(e) => setDeckTitle(e.target.value)}
              />
            </label>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <IconSparkles size={16} aria-hidden="true" />
                {ui.starterDecksLabel}
              </span>
              <div className="fc-chip-group">
                {STARTER_DECK_ORDER.map((deckId) => (
                  <button
                    key={deckId}
                    type="button"
                    className={`btn${activeDeckId === deckId ? ' primary' : ''}`}
                    onClick={() => loadStarterDeck(deckId)}
                  >
                    {ui[DECK_TITLE_KEYS[deckId]]}
                  </button>
                ))}
              </div>
            </div>

            <div className="actions" style={{ justifyContent: 'space-between' }}>
              <div className="fc-chip-group">
                <button
                  type="button"
                  className={`btn${editorMode === 'bulk' ? ' primary' : ''}`}
                  onClick={() => setEditorMode('bulk')}
                >
                  {ui.editorModeBulk}
                </button>
                <button
                  type="button"
                  className={`btn${editorMode === 'cards' ? ' primary' : ''}`}
                  onClick={() => {
                    setEditableCards(parseBulkCards(bulkText).cards);
                    setEditorMode('cards');
                  }}
                >
                  {`${ui.editorModeCards} (${cards.length})`}
                </button>
              </div>
              <button
                type="button"
                className="btn"
                onClick={handleClearDeck}
                disabled={!bulkText && editableCards.length === 0}
              >
                <IconTrash size={16} aria-hidden="true" />
                {ui.clearDeck}
              </button>
            </div>

            {editorMode === 'bulk' ? (
              <div className="stack" style={{ gap: '0.35rem' }}>
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                  <label htmlFor={bulkInputId}>{ui.bulkInputLabel}</label>
                  <span className="fc-pill">
                    {`${ui.parseFormatLabel}: ${detectedFormatLabel}`}
                  </span>
                </div>
                <textarea
                  id={bulkInputId}
                  rows={8}
                  value={bulkText}
                  maxLength={BOUNDS.maxBulkChars}
                  placeholder={ui.bulkPlaceholder}
                  onChange={(e) => handleBulkChange(e.target.value)}
                  style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.86rem' }}
                />
                <p className="meta" style={{ margin: 0 }}>
                  {ui.bulkInputHint}
                </p>
              </div>
            ) : (
              <div className="stack" style={{ gap: '0.6rem' }}>
                <div className="fc-card-list">
                  {editableCards.map((card, idx) => (
                    <div key={`${card.id}-${idx}`} className="fc-card-row">
                      <span
                        className="meta"
                        style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', minWidth: 28 }}
                      >
                        {`${ui.cardNumberPrefix}${idx + 1}`}
                      </span>
                      <input
                        type="text"
                        aria-label={`${ui.cardFrontLabel} ${idx + 1}`}
                        value={card.front}
                        maxLength={BOUNDS.maxTextLength}
                        placeholder={ui.cardFrontPlaceholder}
                        onChange={(e) => handleCardEdit(idx, 'front', e.target.value)}
                      />
                      <input
                        type="text"
                        className="fc-card-back"
                        aria-label={`${ui.cardBackLabel} ${idx + 1}`}
                        value={card.back}
                        maxLength={BOUNDS.maxTextLength}
                        placeholder={ui.cardBackPlaceholder}
                        onChange={(e) => handleCardEdit(idx, 'back', e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.removeCard} ${idx + 1}`}
                        onClick={() => handleRemoveCard(idx)}
                      >
                        <IconTrash size={16} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                  {editableCards.length === 0 && (
                    <p className="meta" style={{ margin: 0 }}>
                      {ui.emptyDeckNotice}
                    </p>
                  )}
                </div>
                <div className="actions">
                  <button
                    type="button"
                    className="btn primary"
                    onClick={handleAddCard}
                    disabled={editableCards.length >= BOUNDS.maxCards}
                  >
                    <IconPlus size={16} aria-hidden="true" />
                    {ui.addCard}
                  </button>
                </div>
              </div>
            )}

            {parsed.warnings.length > 0 && (
              <div className="fc-warn-box" role="status">
                <strong>{ui.warningsTitle}</strong>
                <ul>
                  {parsed.warnings.slice(0, 6).map((w, i) => (
                    <li key={`${w.lineNumber}-${w.reason}-${i}`}>{warningText(w)}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Layout & Duplex Geometry Panel */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
                <IconLayoutGrid size={20} aria-hidden="true" />
                {ui.layoutSectionTitle}
              </h2>
              <button type="button" className="btn" onClick={handleResetLayout}>
                <IconRefresh size={16} aria-hidden="true" />
                {ui.resetDefaults}
              </button>
            </div>

            <div className="pair">
              <label htmlFor={paperSelectId} className="stack" style={{ gap: '0.3rem' }}>
                <span>{ui.paperSizeLabel}</span>
                <select
                  id={paperSelectId}
                  value={options.paperSize}
                  onChange={(e) => updateOption('paperSize', e.target.value as PaperSizeId)}
                >
                  {PAPER_ORDER.map((id) => (
                    <option key={id} value={id}>
                      {ui[PAPER_SIZES[id].labelKey]}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor={orientationSelectId} className="stack" style={{ gap: '0.3rem' }}>
                <span>{ui.orientationLabel}</span>
                <select
                  id={orientationSelectId}
                  value={options.orientation}
                  onChange={(e) => updateOption('orientation', e.target.value as OrientationId)}
                >
                  <option value="portrait">{ui.orientationPortrait}</option>
                  <option value="landscape">{ui.orientationLandscape}</option>
                </select>
              </label>
            </div>

            <div className="pair">
              <label htmlFor={gridSelectId} className="stack" style={{ gap: '0.3rem' }}>
                <span>{ui.gridLabel}</span>
                <select
                  id={gridSelectId}
                  value={options.grid}
                  onChange={(e) => updateOption('grid', e.target.value as GridId)}
                >
                  {GRID_ORDER.map((id) => (
                    <option key={id} value={id}>
                      {ui[GRIDS[id].labelKey]}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor={flipSelectId} className="stack" style={{ gap: '0.3rem' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <IconFlipHorizontal size={16} aria-hidden="true" />
                  {ui.flipEdgeLabel}
                </span>
                <select
                  id={flipSelectId}
                  value={options.flipEdge}
                  onChange={(e) => updateOption('flipEdge', e.target.value as FlipEdgeId)}
                >
                  <option value="long">{ui.flipLong}</option>
                  <option value="short">{ui.flipShort}</option>
                </select>
              </label>
            </div>

            <div className="stack" style={{ gap: '0.55rem' }}>
              <span className="meta" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <IconAdjustments size={16} aria-hidden="true" />
                {`${ui.marginLabel} · ${ui.gapLabel} · ${ui.cornerRadiusLabel}`}
              </span>
              <Range
                label={ui.marginLabel}
                value={options.marginMm}
                min={BOUNDS.minMarginMm}
                max={BOUNDS.maxMarginMm}
                step={0.5}
                unit={` ${ui.unitMm}`}
                onChange={(val) => updateOption('marginMm', val)}
              />
              <Range
                label={ui.gapLabel}
                value={options.gapMm}
                min={BOUNDS.minGapMm}
                max={BOUNDS.maxGapMm}
                step={0.5}
                unit={` ${ui.unitMm}`}
                onChange={(val) => updateOption('gapMm', val)}
              />
              <Range
                label={ui.cornerRadiusLabel}
                value={options.cornerRadiusMm}
                min={BOUNDS.minCornerRadiusMm}
                max={BOUNDS.maxCornerRadiusMm}
                step={0.5}
                unit={` ${ui.unitMm}`}
                onChange={(val) => updateOption('cornerRadiusMm', val)}
              />
              <Range
                label={ui.fontScaleLabel}
                value={Math.round(options.fontScale * 100)}
                min={Math.round(BOUNDS.minFontScale * 100)}
                max={Math.round(BOUNDS.maxFontScale * 100)}
                step={5}
                unit="%"
                onChange={(val) => updateOption('fontScale', val / 100)}
              />
            </div>
          </section>

          {/* Theme & Overlays Panel */}
          <section className="panel stack">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
              <IconPalette size={20} aria-hidden="true" />
              {ui.styleSectionTitle}
            </h2>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.themeLabel}</span>
              <div className="fc-chip-group">
                {THEME_ORDER.map((themeId) => (
                  <button
                    key={themeId}
                    type="button"
                    className={`btn${options.theme === themeId ? ' primary' : ''}`}
                    onClick={() => updateOption('theme', themeId)}
                  >
                    {themeSwatchDot(themeId)}
                    {ui[THEMES[themeId].labelKey]}
                  </button>
                ))}
              </div>
            </div>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <label className="fc-check-row">
                <input
                  type="checkbox"
                  checked={options.cutGuides}
                  onChange={(e) => updateOption('cutGuides', e.target.checked)}
                />
                <IconScissors size={16} aria-hidden="true" />
                <span>{ui.cutGuidesLabel}</span>
              </label>
              <label className="fc-check-row">
                <input
                  type="checkbox"
                  checked={options.foldMarks}
                  onChange={(e) => updateOption('foldMarks', e.target.checked)}
                />
                <span>{ui.foldMarksLabel}</span>
              </label>
              <label className="fc-check-row">
                <input
                  type="checkbox"
                  checked={options.showIndex}
                  onChange={(e) => updateOption('showIndex', e.target.checked)}
                />
                <span>{ui.showIndexLabel}</span>
              </label>
              <label className="fc-check-row">
                <input
                  type="checkbox"
                  checked={options.showSideTag}
                  onChange={(e) => updateOption('showSideTag', e.target.checked)}
                />
                <span>{ui.showSideTagLabel}</span>
              </label>
              <label className="fc-check-row">
                <input
                  type="checkbox"
                  checked={options.showHeader}
                  onChange={(e) => updateOption('showHeader', e.target.checked)}
                />
                <span>{ui.showHeaderLabel}</span>
              </label>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Live Sheet Preview, Duplex Stats & Exports */}
        <div className="stack">
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
              <div className="fc-chip-group">
                <button
                  type="button"
                  className={`btn${previewMode === 'both' ? ' primary' : ''}`}
                  onClick={() => setPreviewMode('both')}
                >
                  {ui.previewModeBoth}
                </button>
                <button
                  type="button"
                  className={`btn${previewMode === 'front' ? ' primary' : ''}`}
                  onClick={() => setPreviewMode('front')}
                >
                  {ui.previewModeFront}
                </button>
                <button
                  type="button"
                  className={`btn${previewMode === 'back' ? ' primary' : ''}`}
                  onClick={() => setPreviewMode('back')}
                >
                  {ui.previewModeBack}
                </button>
              </div>

              <div className="actions" style={{ gap: '0.4rem' }}>
                <button
                  type="button"
                  className="btn"
                  disabled={safePageIndex <= 0}
                  onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                >
                  <IconChevronLeft size={16} aria-hidden="true" />
                  {ui.prevSheet}
                </button>
                <span className="fc-pill" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {`${ui.pageLabel} ${safePageIndex + 1} / ${totalPages}`}
                </span>
                <button
                  type="button"
                  className="btn"
                  disabled={safePageIndex >= totalPages - 1}
                  onClick={() => setPageIndex((p) => Math.min(totalPages - 1, p + 1))}
                >
                  {ui.nextSheet}
                  <IconChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="fc-stats-grid">
              <div className="stat">
                <span>{ui.statCardSize}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {`${formatNumber(lang, layout.cardWidthMm, { maximumFractionDigits: 1 })} × ${formatNumber(lang, layout.cardHeightMm, { maximumFractionDigits: 1 })} ${ui.unitMm}`}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statSheetSize}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {formatPaperSummary(options.paperSize, options.orientation)}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statExportPixels}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {`${exportWidthPx}×${exportHeightPx} px`}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statMirrorAxis}</span>
                <strong>
                  {flipAxis === 'columns' ? ui.mirrorBadgeColumns : ui.mirrorBadgeRows}
                </strong>
              </div>
            </div>

            {cards.length === 0 && (
              <div className="fc-alert" role="alert">
                {ui.emptyDeckNotice}
              </div>
            )}

            <div className="fc-preview-grid">
              {(previewMode === 'both' || previewMode === 'front') && (
                <div className="fc-sheet-card">
                  <div className="row" style={{ gap: '0.4rem' }}>
                    <strong>{ui.frontSheetTitle}</strong>
                    <span className="meta">{ui.mirrorNoteFront}</span>
                  </div>
                  <div className="fc-sheet-frame">
                    <SheetSvgPreview
                      cards={cards}
                      pageIndex={safePageIndex}
                      options={options}
                      side="front"
                      labels={sheetLabels}
                    />
                  </div>
                </div>
              )}

              {(previewMode === 'both' || previewMode === 'back') && (
                <div className="fc-sheet-card">
                  <div className="row" style={{ gap: '0.4rem' }}>
                    <strong>{ui.backSheetTitle}</strong>
                    <span className="fc-pill">
                      <IconFlipHorizontal size={14} aria-hidden="true" />
                      {flipAxis === 'columns' ? ui.mirrorBadgeColumns : ui.mirrorBadgeRows}
                    </span>
                  </div>
                  <div className="fc-sheet-frame">
                    <SheetSvgPreview
                      cards={cards}
                      pageIndex={safePageIndex}
                      options={options}
                      side="back"
                      labels={sheetLabels}
                    />
                  </div>
                </div>
              )}
            </div>

            <div
              className="meta"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.5rem',
                padding: '0.65rem 0.8rem',
                borderRadius: 8,
                border: '1px solid var(--border, #e4e4e7)',
                background: 'var(--surface, #f8fafc)',
              }}
            >
              <IconInfoCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>{`${ui.duplexTipTitle}: `}</strong>
                {`${ui.duplexTipBody} (${ui.fontScaleLabel}: ${formatPercent(lang, options.fontScale)}, ${ui.marginLabel}: ${formatMm(options.marginMm)})`}
              </span>
            </div>
          </section>

          {/* Export & Print Panel */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
                <IconDownload size={20} aria-hidden="true" />
                {ui.exportSectionTitle}
              </h2>
              <label
                htmlFor={dpiSelectId}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
              >
                <span className="meta">{ui.dpiLabel}</span>
                <select
                  id={dpiSelectId}
                  value={exportDpi}
                  onChange={(e) => setExportDpi(Number(e.target.value) as ExportDpi)}
                >
                  <option value={300}>{ui.dpi300}</option>
                  <option value={150}>{ui.dpi150}</option>
                </select>
              </label>
            </div>

            {errorMessage && (
              <div className="fc-alert" role="alert">
                {errorMessage}
              </div>
            )}
            {statusMessage && (
              <div className="fc-status" role="status" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconCheck size={17} aria-hidden="true" />
                {statusMessage}
              </div>
            )}

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={busyExport || cards.length === 0}
                onClick={handleDownloadBothPng}
              >
                <IconDownload size={18} aria-hidden="true" />
                {ui.downloadBothPng}
              </button>
              <button
                type="button"
                className="btn"
                disabled={busyExport || cards.length === 0}
                onClick={() => handleDownloadPng('front')}
              >
                <IconDownload size={17} aria-hidden="true" />
                {ui.downloadFrontPng}
              </button>
              <button
                type="button"
                className="btn"
                disabled={busyExport || cards.length === 0}
                onClick={() => handleDownloadPng('back')}
              >
                <IconDownload size={17} aria-hidden="true" />
                {ui.downloadBackPng}
              </button>
            </div>

            <div className="actions">
              <button
                type="button"
                className="btn"
                disabled={cards.length === 0}
                onClick={handlePrint}
              >
                <IconPrinter size={18} aria-hidden="true" />
                {ui.printSheets}
              </button>
              <button
                type="button"
                className="btn"
                disabled={cards.length === 0}
                onClick={() => handleDownloadSvg('front')}
              >
                <IconDownload size={17} aria-hidden="true" />
                {ui.downloadFrontSvg}
              </button>
              <button
                type="button"
                className="btn"
                disabled={cards.length === 0}
                onClick={() => handleDownloadSvg('back')}
              >
                <IconDownload size={17} aria-hidden="true" />
                {ui.downloadBackSvg}
              </button>
              <Copy text={txtExport} common={common}>
                {ui.copyTxt}
              </Copy>
              <button
                type="button"
                className="btn"
                disabled={cards.length === 0}
                onClick={handleDownloadCsv}
              >
                <IconCopy size={17} aria-hidden="true" />
                {ui.downloadCsv}
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Dedicated print-only full-deck alternating sheets */}
      <div className="fc-print-only" aria-hidden="true">
        {printSheets.map((item) => (
          <div key={`print-${item.pageIndex}-${item.side}`} className="fc-print-sheet">
            <SheetSvgPreview
              cards={cards}
              pageIndex={item.pageIndex}
              options={options}
              side={item.side}
              labels={sheetLabels}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
