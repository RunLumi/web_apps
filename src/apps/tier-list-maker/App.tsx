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
  IconCheck,
  IconDownload,
  IconEraser,
  IconFileUpload,
  IconInfoCircle,
  IconPalette,
  IconPhoto,
  IconPlus,
  IconRestore,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  addImageCard,
  addTextCardsBatch,
  addTier,
  BOARD_THEMES,
  CARD_COLORS,
  CARD_SHAPES,
  CARD_SIZE_PX,
  CARD_SIZES,
  CLASSIC_TIER_COLORS,
  clearTier,
  computeBoardStats,
  computeCanvasLayout,
  computeResizedDimensions,
  contrastTextColor,
  createPresetBoard,
  deleteCard,
  deleteTier,
  EXPORT_SCALE_OPTIONS,
  EXPORT_WIDTH_OPTIONS,
  formatSummaryText,
  getMonogram,
  IMAGE_RESIZE_MAX_PX,
  isAcceptedImageFile,
  isValidHexColor,
  MAX_CARD_LABEL_LENGTH,
  MAX_CARDS,
  MAX_IMAGE_FILE_BYTES,
  MAX_SUBTITLE_LENGTH,
  MAX_TIER_LABEL_LENGTH,
  MAX_TIERS,
  MAX_TITLE_LENGTH,
  MIN_TIERS,
  moveCard,
  moveTier,
  parseBoardJson,
  recolorTier,
  renameTier,
  resetAllCardsToPool,
  serializeBoardJson,
  slugifyFilename,
  stepCardOrder,
  stepCardTier,
  updateCard,
  type BoardJsonErrorCode,
  type BoardTheme,
  type CardItem,
  type CardShape,
  type CardSize,
  type ExportScale,
  type ExportWidth,
  type PresetId,
  type TierBoardState,
} from './tierList';

const POOL_TARGET_VALUE = '__pool__';

type NoticeTone = 'info' | 'error' | 'success';
type Notice = { tone: NoticeTone; message: string };

type PaletteTokens = {
  boardBg: string;
  rowBg: string;
  rowBorder: string;
  poolBg: string;
  titleColor: string;
  subtitleColor: string;
  mutedText: string;
  divider: string;
};

function getThemePalette(theme: BoardTheme): PaletteTokens {
  if (theme === 'light') {
    return {
      boardBg: '#F8FAFC',
      rowBg: '#FFFFFF',
      rowBorder: '#CBD5E1',
      poolBg: '#F1F5F9',
      titleColor: '#0F172A',
      subtitleColor: '#475569',
      mutedText: '#64748B',
      divider: '#E2E8F0',
    };
  }
  return {
    boardBg: '#0F172A',
    rowBg: '#1E293B',
    rowBorder: '#334155',
    poolBg: '#111827',
    titleColor: '#F8FAFC',
    subtitleColor: '#CBD5E1',
    mutedText: '#94A3B8',
    divider: '#334155',
  };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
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
  const webp = canvas.toDataURL('image/webp', 0.86);
  if (webp.startsWith('data:image/webp;base64,')) return webp;
  return canvas.toDataURL('image/png');
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2,
): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [''];
  const words = trimmed.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else if (!current) {
      lines.push(word);
      current = '';
    } else {
      lines.push(current);
      current = word;
    }
    if (lines.length === maxLines - 1 && current && ctx.measureText(current).width > maxWidth) {
      break;
    }
  }
  if (current) lines.push(current);

  if (lines.length > maxLines) {
    const clipped = lines.slice(0, maxLines);
    let last = clipped[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    clipped[maxLines - 1] = `${last}…`;
    return clipped;
  }
  if (lines.length === maxLines && ctx.measureText(lines[maxLines - 1]).width > maxWidth) {
    let last = lines[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = `${last}…`;
  }
  return lines;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const srcRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const dstRatio = w / Math.max(1, h);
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

async function renderBoardToPngBlob(
  state: TierBoardState,
  poolLabel: string,
): Promise<Blob> {
  const layout = computeCanvasLayout(state, poolLabel);
  const palette = getThemePalette(state.style.theme);
  const fontStack =
    '"Inter", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif';

  const canvas = document.createElement('canvas');
  canvas.width = layout.pixelWidth;
  canvas.height = layout.pixelHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas-unavailable');

  ctx.scale(layout.scale, layout.scale);

  // Outer canvas background
  ctx.fillStyle = palette.boardBg;
  ctx.fillRect(0, 0, layout.logicalWidth, layout.logicalHeight);

  // Header
  const hasTitle = state.title.trim().length > 0;
  const hasSubtitle = state.subtitle.trim().length > 0;
  if (hasTitle || hasSubtitle) {
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    let textY = layout.padding;
    if (hasTitle) {
      ctx.fillStyle = palette.titleColor;
      ctx.font = `800 32px ${fontStack}`;
      ctx.fillText(state.title.trim(), layout.padding, textY, layout.logicalWidth - layout.padding * 2);
      textY += 42;
    }
    if (hasSubtitle) {
      ctx.fillStyle = palette.subtitleColor;
      ctx.font = `500 18px ${fontStack}`;
      ctx.fillText(state.subtitle.trim(), layout.padding, textY, layout.logicalWidth - layout.padding * 2);
    }
  }

  // Preload image cards
  const imageCache = new Map<string, HTMLImageElement>();
  const imageCards = state.cards.filter((card) => Boolean(card.imageDataUrl));
  await Promise.all(
    imageCards.map(async (card) => {
      if (!card.imageDataUrl) return;
      try {
        const img = await loadImageElement(card.imageDataUrl);
        imageCache.set(card.id, img);
      } catch {
        // Fallback to monogram badge if an image fails to decode
      }
    }),
  );

  const radius = state.style.cardShape === 'rounded' ? 12 : 0;
  const rowWidth = layout.logicalWidth - layout.padding * 2;
  const allRows = layout.poolRow ? [...layout.rows, layout.poolRow] : layout.rows;

  for (const row of allRows) {
    const rx = layout.padding;
    const ry = row.y;
    const rh = row.height;

    // Row container
    drawRoundedRectPath(ctx, rx, ry, rowWidth, rh, state.style.cardShape === 'rounded' ? 10 : 0);
    ctx.fillStyle = row.isPool ? palette.poolBg : palette.rowBg;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = palette.rowBorder;
    ctx.stroke();

    // Left colored label cell (clipped to row)
    ctx.save();
    drawRoundedRectPath(ctx, rx, ry, rowWidth, rh, state.style.cardShape === 'rounded' ? 10 : 0);
    ctx.clip();
    ctx.fillStyle = row.color;
    ctx.fillRect(rx, ry, layout.labelColumnWidth, rh);
    ctx.restore();

    // Divider line
    ctx.beginPath();
    ctx.moveTo(rx + layout.labelColumnWidth, ry);
    ctx.lineTo(rx + layout.labelColumnWidth, ry + rh);
    ctx.strokeStyle = palette.rowBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Tier label text
    const labelText = row.label.trim() || '-';
    ctx.fillStyle = contrastTextColor(row.color);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelFontSize = labelText.length <= 2 ? 32 : labelText.length <= 6 ? 22 : 16;
    ctx.font = `800 ${labelFontSize}px ${fontStack}`;
    const labelLines = wrapCanvasText(ctx, labelText, layout.labelColumnWidth - 20, 3);
    const lineHeight = labelFontSize * 1.18;
    const totalLabelHeight = labelLines.length * lineHeight;
    let labelY = ry + rh / 2 - totalLabelHeight / 2 + lineHeight / 2;
    for (const line of labelLines) {
      ctx.fillText(line, rx + layout.labelColumnWidth / 2, labelY);
      labelY += lineHeight;
    }

    // Cards
    for (const rect of row.cards) {
      const { card, x, y, width, height } = rect;
      ctx.save();
      drawRoundedRectPath(ctx, x, y, width, height, radius);
      ctx.clip();

      const loadedImg = imageCache.get(card.id);
      if (loadedImg) {
        drawCoverImage(ctx, loadedImg, x, y, width, height);
        // Subtle bottom label bar over uploaded image
        const barH = Math.max(20, Math.round(height * 0.27));
        const grad = ctx.createLinearGradient(x, y + height - barH - 8, x, y + height);
        grad.addColorStop(0, 'rgba(15, 23, 42, 0)');
        grad.addColorStop(0.45, 'rgba(15, 23, 42, 0.72)');
        grad.addColorStop(1, 'rgba(15, 23, 42, 0.92)');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y + height - barH - 8, width, barH + 8);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `700 ${width <= 72 ? 10 : width <= 92 ? 11 : 13}px ${fontStack}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const caption = wrapCanvasText(ctx, card.label, width - 8, 1)[0];
        ctx.fillText(caption, x + width / 2, y + height - barH / 2);
      } else {
        // Rich colored monogram badge
        const bgGrad = ctx.createLinearGradient(x, y, x + width, y + height);
        bgGrad.addColorStop(0, card.color);
        bgGrad.addColorStop(1, card.color);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(x, y, width, height);

        // Subtle sheen overlay
        const sheen = ctx.createLinearGradient(x, y, x, y + height);
        sheen.addColorStop(0, 'rgba(255,255,255,0.18)');
        sheen.addColorStop(0.55, 'rgba(255,255,255,0.0)');
        sheen.addColorStop(1, 'rgba(0,0,0,0.28)');
        ctx.fillStyle = sheen;
        ctx.fillRect(x, y, width, height);

        const fg = contrastTextColor(card.color);
        ctx.fillStyle = fg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const monoSize = width <= 72 ? 20 : width <= 92 ? 26 : 32;
        ctx.font = `900 ${monoSize}px ${fontStack}`;
        ctx.fillText(getMonogram(card.label), x + width / 2, y + height * 0.42);

        const capSize = width <= 72 ? 9.5 : width <= 92 ? 11 : 13;
        ctx.font = `700 ${capSize}px ${fontStack}`;
        const capLines = wrapCanvasText(ctx, card.label, width - 10, 2);
        const capLineH = capSize * 1.15;
        let capY = y + height * 0.78 - ((capLines.length - 1) * capLineH) / 2;
        for (const line of capLines) {
          ctx.fillText(line, x + width / 2, capY);
          capY += capLineH;
        }
      }

      ctx.restore();

      // Card border
      drawRoundedRectPath(ctx, x, y, width, height, radius);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('blob-failed'));
      },
      'image/png',
    );
  });
}

function getJsonErrorMessage(code: BoardJsonErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'empty':
      return ui.errorJsonEmpty;
    case 'tooLarge':
      return ui.errorJsonTooLarge;
    case 'invalidJson':
      return ui.errorJsonInvalid;
    case 'invalidSchema':
      return ui.errorJsonSchema;
    case 'invalidVersion':
      return ui.errorJsonVersion;
    case 'invalidTiers':
      return ui.errorJsonTiers;
    case 'invalidCards':
      return ui.errorJsonCards;
    case 'invalidStyle':
      return ui.errorJsonStyle;
    case 'tooManyTiers':
      return ui.errorJsonTooManyTiers;
    case 'tooManyCards':
      return ui.errorJsonTooManyCards;
    case 'invalidImageUrl':
      return ui.errorJsonImageUrl;
  }
}

function formatCardCount(count: number, ui: Record<string, string>): string {
  return `${count} ${count === 1 ? ui.cardCountSingular : ui.cardCountUnit}`;
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const [board, setBoard] = useState<TierBoardState>(() => createPresetBoard('web-dev-stack'));
  const [activePreset, setActivePreset] = useState<PresetId>('web-dev-stack');
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [editingTierId, setEditingTierId] = useState<string | null>(null);
  const [hexDraft, setHexDraft] = useState<string>('');
  const [batchText, setBatchText] = useState<string>('');
  const [batchTargetTierId, setBatchTargetTierId] = useState<string>(POOL_TARGET_VALUE);
  const [dragCardId, setDragCardId] = useState<string | null>(null);
  const [dropZoneKey, setDropZoneKey] = useState<string | null>(null);
  const [dropBeforeCardId, setDropBeforeCardId] = useState<string | null>(null);
  const [exporting, setExporting] = useState<boolean>(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const palette = useMemo(() => getThemePalette(board.style.theme), [board.style.theme]);
  const stats = useMemo(
    () => computeBoardStats(board, ui.unrankedPoolHeading),
    [board, ui.unrankedPoolHeading],
  );
  const canvasLayout = useMemo(
    () => computeCanvasLayout(board, ui.unrankedPoolHeading),
    [board, ui.unrankedPoolHeading],
  );
  const summaryText = useMemo(
    () => formatSummaryText(board, ui.unrankedPoolHeading),
    [board, ui.unrankedPoolHeading],
  );

  const selectedCard = useMemo(
    () => board.cards.find((card) => card.id === selectedCardId) ?? null,
    [board.cards, selectedCardId],
  );
  const editingTier = useMemo(
    () => board.tiers.find((tier) => tier.id === editingTierId) ?? null,
    [board.tiers, editingTierId],
  );

  const poolCards = useMemo(() => {
    const validIds = new Set(board.tiers.map((tier) => tier.id));
    return board.cards.filter((card) => card.tierId === null || !validIds.has(card.tierId));
  }, [board.cards, board.tiers]);

  const cardSizePx = CARD_SIZE_PX[board.style.cardSize];
  const cardRadiusPx = board.style.cardShape === 'rounded' ? 10 : 0;

  const setTransientNotice = useCallback((tone: NoticeTone, message: string) => {
    setNotice({ tone, message });
  }, []);

  const handleLoadPreset = useCallback(
    (preset: PresetId) => {
      const next = createPresetBoard(preset);
      setBoard(next);
      setActivePreset(preset);
      setSelectedCardId(null);
      setEditingTierId(null);
      setNotice(null);
      setBatchTargetTierId(POOL_TARGET_VALUE);
    },
    [],
  );

  const handleOpenTierEditor = useCallback(
    (tierId: string) => {
      const tier = board.tiers.find((item) => item.id === tierId);
      if (!tier) return;
      setEditingTierId(tierId);
      setHexDraft(tier.color);
      setNotice(null);
    },
    [board.tiers],
  );

  const handleApplyTierHex = useCallback(() => {
    if (!editingTier) return;
    if (!isValidHexColor(hexDraft)) {
      setTransientNotice('error', ui.errorHexInvalid);
      return;
    }
    setBoard((prev) => recolorTier(prev, editingTier.id, hexDraft));
    setNotice(null);
  }, [editingTier, hexDraft, setTransientNotice, ui.errorHexInvalid]);

  const handleAddTier = useCallback(() => {
    if (board.tiers.length >= MAX_TIERS) {
      setTransientNotice('error', ui.errorTierMax);
      return;
    }
    setBoard((prev) => addTier(prev));
    setNotice(null);
  }, [board.tiers.length, setTransientNotice, ui.errorTierMax]);

  const handleDeleteTier = useCallback(
    (tierId: string) => {
      if (board.tiers.length <= MIN_TIERS) {
        setTransientNotice('error', ui.errorTierMin);
        return;
      }
      setBoard((prev) => deleteTier(prev, tierId));
      if (editingTierId === tierId) setEditingTierId(null);
      if (batchTargetTierId === tierId) setBatchTargetTierId(POOL_TARGET_VALUE);
      setNotice(null);
    },
    [batchTargetTierId, board.tiers.length, editingTierId, setTransientNotice, ui.errorTierMin],
  );

  const handleAddBatch = useCallback(() => {
    const targetTierId = batchTargetTierId === POOL_TARGET_VALUE ? null : batchTargetTierId;
    if (!batchText.trim()) {
      setTransientNotice('error', ui.errorBatchEmpty);
      return;
    }
    if (board.cards.length >= MAX_CARDS) {
      setTransientNotice('error', ui.errorCardLimit);
      return;
    }
    const result = addTextCardsBatch(board, batchText, targetTierId);
    if (result.addedCount === 0) {
      setTransientNotice('error', ui.errorBatchEmpty);
      return;
    }
    setBoard(result.state);
    setBatchText('');
    const msg =
      result.skippedCount > 0
        ? `${result.addedCount} ${ui.batchAddedStatus} · ${result.skippedCount} ${ui.batchSkippedStatus}`
        : `${result.addedCount} ${ui.batchAddedStatus}`;
    setTransientNotice('success', msg);
  }, [batchTargetTierId, batchText, board, setTransientNotice, ui]);

  const handleUploadImages = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(event.target.files ?? []);
      event.target.value = '';
      if (files.length === 0) return;

      const targetTierId = batchTargetTierId === POOL_TARGET_VALUE ? null : batchTargetTierId;
      let working = board;
      let added = 0;
      let badType = false;
      let tooLarge = false;
      let decodeErr = false;
      let limitHit = false;

      for (const file of files) {
        if (working.cards.length >= MAX_CARDS) {
          limitHit = true;
          break;
        }
        if (!isAcceptedImageFile(file.type, file.name)) {
          badType = true;
          continue;
        }
        if (file.size <= 0 || file.size > MAX_IMAGE_FILE_BYTES) {
          tooLarge = true;
          continue;
        }
        try {
          const dataUrl = await resizeImageFileToDataUrl(file);
          const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
          working = addImageCard(working, cleanName || file.name, dataUrl, targetTierId);
          added += 1;
        } catch {
          decodeErr = true;
        }
      }

      if (added > 0) {
        setBoard(working);
      }

      const warnings: string[] = [];
      if (badType) warnings.push(ui.errorImageType);
      if (tooLarge) warnings.push(ui.errorImageTooLarge);
      if (decodeErr) warnings.push(ui.errorImageDecode);
      if (limitHit) warnings.push(ui.errorCardLimit);

      if (warnings.length > 0) {
        setTransientNotice('error', warnings.join(' '));
      } else if (added > 0) {
        setTransientNotice('success', `${added} ${ui.imagesAddedStatus}`);
      }
    },
    [batchTargetTierId, board, setTransientNotice, ui],
  );

  const handleExportPng = useCallback(async () => {
    setExporting(true);
    setTransientNotice('info', ui.exportingStatus);
    try {
      const blob = await renderBoardToPngBlob(board, ui.unrankedPoolHeading);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${slugifyFilename(board.title)}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setTransientNotice('success', ui.exportDoneStatus);
    } catch {
      setTransientNotice('error', ui.errorExportFailed);
    } finally {
      setExporting(false);
    }
  }, [board, setTransientNotice, ui]);

  const handleSaveJson = useCallback(() => {
    const json = serializeBoardJson(board);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slugifyFilename(board.title)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }, [board]);

  const handleLoadJson = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const result = parseBoardJson(text);
        if (!result.ok) {
          setTransientNotice('error', getJsonErrorMessage(result.error, ui));
          return;
        }
        setBoard(result.state);
        setSelectedCardId(null);
        setEditingTierId(null);
        setBatchTargetTierId(POOL_TARGET_VALUE);
        setTransientNotice('success', ui.jsonLoadedStatus);
      } catch {
        setTransientNotice('error', ui.errorJsonInvalid);
      }
    },
    [setTransientNotice, ui],
  );

  // Drag-and-drop handlers
  const handleCardDragStart = useCallback((event: DragEvent<HTMLButtonElement>, cardId: string) => {
    setDragCardId(cardId);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', cardId);
  }, []);

  const handleDragEnd = useCallback(() => {
    setDragCardId(null);
    setDropZoneKey(null);
    setDropBeforeCardId(null);
  }, []);

  const handleRowDragOver = useCallback(
    (event: DragEvent<HTMLDivElement>, zoneKey: string) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      if (dropZoneKey !== zoneKey) setDropZoneKey(zoneKey);
      if (dropBeforeCardId !== null) setDropBeforeCardId(null);
    },
    [dropBeforeCardId, dropZoneKey],
  );

  const handleCardDragOver = useCallback(
    (event: DragEvent<HTMLButtonElement>, zoneKey: string, targetCardId: string) => {
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = 'move';
      if (dropZoneKey !== zoneKey) setDropZoneKey(zoneKey);
      if (dropBeforeCardId !== targetCardId) setDropBeforeCardId(targetCardId);
    },
    [dropBeforeCardId, dropZoneKey],
  );

  const handleDropOnZone = useCallback(
    (event: DragEvent<HTMLElement>, targetTierId: string | null, beforeCardId?: string | null) => {
      event.preventDefault();
      event.stopPropagation();
      const draggedId = dragCardId || event.dataTransfer.getData('text/plain');
      if (draggedId) {
        setBoard((prev) => moveCard(prev, draggedId, targetTierId, beforeCardId));
      }
      setDragCardId(null);
      setDropZoneKey(null);
      setDropBeforeCardId(null);
    },
    [dragCardId],
  );

  const renderCardTile = (card: CardItem, zoneKey: string, tierId: string | null) => {
    const isSelected = selectedCardId === card.id;
    const isDropTarget = dropBeforeCardId === card.id && dropZoneKey === zoneKey;
    const fg = contrastTextColor(card.color);

    return (
      <button
        key={card.id}
        type="button"
        draggable
        onDragStart={(e) => handleCardDragStart(e, card.id)}
        onDragEnd={handleDragEnd}
        onDragOver={(e) => handleCardDragOver(e, zoneKey, card.id)}
        onDrop={(e) => handleDropOnZone(e, tierId, card.id)}
        onClick={() => setSelectedCardId(isSelected ? null : card.id)}
        aria-pressed={isSelected}
        aria-label={card.label}
        style={{
          width: `${cardSizePx}px`,
          height: `${cardSizePx}px`,
          borderRadius: `${cardRadiusPx}px`,
          border: isSelected
            ? '2.5px solid #38BDF8'
            : isDropTarget
              ? '2px dashed #38BDF8'
              : '1px solid rgba(255,255,255,0.2)',
          boxShadow: isSelected
            ? '0 0 0 3px rgba(56,189,248,0.35)'
            : '0 2px 6px rgba(0,0,0,0.22)',
          padding: 0,
          position: 'relative',
          overflow: 'hidden',
          cursor: 'grab',
          flexShrink: 0,
          backgroundColor: card.color,
          backgroundImage: card.imageDataUrl
            ? undefined
            : 'linear-gradient(180deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0) 55%, rgba(0,0,0,0.28) 100%)',
          opacity: dragCardId === card.id ? 0.55 : 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'transform 120ms ease, box-shadow 120ms ease',
        }}
      >
        {card.imageDataUrl ? (
          <>
            <img
              src={card.imageDataUrl}
              alt={card.label}
              draggable={false}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
                pointerEvents: 'none',
              }}
            />
            <span
              style={{
                position: 'absolute',
                insetInline: 0,
                bottom: 0,
                padding: '3px 4px',
                fontSize: cardSizePx <= 72 ? '9px' : '10px',
                fontWeight: 700,
                lineHeight: 1.15,
                color: '#FFFFFF',
                background:
                  'linear-gradient(180deg, rgba(15,23,42,0) 0%, rgba(15,23,42,0.88) 100%)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {card.label}
            </span>
          </>
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              width: '100%',
              height: '100%',
              padding: '4px',
              gap: '2px',
              color: fg,
              pointerEvents: 'none',
            }}
          >
            <span
              style={{
                fontSize: cardSizePx <= 72 ? '18px' : cardSizePx <= 92 ? '23px' : '28px',
                fontWeight: 900,
                lineHeight: 1,
                letterSpacing: '-0.03em',
              }}
            >
              {getMonogram(card.label)}
            </span>
            <span
              style={{
                fontSize: cardSizePx <= 72 ? '9px' : cardSizePx <= 92 ? '10px' : '11.5px',
                fontWeight: 700,
                lineHeight: 1.12,
                textAlign: 'center',
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
              }}
            >
              {card.label}
            </span>
          </div>
        )}
      </button>
    );
  };

  // Tier Distribution SVG metrics
  const maxDistCount = useMemo(
    () => Math.max(1, ...stats.distribution.map((entry) => entry.count)),
    [stats.distribution],
  );
  const svgWidth = 640;
  const svgRowH = 30;
  const svgTopPad = 12;
  const svgBottomPad = 12;
  const svgLabelW = 92;
  const svgValueW = 68;
  const svgBarAreaW = svgWidth - svgLabelW - svgValueW - 16;
  const svgHeight = svgTopPad + stats.distribution.length * svgRowH + svgBottomPad;

  const isRtl = dir === 'rtl';

  return (
    <div className="stack" dir={dir}>
      {/* Hidden file inputs */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        hidden
        onChange={handleUploadImages}
      />
      <input
        ref={jsonInputRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={handleLoadJson}
      />

      {/* Preset & primary action bar */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <span className="meta" style={{ alignSelf: 'center', fontWeight: 600 }}>
              {ui.presetsLabel}
            </span>
            {(
              [
                { id: 'web-dev-stack', label: ui.presetWebDev },
                { id: 'morning-drinks', label: ui.presetMorningDrinks },
                { id: 'blank-s-d', label: ui.presetBlank },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePreset === preset.id ? 'btn primary' : 'btn'}
                onClick={() => handleLoadPreset(preset.id)}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn primary"
              disabled={exporting}
              onClick={handleExportPng}
            >
              <IconDownload size={18} aria-hidden />
              {ui.exportPngButton}
            </button>
            <button type="button" className="btn" onClick={handleSaveJson}>
              <IconUpload size={18} aria-hidden />
              {ui.saveJsonButton}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => jsonInputRef.current?.click()}
            >
              <IconFileUpload size={18} aria-hidden />
              {ui.loadJsonButton}
            </button>
            <button
              type="button"
              className="btn"
              disabled={stats.rankedCards === 0}
              onClick={() => {
                setBoard((prev) => resetAllCardsToPool(prev));
                setNotice(null);
              }}
            >
              <IconRestore size={18} aria-hidden />
              {ui.resetToPoolButton}
            </button>
          </div>
        </div>

        <div className="pair">
          <label>
            {ui.boardTitleLabel}
            <input
              type="text"
              maxLength={MAX_TITLE_LENGTH}
              value={board.title}
              placeholder={ui.boardTitlePlaceholder}
              onChange={(e) => setBoard((prev) => ({ ...prev, title: e.target.value }))}
            />
          </label>
          <label>
            {ui.boardSubtitleLabel}
            <input
              type="text"
              maxLength={MAX_SUBTITLE_LENGTH}
              value={board.subtitle}
              placeholder={ui.boardSubtitlePlaceholder}
              onChange={(e) => setBoard((prev) => ({ ...prev, subtitle: e.target.value }))}
            />
          </label>
        </div>

        {notice && (
          <div
            role={notice.tone === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.6rem 0.85rem',
              borderRadius: '8px',
              border:
                notice.tone === 'error'
                  ? '1px solid #DC2626'
                  : notice.tone === 'success'
                    ? '1px solid #16A34A'
                    : '1px solid #0284C7',
              background:
                notice.tone === 'error'
                  ? 'rgba(220, 38, 38, 0.1)'
                  : notice.tone === 'success'
                    ? 'rgba(22, 163, 74, 0.1)'
                    : 'rgba(2, 132, 199, 0.1)',
              fontSize: '0.9rem',
            }}
          >
            {notice.tone === 'error' ? (
              <IconAlertTriangle size={18} aria-hidden />
            ) : notice.tone === 'success' ? (
              <IconCheck size={18} aria-hidden />
            ) : (
              <IconInfoCircle size={18} aria-hidden />
            )}
            <span style={{ flex: 1 }}>{notice.message}</span>
            <button
              type="button"
              className="btn"
              style={{ padding: '0.2rem 0.45rem', minHeight: 'auto' }}
              aria-label={ui.closeEditorButton}
              onClick={() => setNotice(null)}
            >
              <IconX size={14} aria-hidden />
            </button>
          </div>
        )}
      </section>

      {/* Interactive Tier Board Stage */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0 }}>{ui.tierRowsHeading}</h2>
            <p className="meta" style={{ margin: '0.2rem 0 0' }}>
              {ui.boardHint}
            </p>
          </div>
          <button
            type="button"
            className="btn"
            disabled={board.tiers.length >= MAX_TIERS}
            onClick={handleAddTier}
          >
            <IconPlus size={18} aria-hidden />
            {ui.addTierButton}
          </button>
        </div>

        {/* Rendered Tier Stage */}
        <div
          style={{
            background: palette.boardBg,
            border: `1px solid ${palette.rowBorder}`,
            borderRadius: '12px',
            padding: '0.85rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem',
            overflowX: 'hidden',
          }}
        >
          {(board.title.trim() || board.subtitle.trim()) && (
            <div style={{ padding: '0.15rem 0.2rem 0.45rem' }}>
              {board.title.trim() && (
                <div
                  style={{
                    color: palette.titleColor,
                    fontSize: 'clamp(1.1rem, 2.5vw, 1.5rem)',
                    fontWeight: 800,
                    lineHeight: 1.2,
                  }}
                >
                  {board.title}
                </div>
              )}
              {board.subtitle.trim() && (
                <div
                  style={{
                    color: palette.subtitleColor,
                    fontSize: '0.9rem',
                    marginTop: '0.15rem',
                  }}
                >
                  {board.subtitle}
                </div>
              )}
            </div>
          )}

          {board.tiers.map((tier, index) => {
            const tierCards = board.cards.filter((card) => card.tierId === tier.id);
            const zoneKey = `tier:${tier.id}`;
            const isZoneHighlighted = dropZoneKey === zoneKey;
            const fg = contrastTextColor(tier.color);

            return (
              <div
                key={tier.id}
                onDragOver={(e) => handleRowDragOver(e, zoneKey)}
                onDrop={(e) => handleDropOnZone(e, tier.id, null)}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'stretch',
                  background: palette.rowBg,
                  border: isZoneHighlighted
                    ? '2px dashed #38BDF8'
                    : `1px solid ${palette.rowBorder}`,
                  borderRadius: board.style.cardShape === 'rounded' ? '10px' : '0px',
                  overflow: 'hidden',
                  minHeight: `${Math.max(cardSizePx + 18, 86)}px`,
                }}
              >
                {/* Tier Label Handle */}
                <div
                  style={{
                    background: tier.color,
                    color: fg,
                    minWidth: '88px',
                    width: '108px',
                    flexShrink: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0.4rem',
                    gap: '0.25rem',
                    borderInlineEnd: `1px solid ${palette.rowBorder}`,
                  }}
                >
                  <input
                    type="text"
                    aria-label={ui.tierLabelAria}
                    maxLength={MAX_TIER_LABEL_LENGTH}
                    value={tier.label}
                    onChange={(e) =>
                      setBoard((prev) => renameTier(prev, tier.id, e.target.value))
                    }
                    style={{
                      width: '100%',
                      background: 'transparent',
                      border: '1px solid transparent',
                      borderRadius: '4px',
                      color: fg,
                      fontWeight: 800,
                      fontSize: tier.label.length <= 2 ? '1.35rem' : '0.95rem',
                      textAlign: 'center',
                      padding: '0.15rem 0.25rem',
                    }}
                  />
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      opacity: 0.85,
                    }}
                  >
                    <button
                      type="button"
                      aria-label={ui.editTierColorAria}
                      onClick={() => handleOpenTierEditor(tier.id)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '22px',
                        height: '22px',
                        borderRadius: '999px',
                        border: `1px solid ${fg}`,
                        background: 'rgba(255,255,255,0.2)',
                        color: fg,
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      <IconPalette size={12} aria-hidden />
                    </button>
                    <span>{tierCards.length}</span>
                  </div>
                </div>

                {/* Tier Drop Area */}
                <div
                  style={{
                    flex: '1 1 180px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    alignContent: 'center',
                    gap: '0.5rem',
                    padding: '0.55rem',
                    minWidth: 0,
                  }}
                >
                  {tierCards.length === 0 ? (
                    <span
                      style={{
                        color: palette.mutedText,
                        fontSize: '0.82rem',
                        fontStyle: 'italic',
                        padding: '0.25rem 0.4rem',
                      }}
                    >
                      {ui.emptyTierHint}
                    </span>
                  ) : (
                    tierCards.map((card) => renderCardTile(card, zoneKey, tier.id))
                  )}
                </div>

                {/* Row Actions */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.25rem',
                    padding: '0.35rem',
                    borderInlineStart: `1px solid ${palette.divider}`,
                    background:
                      board.style.theme === 'dark'
                        ? 'rgba(15, 23, 42, 0.35)'
                        : 'rgba(241, 245, 249, 0.7)',
                  }}
                >
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: '0.3rem', minHeight: 'auto' }}
                    aria-label={ui.moveTierUpAria}
                    disabled={index === 0}
                    onClick={() => setBoard((prev) => moveTier(prev, tier.id, 'up'))}
                  >
                    <IconArrowUp size={15} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: '0.3rem', minHeight: 'auto' }}
                    aria-label={ui.moveTierDownAria}
                    disabled={index === board.tiers.length - 1}
                    onClick={() => setBoard((prev) => moveTier(prev, tier.id, 'down'))}
                  >
                    <IconArrowDown size={15} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: '0.3rem', minHeight: 'auto' }}
                    aria-label={ui.clearTierAria}
                    disabled={tierCards.length === 0}
                    onClick={() => setBoard((prev) => clearTier(prev, tier.id))}
                  >
                    <IconEraser size={15} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: '0.3rem', minHeight: 'auto' }}
                    aria-label={ui.deleteTierAria}
                    disabled={board.tiers.length <= MIN_TIERS}
                    onClick={() => handleDeleteTier(tier.id)}
                  >
                    <IconTrash size={15} aria-hidden />
                  </button>
                </div>
              </div>
            );
          })}

          {/* Unranked Pool */}
          <div
            onDragOver={(e) => handleRowDragOver(e, 'pool')}
            onDrop={(e) => handleDropOnZone(e, null, null)}
            style={{
              marginTop: '0.45rem',
              background: palette.poolBg,
              border:
                dropZoneKey === 'pool'
                  ? '2px dashed #38BDF8'
                  : `1px dashed ${palette.rowBorder}`,
              borderRadius: board.style.cardShape === 'rounded' ? '10px' : '0px',
              padding: '0.65rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
              }}
            >
              <strong style={{ color: palette.titleColor, fontSize: '0.92rem' }}>
                {ui.unrankedPoolHeading}{' '}
                <span style={{ color: palette.mutedText, fontWeight: 500 }}>
                  ({formatCardCount(poolCards.length, ui)})
                </span>
              </strong>
              <button
                type="button"
                className="btn"
                style={{ padding: '0.3rem 0.65rem', minHeight: 'auto' }}
                onClick={() => imageInputRef.current?.click()}
              >
                <IconPhoto size={16} aria-hidden />
                {ui.uploadImagesButton}
              </button>
            </div>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.5rem',
                minHeight: `${Math.max(cardSizePx, 72)}px`,
                alignItems: 'center',
              }}
            >
              {poolCards.length === 0 ? (
                <span style={{ color: palette.mutedText, fontSize: '0.84rem' }}>
                  {ui.emptyPoolHint}
                </span>
              ) : (
                poolCards.map((card) => renderCardTile(card, 'pool', null))
              )}
            </div>
          </div>
        </div>

        {/* Inline Quick Card Inspector */}
        <div
          style={{
            borderTop: '1px solid var(--border, rgba(148,163,184,0.28))',
            paddingTop: '0.85rem',
          }}
        >
          <div className="row" style={{ alignItems: 'center', marginBottom: '0.5rem' }}>
            <h3 style={{ margin: 0 }}>{ui.inspectorHeading}</h3>
            {selectedCard && (
              <button
                type="button"
                className="btn"
                style={{ padding: '0.25rem 0.6rem', minHeight: 'auto' }}
                onClick={() => setSelectedCardId(null)}
              >
                {ui.deselectCardButton}
              </button>
            )}
          </div>

          {!selectedCard ? (
            <p className="meta" style={{ margin: 0 }}>
              {ui.noCardSelectedHint}
            </p>
          ) : (
            <div className="stack" style={{ gap: '0.65rem' }}>
              <div className="pair">
                <label>
                  {ui.cardLabelInput}
                  <input
                    type="text"
                    maxLength={MAX_CARD_LABEL_LENGTH}
                    value={selectedCard.label}
                    placeholder={ui.cardLabelPlaceholder}
                    onChange={(e) =>
                      setBoard((prev) =>
                        updateCard(prev, selectedCard.id, { label: e.target.value }),
                      )
                    }
                  />
                </label>
                <label>
                  {ui.cardMoveToLabel}
                  <select
                    value={selectedCard.tierId ?? POOL_TARGET_VALUE}
                    onChange={(e) =>
                      setBoard((prev) =>
                        moveCard(
                          prev,
                          selectedCard.id,
                          e.target.value === POOL_TARGET_VALUE ? null : e.target.value,
                        ),
                      )
                    }
                  >
                    {board.tiers.map((tier) => (
                      <option key={tier.id} value={tier.id}>
                        {tier.label || '-'}
                      </option>
                    ))}
                    <option value={POOL_TARGET_VALUE}>{ui.unrankedPoolHeading}</option>
                  </select>
                </label>
              </div>

              {!selectedCard.imageDataUrl && (
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem' }}>
                  <span className="meta" style={{ marginInlineEnd: '0.25rem' }}>
                    {ui.cardColorInput}:
                  </span>
                  {CARD_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={hex}
                      onClick={() =>
                        setBoard((prev) => updateCard(prev, selectedCard.id, { color: hex }))
                      }
                      style={{
                        width: '26px',
                        height: '26px',
                        borderRadius: '6px',
                        background: hex,
                        border:
                          selectedCard.color.toUpperCase() === hex.toUpperCase()
                            ? '2.5px solid #38BDF8'
                            : '1px solid rgba(15,23,42,0.35)',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    />
                  ))}
                </div>
              )}

              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                <button
                  type="button"
                  className="btn"
                  disabled={board.tiers[0]?.id === selectedCard.tierId}
                  onClick={() =>
                    setBoard((prev) => stepCardTier(prev, selectedCard.id, 'up'))
                  }
                >
                  <IconArrowUp size={16} aria-hidden />
                  {ui.cardMoveUpTier}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={selectedCard.tierId === null}
                  onClick={() =>
                    setBoard((prev) => stepCardTier(prev, selectedCard.id, 'down'))
                  }
                >
                  <IconArrowDown size={16} aria-hidden />
                  {ui.cardMoveDownTier}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    setBoard((prev) => stepCardOrder(prev, selectedCard.id, 'prev'))
                  }
                >
                  <IconArrowLeft size={16} aria-hidden />
                  {ui.cardMovePrev}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    setBoard((prev) => stepCardOrder(prev, selectedCard.id, 'next'))
                  }
                >
                  <IconArrowRight size={16} aria-hidden />
                  {ui.cardMoveNext}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={selectedCard.tierId === null}
                  onClick={() =>
                    setBoard((prev) => moveCard(prev, selectedCard.id, null))
                  }
                >
                  {ui.cardSendToPool}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setBoard((prev) => deleteCard(prev, selectedCard.id));
                    setSelectedCardId(null);
                  }}
                >
                  <IconTrash size={16} aria-hidden />
                  {ui.cardDeleteButton}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Controls Split */}
      <div className="split">
        {/* Left: Add cards & Tier color editor */}
        <section className="panel stack">
          <h2 style={{ margin: 0 }}>{ui.addCardsHeading}</h2>
          <label>
            {ui.targetTierLabel}
            <select
              value={batchTargetTierId}
              onChange={(e) => setBatchTargetTierId(e.target.value)}
            >
              <option value={POOL_TARGET_VALUE}>{ui.unrankedPoolHeading}</option>
              {board.tiers.map((tier) => (
                <option key={tier.id} value={tier.id}>
                  {tier.label || '-'}
                </option>
              ))}
            </select>
          </label>
          <label>
            {ui.batchTextLabel}
            <textarea
              rows={4}
              value={batchText}
              placeholder={ui.batchTextPlaceholder}
              onChange={(e) => setBatchText(e.target.value)}
            />
          </label>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button type="button" className="btn primary" onClick={handleAddBatch}>
              <IconPlus size={18} aria-hidden />
              {ui.addBatchButton}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => imageInputRef.current?.click()}
            >
              <IconPhoto size={18} aria-hidden />
              {ui.uploadImagesButton}
            </button>
          </div>
          <p className="meta" style={{ margin: 0 }}>
            {ui.uploadImagesHint}
          </p>

          <hr style={{ border: 0, borderTop: '1px solid var(--border, rgba(148,163,184,0.28))', width: '100%' }} />

          <h3 style={{ margin: 0 }}>{ui.tierPaletteHeading}</h3>
          {!editingTier ? (
            <p className="meta" style={{ margin: 0 }}>
              {ui.selectTierPrompt}
            </p>
          ) : (
            <div className="stack" style={{ gap: '0.6rem' }}>
              <div className="row" style={{ alignItems: 'center' }}>
                <span style={{ fontWeight: 600 }}>
                  {ui.editingTierLabel}: {editingTier.label || '-'}
                </span>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '0.2rem 0.55rem', minHeight: 'auto' }}
                  onClick={() => setEditingTierId(null)}
                >
                  {ui.closeEditorButton}
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                {CLASSIC_TIER_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={hex}
                    onClick={() => {
                      setBoard((prev) => recolorTier(prev, editingTier.id, hex));
                      setHexDraft(hex);
                    }}
                    style={{
                      width: '30px',
                      height: '30px',
                      borderRadius: '6px',
                      background: hex,
                      border:
                        editingTier.color.toUpperCase() === hex.toUpperCase()
                          ? '2.5px solid #38BDF8'
                          : '1px solid rgba(15,23,42,0.3)',
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  />
                ))}
              </div>
              <div className="row" style={{ gap: '0.5rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <label style={{ flex: 1, minWidth: '140px' }}>
                  {ui.customHexLabel}
                  <input
                    type="text"
                    value={hexDraft}
                    placeholder="#FF7F7F"
                    dir="ltr"
                    onChange={(e) => setHexDraft(e.target.value)}
                  />
                </label>
                <button type="button" className="btn" onClick={handleApplyTierHex}>
                  {ui.applyHexButton}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Right: Board styling & export */}
        <section className="panel stack">
          <h2 style={{ margin: 0 }}>{ui.stylingHeading}</h2>

          <div className="pair">
            <label>
              {ui.themeLabel}
              <select
                value={board.style.theme}
                onChange={(e) =>
                  setBoard((prev) => ({
                    ...prev,
                    style: { ...prev.style, theme: e.target.value as BoardTheme },
                  }))
                }
              >
                {BOARD_THEMES.map((theme) => (
                  <option key={theme} value={theme}>
                    {theme === 'dark' ? ui.themeDark : ui.themeLight}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.cardSizeLabel}
              <select
                value={board.style.cardSize}
                onChange={(e) =>
                  setBoard((prev) => ({
                    ...prev,
                    style: { ...prev.style, cardSize: e.target.value as CardSize },
                  }))
                }
              >
                {CARD_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size === 'compact'
                      ? ui.sizeCompact
                      : size === 'standard'
                        ? ui.sizeStandard
                        : ui.sizeLarge}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.cardShapeLabel}
              <select
                value={board.style.cardShape}
                onChange={(e) =>
                  setBoard((prev) => ({
                    ...prev,
                    style: { ...prev.style, cardShape: e.target.value as CardShape },
                  }))
                }
              >
                {CARD_SHAPES.map((shape) => (
                  <option key={shape} value={shape}>
                    {shape === 'rounded' ? ui.shapeRounded : ui.shapeSquare}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.exportWidthLabel}
              <select
                value={board.style.exportWidth}
                onChange={(e) =>
                  setBoard((prev) => ({
                    ...prev,
                    style: {
                      ...prev.style,
                      exportWidth: Number(e.target.value) as ExportWidth,
                    },
                  }))
                }
              >
                {EXPORT_WIDTH_OPTIONS.map((w) => (
                  <option key={w} value={w}>
                    {w} px
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.exportScaleLabel}
              <select
                value={board.style.exportScale}
                onChange={(e) =>
                  setBoard((prev) => ({
                    ...prev,
                    style: {
                      ...prev.style,
                      exportScale: Number(e.target.value) as ExportScale,
                    },
                  }))
                }
              >
                {EXPORT_SCALE_OPTIONS.map((scale) => (
                  <option key={scale} value={scale}>
                    {scale === 1 ? ui.scale1x : ui.scale2x}
                  </option>
                ))}
              </select>
            </label>
            <div className="stat" style={{ alignSelf: 'stretch', justifyContent: 'center' }}>
              <span>{ui.outputSizeLabel}</span>
              <strong dir="ltr">
                {canvasLayout.pixelWidth} × {canvasLayout.pixelHeight} px
              </strong>
            </div>
          </div>

          <label
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              gap: '0.55rem',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={board.style.includePoolInExport}
              onChange={(e) =>
                setBoard((prev) => ({
                  ...prev,
                  style: { ...prev.style, includePoolInExport: e.target.checked },
                }))
              }
            />
            <span>{ui.includePoolLabel}</span>
          </label>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn primary"
              disabled={exporting}
              onClick={handleExportPng}
            >
              <IconDownload size={18} aria-hidden />
              {ui.exportPngButton}
            </button>
            <button type="button" className="btn" onClick={handleSaveJson}>
              <IconUpload size={18} aria-hidden />
              {ui.saveJsonButton}
            </button>
            <Copy text={summaryText} common={common}>
              {ui.copySummaryButton}
            </Copy>
          </div>

          <label>
            {ui.summaryHeading}
            <pre
              className="output"
              dir="ltr"
              style={{
                margin: 0,
                maxHeight: '150px',
                overflow: 'auto',
                whiteSpace: 'pre-wrap',
                fontSize: '0.82rem',
              }}
            >
              {summaryText}
            </pre>
          </label>
        </section>
      </div>

      {/* Distribution Stats & SVG Chart */}
      <section className="panel stack">
        <h2 style={{ margin: 0 }}>{ui.statsHeading}</h2>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
            gap: '0.65rem',
          }}
        >
          <div className="stat">
            <span>{ui.statTotalCards}</span>
            <strong>{stats.totalCards}</strong>
          </div>
          <div className="stat">
            <span>{ui.statRankedCards}</span>
            <strong>{stats.rankedCards}</strong>
          </div>
          <div className="stat">
            <span>{ui.statPoolCards}</span>
            <strong>{stats.poolCards}</strong>
          </div>
          <div className="stat">
            <span>{ui.statRankedPct}</span>
            <strong>{formatPercent(lang, stats.rankedShare)}</strong>
          </div>
          <div className="stat">
            <span>{ui.statTierCount}</span>
            <strong>{stats.tierCount}</strong>
          </div>
        </div>

        <div style={{ width: '100%', overflowX: 'auto' }}>
          <svg
            role="img"
            aria-label={ui.chartAriaLabel}
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            style={{ width: '100%', maxWidth: `${svgWidth}px`, height: 'auto', display: 'block' }}
          >
            {stats.distribution.map((entry, idx) => {
              const rowY = svgTopPad + idx * svgRowH;
              const barW =
                entry.count > 0 ? Math.max(6, (entry.count / maxDistCount) * svgBarAreaW) : 0;
              const barX = isRtl ? svgWidth - svgLabelW - barW : svgLabelW;
              const labelX = isRtl ? svgWidth - 8 : 8;
              const valueX = isRtl ? 8 : svgWidth - 8;
              const pctText = formatPercent(lang, entry.share);

              return (
                <g key={entry.id}>
                  <text
                    x={labelX}
                    y={rowY + 18}
                    fill="currentColor"
                    fontSize={12}
                    fontWeight={700}
                    textAnchor={isRtl ? 'end' : 'start'}
                  >
                    {entry.label.length > 12 ? `${entry.label.slice(0, 11)}…` : entry.label}
                  </text>
                  <rect
                    x={isRtl ? svgValueW + 8 : svgLabelW}
                    y={rowY + 6}
                    width={svgBarAreaW}
                    height={16}
                    rx={5}
                    fill="currentColor"
                    fillOpacity={0.09}
                  />
                  {barW > 0 && (
                    <rect
                      x={barX}
                      y={rowY + 6}
                      width={barW}
                      height={16}
                      rx={5}
                      fill={entry.color}
                    />
                  )}
                  <text
                    x={valueX}
                    y={rowY + 18}
                    fill="currentColor"
                    fontSize={12}
                    fontWeight={600}
                    textAnchor={isRtl ? 'start' : 'end'}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {entry.count} ({pctText})
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.tableTierCol}</th>
                <th>{ui.tableCountCol}</th>
                <th>{ui.tableShareCol}</th>
                <th>{ui.tableItemsCol}</th>
              </tr>
            </thead>
            <tbody>
              {stats.distribution.map((entry) => {
                const items = entry.isPool
                  ? poolCards
                  : board.cards.filter((card) => card.tierId === entry.id);
                return (
                  <tr key={entry.id}>
                    <td>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          fontWeight: 700,
                        }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: '12px',
                            height: '12px',
                            borderRadius: '3px',
                            background: entry.color,
                            display: 'inline-block',
                          }}
                        />
                        {entry.label || ui.emptyCellDash}
                      </span>
                    </td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>{entry.count}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatPercent(lang, entry.share)}
                    </td>
                    <td>
                      {items.length > 0
                        ? items.map((card) => card.label).join(', ')
                        : ui.emptyCellDash}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <p className="meta" style={{ margin: 0 }}>
        {ui.localPrivacyNote}
      </p>
    </div>
  );
}
