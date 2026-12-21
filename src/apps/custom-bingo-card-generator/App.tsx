import { useEffect, useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconArrowsShuffle,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconDice5,
  IconFileTypePdf,
  IconListDetails,
  IconPalette,
  IconPhoto,
  IconPlayerPlay,
  IconRefresh,
  IconRestore,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BINGO_THEMES,
  DEFAULT_FREE_LABEL,
  MAX_CARDS,
  MIN_CARDS,
  PRESET_ORDER,
  PRESET_TEMPLATES,
  THEME_ORDER,
  canHaveFreeCenter,
  centerCellIndex,
  detectWinningLines,
  drawNextCallerItem,
  formatCardAsText,
  generateBingoDeck,
  getWinningCellSet,
  isBlackout,
  parseCustomItems,
  requiredSquareCount,
  type BingoCard,
  type BingoConfig,
  type BingoMode,
  type BingoValidationError,
  type CardsPerPage,
  type GridSize,
  type PaperSize,
  type PresetId,
  type ThemeId,
} from './bingo';
import { generateBingoPdf } from './pdf';

function interpolate(template: string, values: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(values)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

function makeSeedToken(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let token = '';
  for (let i = 0; i < 6; i += 1) {
    token += chars[Math.floor(Math.random() * chars.length)];
  }
  return `bingo-${token}`;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    if (ctx.measureText(word).width <= maxWidth) {
      current = word;
    } else {
      let chunk = '';
      for (const ch of word) {
        if (ctx.measureText(chunk + ch).width <= maxWidth) {
          chunk += ch;
        } else {
          if (chunk) lines.push(chunk);
          chunk = ch;
        }
      }
      current = chunk;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function renderCardToPngBlob(
  card: BingoCard,
  config: BingoConfig,
  deckTotal: number,
  seedNormalized: string,
  labels: { cardLabel: string; ofLabel: string; seedLabel: string },
): Promise<Blob | null> {
  const width = 1200;
  const height = 1380;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(null);

  const theme = BINGO_THEMES[config.theme];
  const pad = 48;
  const cardW = width - pad * 2;
  const titleH = 122;
  const colHeaderH = 88;
  const footerH = config.showCardNumber || config.showSeedFooter ? 52 : 16;
  const gridSide = Math.min(cardW, height - pad * 2 - titleH - colHeaderH - footerH);
  const gridX = (width - gridSide) / 2;
  const cardX = gridX;
  const actualW = gridSide;
  const cardY = (height - (titleH + colHeaderH + gridSide + footerH)) / 2;

  ctx.fillStyle = theme.isTonerSaver ? '#ffffff' : theme.tintHex;
  ctx.fillRect(0, 0, width, height);

  // Outer card background
  ctx.fillStyle = theme.bgHex;
  ctx.fillRect(cardX, cardY, actualW, titleH + colHeaderH + gridSide);

  // Title band
  ctx.fillStyle = theme.isTonerSaver ? '#ffffff' : theme.headerBgHex;
  ctx.fillRect(cardX, cardY, actualW, titleH);
  ctx.strokeStyle = theme.borderHex;
  ctx.lineWidth = theme.isTonerSaver ? 5 : 3;
  ctx.strokeRect(cardX, cardY, actualW, titleH);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.isTonerSaver ? theme.textHex : theme.headerTextHex;
  let titleSize = 54;
  while (titleSize > 24) {
    ctx.font = `700 ${titleSize}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    if (ctx.measureText(card.title).width <= actualW - 64) break;
    titleSize -= 2;
  }
  ctx.fillText(card.title, cardX + actualW / 2, cardY + titleH / 2 + 2);

  // Column headers
  const cellW = gridSide / card.size;
  const cellH = gridSide / card.size;
  const colY = cardY + titleH;
  for (let c = 0; c < card.size; c += 1) {
    const cx = gridX + c * cellW;
    ctx.fillStyle = theme.isTonerSaver ? '#ffffff' : theme.tintHex;
    ctx.fillRect(cx, colY, cellW, colHeaderH);
    ctx.strokeStyle = theme.gridHex;
    ctx.lineWidth = 2;
    ctx.strokeRect(cx, colY, cellW, colHeaderH);

    const text = (card.columns[c] ?? '').toUpperCase();
    let cSize = 44;
    while (cSize > 20) {
      ctx.font = `800 ${cSize}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
      if (ctx.measureText(text).width <= cellW - 24) break;
      cSize -= 2;
    }
    ctx.fillStyle = theme.isTonerSaver ? theme.textHex : theme.accentHex;
    ctx.fillText(text, cx + cellW / 2, colY + colHeaderH / 2 + 2);
  }

  // Cells
  const gridY = colY + colHeaderH;
  for (const cell of card.cells) {
    const cx = gridX + cell.col * cellW;
    const cy = gridY + cell.row * cellH;
    const isNumeric = typeof cell.numericValue === 'number';

    ctx.fillStyle = cell.isFree ? theme.freeBgHex : theme.bgHex;
    ctx.fillRect(cx, cy, cellW, cellH);
    ctx.strokeStyle = theme.gridHex;
    ctx.lineWidth = theme.isTonerSaver ? 2.5 : 2;
    ctx.strokeRect(cx, cy, cellW, cellH);

    const maxTextW = cellW - 26;
    const maxTextH = cellH - 24;
    const startSize = isNumeric
      ? Math.min(cellH * 0.44, 88)
      : cell.isFree
        ? Math.min(cellH * 0.24, 48)
        : Math.min(cellH * 0.17, 32);

    let chosenSize = startSize;
    let lines: string[] = [cell.text];
    const weight = isNumeric || cell.isFree ? 700 : 600;

    while (chosenSize >= 14) {
      ctx.font = `${weight} ${chosenSize}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
      lines = isNumeric ? [cell.text] : wrapCanvasText(ctx, cell.text, maxTextW);
      const lh = chosenSize * 1.2;
      if (lines.length * lh <= maxTextH) break;
      chosenSize -= 1.5;
    }

    const lineHeight = chosenSize * 1.2;
    const totalH = lines.length * lineHeight;
    let y = cy + (cellH - totalH) / 2 + lineHeight / 2;
    ctx.fillStyle = cell.isFree ? theme.freeTextHex : theme.textHex;
    for (const line of lines) {
      ctx.fillText(line, cx + cellW / 2, y);
      y += lineHeight;
    }
  }

  // Outer grid border
  ctx.strokeStyle = theme.borderHex;
  ctx.lineWidth = theme.isTonerSaver ? 5 : 4;
  ctx.strokeRect(gridX, gridY, gridSide, gridSide);

  // Optional footer
  const fy = gridY + gridSide + 28;
  ctx.font = '600 22px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = theme.mutedHex;
  if (config.showCardNumber) {
    ctx.textAlign = 'left';
    ctx.fillText(
      `${labels.cardLabel} #${card.cardNumber} ${labels.ofLabel} ${deckTotal}`,
      gridX,
      fy,
    );
  }
  if (config.showSeedFooter) {
    ctx.textAlign = 'right';
    ctx.fillText(`${labels.seedLabel}: ${seedNormalized}`, gridX + gridSide, fy);
  }

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

function getPresetStrings(presetId: PresetId, ui: Record<string, string>) {
  switch (presetId) {
    case 'remote-work':
      return {
        label: ui.presetRemote,
        title: ui.presetRemoteTitle,
        cols: ui.presetRemoteCols,
        items: ui.presetRemoteItems,
      };
    case 'road-trip':
      return {
        label: ui.presetRoadTrip,
        title: ui.presetRoadTripTitle,
        cols: ui.presetRoadTripCols,
        items: ui.presetRoadTripItems,
      };
    case 'classic-75':
      return {
        label: ui.presetClassic75,
        title: ui.presetClassic75Title,
        cols: ui.presetClassic75Cols,
        items: '',
      };
    case 'kids-nature':
      return {
        label: ui.presetKidsNature,
        title: ui.presetKidsNatureTitle,
        cols: ui.presetKidsNatureCols,
        items: ui.presetNatureItems,
      };
    case 'blank':
      return {
        label: ui.presetBlank,
        title: ui.presetBlankTitle,
        cols: ui.presetBlankCols,
        items: '',
      };
  }
}

function getThemeLabel(themeId: ThemeId, ui: Record<string, string>): string {
  switch (themeId) {
    case 'classic-ink':
      return ui.themeClassicInk;
    case 'sage-botanical':
      return ui.themeSage;
    case 'ocean-blue':
      return ui.themeOcean;
    case 'terracotta':
      return ui.themeTerracotta;
    case 'playful-pastel':
      return ui.themePastel;
    case 'high-contrast-bw':
      return ui.themeBw;
  }
}

function formatError(err: BingoValidationError, ui: Record<string, string>): string {
  switch (err.code) {
    case 'invalid-card-count':
      return ui.errInvalidCount;
    case 'too-few-items':
      return interpolate(ui.errTooFewItems, {
        needed: err.needed ?? 0,
        have: err.have ?? 0,
      });
    case 'too-many-items':
      return interpolate(ui.errTooManyItems, {
        max: err.max ?? 200,
        have: err.have ?? 0,
      });
    case 'cannot-generate-unique':
      return interpolate(ui.errUniqueLimit, {
        needed: err.needed ?? 0,
      });
  }
}

function makeInitialMarks(card: BingoCard | undefined): Set<number> {
  const next = new Set<number>();
  if (!card) return next;
  const centerIdx = centerCellIndex(card.size);
  if (card.cells[centerIdx]?.isFree) {
    next.add(centerIdx);
  }
  return next;
}

function sanitizeFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  return slug || 'bingo-cards';
}

export default function App({ lang, ui, common }: AppProps) {
  const isRtl = getLocale(lang).dir === 'rtl';

  const initialPreset = PRESET_TEMPLATES['remote-work'];
  const initialStrings = getPresetStrings('remote-work', ui);

  const [activePreset, setActivePreset] = useState<PresetId | null>('remote-work');
  const [config, setConfig] = useState<BingoConfig>({
    mode: initialPreset.mode,
    title: initialStrings.title,
    columnLetters: initialStrings.cols,
    gridSize: initialPreset.gridSize,
    cardCount: 12,
    useFreeCenter: initialPreset.useFreeCenter,
    freeLabel: DEFAULT_FREE_LABEL,
    seed: initialPreset.seed,
    itemsText: initialStrings.items,
    theme: initialPreset.theme,
    paperSize: 'letter',
    cardsPerPage: 4,
    includeCallerSheet: true,
    showCardNumber: true,
    showSeedFooter: true,
  });

  const [cardIndex, setCardIndex] = useState(0);
  const [markedIndices, setMarkedIndices] = useState<Set<number>>(() => new Set([12]));
  const [drawnItems, setDrawnItems] = useState<string[]>([]);
  const [remainingPool, setRemainingPool] = useState<string[]>([]);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const parsedCustomItems = useMemo(
    () => (config.mode === 'custom' ? parseCustomItems(config.itemsText) : []),
    [config.mode, config.itemsText],
  );

  const requiredCount = useMemo(
    () => requiredSquareCount(config.gridSize, config.useFreeCenter),
    [config.gridSize, config.useFreeCenter],
  );

  const deck = useMemo(() => generateBingoDeck(config), [config]);

  const activeTheme = BINGO_THEMES[config.theme];

  // Clamp active card index when cardCount changes
  useEffect(() => {
    if (!deck.ok) return;
    if (cardIndex >= deck.cards.length) {
      setCardIndex(0);
    }
  }, [deck, cardIndex]);

  const currentCard = deck.ok ? deck.cards[Math.min(cardIndex, deck.cards.length - 1)] : undefined;

  // Reset marks to FREE square whenever the displayed card changes
  useEffect(() => {
    setMarkedIndices(makeInitialMarks(currentCard));
  }, [currentCard?.signature, currentCard?.cardNumber]);

  // Reset live caller drawer whenever the pool signature changes
  const poolKey = deck.ok ? deck.callerPool.join('\u0001') : '';
  useEffect(() => {
    setDrawnItems([]);
    setRemainingPool(deck.ok ? deck.callerPool.slice() : []);
  }, [poolKey, deck.ok]);

  const winningLines = useMemo(
    () => (currentCard ? detectWinningLines(currentCard.size, markedIndices) : []),
    [currentCard, markedIndices],
  );
  const winningCellSet = useMemo(() => getWinningCellSet(winningLines), [winningLines]);
  const blackout = useMemo(
    () => (currentCard ? isBlackout(currentCard.size, markedIndices) : false),
    [currentCard, markedIndices],
  );

  const updateConfig = <K extends keyof BingoConfig>(key: K, value: BingoConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setExportError(null);
  };

  const applyPreset = (presetId: PresetId) => {
    const preset = PRESET_TEMPLATES[presetId];
    const strings = getPresetStrings(presetId, ui);
    setActivePreset(presetId);
    setCardIndex(0);
    setExportError(null);
    setConfig((prev) => ({
      ...prev,
      mode: preset.mode,
      gridSize: preset.gridSize,
      useFreeCenter: preset.useFreeCenter,
      seed: preset.seed,
      theme: preset.theme,
      title: strings.title,
      columnLetters: strings.cols,
      itemsText: strings.items,
    }));
  };

  const handleModeChange = (nextMode: BingoMode) => {
    setActivePreset(null);
    setExportError(null);
    setConfig((prev) => ({
      ...prev,
      mode: nextMode,
      columnLetters:
        nextMode === 'numbers75' && prev.gridSize === 5 ? 'BINGO' : prev.columnLetters,
    }));
  };

  const handleGridSizeChange = (size: GridSize) => {
    setActivePreset(null);
    setExportError(null);
    setConfig((prev) => ({
      ...prev,
      gridSize: size,
      useFreeCenter: canHaveFreeCenter(size) ? prev.useFreeCenter : false,
      columnLetters:
        prev.mode === 'numbers75' && size === 5
          ? 'BINGO'
          : size === 3 && prev.columnLetters.length > 3 && !/[\s,|/-]/.test(prev.columnLetters)
            ? ui.presetKidsNatureCols
            : prev.columnLetters,
    }));
  };

  const toggleSquareMark = (idx: number) => {
    setMarkedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  };

  const handleDrawNext = () => {
    const res = drawNextCallerItem(remainingPool);
    if (!res.item) return;
    setDrawnItems((prev) => [res.item!, ...prev]);
    setRemainingPool(res.remaining);
  };

  const handleResetCaller = () => {
    setDrawnItems([]);
    setRemainingPool(deck.ok ? deck.callerPool.slice() : []);
  };

  const handleDownloadPdf = async () => {
    if (!deck.ok || isExportingPdf) return;
    setIsExportingPdf(true);
    setExportError(null);
    try {
      const result = await generateBingoPdf(config, deck, {
        cardPrefix: ui.cardLabel,
        ofLabel: ui.ofLabel,
        seedLabel: ui.seedLabel,
        callerSheetTitle: ui.pdfCallerTitle,
        callerSheetSubtitle: ui.pdfCallerSubtitle,
        freeTag: config.freeLabel || DEFAULT_FREE_LABEL,
        pageLabel: ui.pdfPageLabel,
      });
      const blob = new Blob([result.bytes.slice().buffer], { type: 'application/pdf' });
      const href = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = href;
      a.download = `${sanitizeFilename(config.title)}-${deck.stats.cardCount}cards-${config.paperSize}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(href), 30000);
    } catch {
      setExportError(ui.errExportFailed);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadPng = async () => {
    if (!deck.ok || !currentCard || isExportingPng) return;
    setIsExportingPng(true);
    setExportError(null);
    try {
      const blob = await renderCardToPngBlob(
        currentCard,
        config,
        deck.stats.cardCount,
        deck.seedNormalized,
        {
          cardLabel: ui.cardLabel,
          ofLabel: ui.ofLabel,
          seedLabel: ui.seedLabel,
        },
      );
      if (!blob) throw new Error('PNG render failed');
      const href = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = href;
      a.download = `${sanitizeFilename(config.title)}-card-${currentCard.cardNumber}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(href), 30000);
    } catch {
      setExportError(ui.errExportFailed);
    } finally {
      setIsExportingPng(false);
    }
  };

  const cardCopyText = currentCard ? formatCardAsText(currentCard, ui.cardLabel) : '';
  const callerCopyText = deck.ok ? deck.callerPool.join('\n') : '';
  const PrevIcon = isRtl ? IconChevronRight : IconChevronLeft;
  const NextIcon = isRtl ? IconChevronLeft : IconChevronRight;

  return (
    <div className="stack">
      {/* Preset quick-start bar */}
      <section className="panel stack" aria-label={ui.presetsLabel}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconSparkles size={18} aria-hidden />
            {ui.presetsLabel}
          </strong>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            {PRESET_ORDER.map((presetId) => {
              const label = getPresetStrings(presetId, ui).label;
              const isActive = activePreset === presetId;
              return (
                <button
                  key={presetId}
                  type="button"
                  className={isActive ? 'btn primary' : 'btn'}
                  aria-pressed={isActive}
                  onClick={() => applyPreset(presetId)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="split" style={{ alignItems: 'start' }}>
        {/* Left column: Setup & configuration */}
        <div className="stack">
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconDice5 size={20} aria-hidden />
              {ui.sectionSetup}
            </h2>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <label>{ui.modeLabel}</label>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                {(
                  [
                    { id: 'custom', label: ui.modeCustom },
                    { id: 'numbers75', label: ui.modeNumbers75 },
                    { id: 'numbers90', label: ui.modeNumbers90 },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={config.mode === opt.id ? 'btn primary' : 'btn'}
                    aria-pressed={config.mode === opt.id}
                    onClick={() => handleModeChange(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pair">
              <label className="stack" style={{ gap: '0.3rem' }}>
                <span>{ui.titleLabel}</span>
                <input
                  type="text"
                  maxLength={48}
                  value={config.title}
                  placeholder={ui.titlePlaceholder}
                  onChange={(e) => {
                    setActivePreset(null);
                    updateConfig('title', e.target.value);
                  }}
                />
              </label>

              <label className="stack" style={{ gap: '0.3rem' }}>
                <span>{ui.columnsLabel}</span>
                <input
                  type="text"
                  maxLength={32}
                  value={config.columnLetters}
                  placeholder={ui.columnsPlaceholder}
                  onChange={(e) => {
                    setActivePreset(null);
                    updateConfig('columnLetters', e.target.value);
                  }}
                />
                <span className="meta">{ui.columnsHelp}</span>
              </label>
            </div>

            {config.mode === 'custom' ? (
              <label className="stack" style={{ gap: '0.35rem' }}>
                <span className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <span>{ui.itemsLabel}</span>
                  <span className="meta">
                    {ui.itemsMeta}:{' '}
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, parsedCustomItems.length)}
                    </strong>{' '}
                    · {ui.itemsNeededLabel}:{' '}
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, requiredCount)}
                    </strong>
                  </span>
                </span>
                <textarea
                  rows={8}
                  value={config.itemsText}
                  placeholder={ui.itemsPlaceholder}
                  onChange={(e) => {
                    setActivePreset(null);
                    updateConfig('itemsText', e.target.value);
                  }}
                  style={{ resize: 'vertical' }}
                />
              </label>
            ) : (
              <div
                className="meta"
                style={{
                  padding: '0.75rem 0.9rem',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border, #d4d4d8)',
                  background: 'var(--surface-2, rgba(127,127,127,0.06))',
                }}
              >
                {config.mode === 'numbers75' ? ui.numbersInfo75 : ui.numbersInfo90}
              </div>
            )}
          </section>

          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconListDetails size={20} aria-hidden />
              {ui.sectionGrid}
            </h2>

            <div className="pair">
              <div className="stack" style={{ gap: '0.35rem' }}>
                <label>{ui.gridSizeLabel}</label>
                <div className="actions" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
                  {([3, 4, 5] as GridSize[]).map((size) => (
                    <button
                      key={size}
                      type="button"
                      className={config.gridSize === size ? 'btn primary' : 'btn'}
                      aria-pressed={config.gridSize === size}
                      onClick={() => handleGridSizeChange(size)}
                    >
                      {size === 3 ? ui.grid3 : size === 4 ? ui.grid4 : ui.grid5}
                    </button>
                  ))}
                </div>
              </div>

              <label className="stack" style={{ gap: '0.3rem' }}>
                <span>{ui.cardCountLabel}</span>
                <input
                  type="number"
                  min={MIN_CARDS}
                  max={MAX_CARDS}
                  step={1}
                  value={config.cardCount}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    updateConfig('cardCount', Number.isNaN(parsed) ? 0 : parsed);
                  }}
                />
              </label>
            </div>

            <div className="pair">
              <div className="stack" style={{ gap: '0.35rem' }}>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    cursor: canHaveFreeCenter(config.gridSize) ? 'pointer' : 'not-allowed',
                    opacity: canHaveFreeCenter(config.gridSize) ? 1 : 0.6,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={canHaveFreeCenter(config.gridSize) && config.useFreeCenter}
                    disabled={!canHaveFreeCenter(config.gridSize)}
                    onChange={(e) => updateConfig('useFreeCenter', e.target.checked)}
                  />
                  <span>{ui.freeCenterLabel}</span>
                </label>
                {!canHaveFreeCenter(config.gridSize) && (
                  <span className="meta">{ui.freeCenterEvenNote}</span>
                )}
              </div>

              {canHaveFreeCenter(config.gridSize) && config.useFreeCenter && (
                <label className="stack" style={{ gap: '0.3rem' }}>
                  <span>{ui.freeTextLabel}</span>
                  <input
                    type="text"
                    maxLength={14}
                    value={config.freeLabel}
                    placeholder={ui.freeTextPlaceholder}
                    onChange={(e) => updateConfig('freeLabel', e.target.value)}
                  />
                </label>
              )}
            </div>

            <div className="stack" style={{ gap: '0.3rem' }}>
              <label htmlFor="bingo-seed-input">{ui.seedLabel}</label>
              <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                <input
                  id="bingo-seed-input"
                  type="text"
                  maxLength={32}
                  value={config.seed}
                  placeholder={ui.seedPlaceholder}
                  style={{ flex: '1 1 160px', minWidth: 0 }}
                  onChange={(e) => updateConfig('seed', e.target.value)}
                />
                <button
                  type="button"
                  className="btn"
                  onClick={() => updateConfig('seed', makeSeedToken())}
                >
                  <IconArrowsShuffle size={18} aria-hidden />
                  {ui.randomizeSeed}
                </button>
              </div>
            </div>
          </section>

          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconPalette size={20} aria-hidden />
              {ui.sectionStyle}
            </h2>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <label>{ui.themeLabel}</label>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                  gap: '0.5rem',
                }}
              >
                {THEME_ORDER.map((themeId) => {
                  const t = BINGO_THEMES[themeId];
                  const selected = config.theme === themeId;
                  return (
                    <button
                      key={themeId}
                      type="button"
                      className="btn"
                      aria-pressed={selected}
                      onClick={() => updateConfig('theme', themeId)}
                      style={{
                        justifyContent: 'flex-start',
                        gap: '0.5rem',
                        borderColor: selected ? t.headerBgHex : undefined,
                        boxShadow: selected ? `0 0 0 2px ${t.accentHex}` : undefined,
                        fontWeight: selected ? 700 : 500,
                      }}
                    >
                      <span
                        aria-hidden
                        style={{
                          width: '16px',
                          height: '16px',
                          borderRadius: '4px',
                          flexShrink: 0,
                          background: t.isTonerSaver ? '#ffffff' : t.headerBgHex,
                          border: `2px solid ${t.borderHex}`,
                        }}
                      />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {getThemeLabel(themeId, ui)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pair">
              <label className="stack" style={{ gap: '0.3rem' }}>
                <span>{ui.paperLabel}</span>
                <select
                  value={config.paperSize}
                  onChange={(e) => updateConfig('paperSize', e.target.value as PaperSize)}
                >
                  <option value="letter">{ui.paperLetter}</option>
                  <option value="a4">{ui.paperA4}</option>
                </select>
              </label>

              <label className="stack" style={{ gap: '0.3rem' }}>
                <span>{ui.cardsPerPageLabel}</span>
                <select
                  value={config.cardsPerPage}
                  onChange={(e) =>
                    updateConfig('cardsPerPage', Number(e.target.value) as CardsPerPage)
                  }
                >
                  <option value={1}>{ui.perPage1}</option>
                  <option value={2}>{ui.perPage2}</option>
                  <option value={4}>{ui.perPage4}</option>
                </select>
              </label>
            </div>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={config.includeCallerSheet}
                  onChange={(e) => updateConfig('includeCallerSheet', e.target.checked)}
                />
                <span>{ui.includeCallerLabel}</span>
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={config.showCardNumber}
                  onChange={(e) => updateConfig('showCardNumber', e.target.checked)}
                />
                <span>{ui.showCardNumberLabel}</span>
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={config.showSeedFooter}
                  onChange={(e) => updateConfig('showSeedFooter', e.target.checked)}
                />
                <span>{ui.showSeedFooterLabel}</span>
              </label>
            </div>
          </section>
        </div>

        {/* Right column: Interactive card preview, stats, exports, live caller */}
        <div className="stack">
          {!deck.ok && (
            <div
              role="alert"
              className="panel row"
              style={{
                gap: '0.6rem',
                alignItems: 'flex-start',
                borderColor: '#dc2626',
                color: '#991b1b',
                background: '#fef2f2',
              }}
            >
              <IconAlertTriangle size={20} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <strong>{formatError(deck.error, ui)}</strong>
            </div>
          )}

          {exportError && (
            <div
              role="alert"
              className="panel row"
              style={{
                gap: '0.6rem',
                alignItems: 'flex-start',
                borderColor: '#dc2626',
                color: '#991b1b',
                background: '#fef2f2',
              }}
            >
              <IconAlertTriangle size={20} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <strong>{exportError}</strong>
            </div>
          )}

          {deck.ok && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))',
                gap: '0.6rem',
              }}
            >
              <div className="stat">
                <span className="meta">{ui.statUnique}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, deck.stats.uniqueCards)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statSquares}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, deck.stats.playableSquares)} /{' '}
                  {formatNumber(lang, deck.stats.totalSquares)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statPool}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, deck.stats.poolSize)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statPages}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, deck.stats.totalPagesEstimate)}
                </strong>
              </div>
            </div>
          )}

          {/* Export panel */}
          <section className="panel stack">
            <h2 style={{ margin: 0 }}>{ui.exportHeading}</h2>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn primary"
                disabled={!deck.ok || isExportingPdf}
                onClick={handleDownloadPdf}
              >
                <IconFileTypePdf size={18} aria-hidden />
                {isExportingPdf ? ui.generatingPdf : ui.downloadPdf}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!deck.ok || !currentCard || isExportingPng}
                onClick={handleDownloadPng}
              >
                <IconPhoto size={18} aria-hidden />
                {isExportingPng ? ui.generatingPng : ui.downloadPng}
              </button>
              <Copy text={cardCopyText} common={common}>
                {ui.copyCard}
              </Copy>
              <Copy text={callerCopyText} common={common}>
                {ui.copyWordList}
              </Copy>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.pdfFooterZeroWatermark}
            </p>
          </section>

          {/* Interactive Bingo Card Deck Preview */}
          {deck.ok && currentCard && (
            <section className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0 }}>{ui.previewHeading}</h2>
                <div className="actions" style={{ gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn"
                    aria-label={ui.prevCard}
                    disabled={cardIndex <= 0}
                    onClick={() => setCardIndex((i) => Math.max(0, i - 1))}
                  >
                    <PrevIcon size={18} aria-hidden />
                  </button>
                  <span
                    className="meta"
                    style={{
                      padding: '0 0.35rem',
                      fontVariantNumeric: 'tabular-nums',
                      fontWeight: 600,
                    }}
                  >
                    {ui.cardLabel} #{currentCard.cardNumber} {ui.ofLabel} {deck.stats.cardCount}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    aria-label={ui.nextCard}
                    disabled={cardIndex >= deck.cards.length - 1}
                    onClick={() => setCardIndex((i) => Math.min(deck.cards.length - 1, i + 1))}
                  >
                    <NextIcon size={18} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setMarkedIndices(makeInitialMarks(currentCard))}
                  >
                    <IconRestore size={17} aria-hidden />
                    {ui.clearMarks}
                  </button>
                </div>
              </div>

              {(winningLines.length > 0 || blackout) && (
                <div
                  role="status"
                  aria-live="polite"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.6rem 0.9rem',
                    borderRadius: '0.5rem',
                    background: activeTheme.winBgHex,
                    border: `2px solid ${activeTheme.winBorderHex}`,
                    color: activeTheme.textHex,
                    fontWeight: 700,
                  }}
                >
                  <IconCheck size={18} aria-hidden />
                  <span>
                    {blackout
                      ? `${ui.bingoWinBanner} ${ui.blackoutBanner}`
                      : `${ui.bingoWinBanner} ${formatNumber(lang, winningLines.length)} ${ui.winningLinesLabel}`}
                  </span>
                </div>
              )}

              {/* Printed Card Surface */}
              <div
                style={{
                  border: `${activeTheme.isTonerSaver ? 3 : 2}px solid ${activeTheme.borderHex}`,
                  borderRadius: '0.35rem',
                  overflow: 'hidden',
                  background: activeTheme.bgHex,
                  color: activeTheme.textHex,
                  boxShadow: activeTheme.isTonerSaver ? 'none' : '0 8px 24px rgba(0,0,0,0.08)',
                }}
              >
                {/* Header Band */}
                <div
                  style={{
                    background: activeTheme.isTonerSaver ? '#ffffff' : activeTheme.headerBgHex,
                    color: activeTheme.isTonerSaver ? activeTheme.textHex : activeTheme.headerTextHex,
                    borderBottom: `${activeTheme.isTonerSaver ? 2 : 1}px solid ${activeTheme.borderHex}`,
                    padding: '0.85rem 0.75rem',
                    textAlign: 'center',
                    fontWeight: 800,
                    fontSize: 'clamp(1.1rem, 2.6vw, 1.55rem)',
                    letterSpacing: '0.06em',
                    wordBreak: 'break-word',
                  }}
                >
                  {currentCard.title}
                </div>

                {/* Column Letters Row */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${currentCard.size}, minmax(0, 1fr))`,
                    background: activeTheme.isTonerSaver ? '#ffffff' : activeTheme.tintHex,
                    borderBottom: `1px solid ${activeTheme.borderHex}`,
                  }}
                >
                  {currentCard.columns.map((col, idx) => (
                    <div
                      key={`${col}-${idx}`}
                      style={{
                        textAlign: 'center',
                        padding: '0.45rem 0.2rem',
                        fontWeight: 800,
                        fontSize: 'clamp(0.85rem, 2vw, 1.15rem)',
                        color: activeTheme.isTonerSaver ? activeTheme.textHex : activeTheme.accentHex,
                        borderInlineEnd:
                          idx < currentCard.size - 1 ? `1px solid ${activeTheme.gridHex}` : 'none',
                      }}
                    >
                      {col.toUpperCase()}
                    </div>
                  ))}
                </div>

                {/* Interactive Playable Grid */}
                <div
                  role="grid"
                  aria-label={currentCard.title}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${currentCard.size}, minmax(0, 1fr))`,
                  }}
                >
                  {currentCard.cells.map((cell) => {
                    const marked = markedIndices.has(cell.index);
                    const inWin = winningCellSet.has(cell.index);
                    const isNumeric = typeof cell.numericValue === 'number';
                    const bg = inWin
                      ? activeTheme.winBgHex
                      : marked
                        ? activeTheme.dabHex
                        : cell.isFree
                          ? activeTheme.freeBgHex
                          : activeTheme.bgHex;
                    const fg = inWin
                      ? activeTheme.textHex
                      : marked
                        ? activeTheme.dabTextHex
                        : cell.isFree
                          ? activeTheme.freeTextHex
                          : activeTheme.textHex;

                    return (
                      <button
                        key={cell.index}
                        type="button"
                        aria-pressed={marked}
                        onClick={() => toggleSquareMark(cell.index)}
                        style={{
                          appearance: 'none',
                          border: 0,
                          borderBottom:
                            cell.row < currentCard.size - 1
                              ? `1px solid ${activeTheme.gridHex}`
                              : 'none',
                          borderInlineEnd:
                            cell.col < currentCard.size - 1
                              ? `1px solid ${activeTheme.gridHex}`
                              : 'none',
                          aspectRatio: '1 / 1',
                          padding: isNumeric ? '0.2rem' : '0.32rem',
                          background: bg,
                          color: fg,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          textAlign: 'center',
                          fontWeight: isNumeric || cell.isFree || marked ? 700 : 600,
                          fontSize: isNumeric
                            ? 'clamp(1rem, 2.8vw, 1.65rem)'
                            : currentCard.size === 3
                              ? 'clamp(0.75rem, 1.8vw, 0.95rem)'
                              : currentCard.size === 4
                                ? 'clamp(0.68rem, 1.45vw, 0.85rem)'
                                : 'clamp(0.58rem, 1.15vw, 0.78rem)',
                          lineHeight: 1.18,
                          overflowWrap: 'anywhere',
                          fontVariantNumeric: 'tabular-nums',
                          boxShadow: inWin
                            ? `inset 0 0 0 2px ${activeTheme.winBorderHex}`
                            : 'none',
                          transition: 'background-color 120ms ease, color 120ms ease',
                        }}
                      >
                        <span>{cell.text}</span>
                      </button>
                    );
                  })}
                </div>

                {(config.showCardNumber || config.showSeedFooter) && (
                  <div
                    className="row"
                    style={{
                      justifyContent: 'space-between',
                      padding: '0.4rem 0.65rem',
                      borderTop: `1px solid ${activeTheme.gridHex}`,
                      fontSize: '0.75rem',
                      color: activeTheme.mutedHex,
                      fontVariantNumeric: 'tabular-nums',
                      flexWrap: 'wrap',
                      gap: '0.4rem',
                    }}
                  >
                    <span>
                      {config.showCardNumber
                        ? `${ui.cardLabel} #${currentCard.cardNumber} ${ui.ofLabel} ${deck.stats.cardCount}`
                        : ''}
                    </span>
                    <span>
                      {config.showSeedFooter ? `${ui.seedLabel}: ${deck.seedNormalized}` : ''}
                    </span>
                  </div>
                )}
              </div>

              <p className="meta" style={{ margin: 0 }}>
                {ui.dabHint}
              </p>
            </section>
          )}

          {/* Live Caller / Random Draw Drawer */}
          {deck.ok && (
            <section className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                  <IconPlayerPlay size={20} aria-hidden />
                  {ui.callerHeading}
                </h2>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {ui.callerCalled}: <strong>{formatNumber(lang, drawnItems.length)}</strong> ·{' '}
                  {ui.callerRemaining}: <strong>{formatNumber(lang, remainingPool.length)}</strong>
                </span>
              </div>

              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={remainingPool.length === 0}
                  onClick={handleDrawNext}
                >
                  <IconDice5 size={18} aria-hidden />
                  {ui.drawNext}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={drawnItems.length === 0}
                  onClick={handleResetCaller}
                >
                  <IconRefresh size={18} aria-hidden />
                  {ui.resetCaller}
                </button>
              </div>

              <div
                aria-live="polite"
                style={{
                  padding: '0.9rem 1rem',
                  borderRadius: '0.5rem',
                  border: `1.5px solid ${activeTheme.borderHex}`,
                  background: activeTheme.tintHex,
                  color: activeTheme.textHex,
                  textAlign: 'center',
                  fontWeight: 800,
                  fontSize: drawnItems.length > 0 ? 'clamp(1.1rem, 2.5vw, 1.5rem)' : '0.95rem',
                }}
              >
                {drawnItems.length > 0
                  ? drawnItems[0]
                  : remainingPool.length === 0
                    ? ui.callerDone
                    : ui.callerReady}
              </div>

              {drawnItems.length > 0 && (
                <div className="stack" style={{ gap: '0.35rem' }}>
                  <span className="meta">{ui.callerHistory}</span>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '0.35rem',
                      maxHeight: '140px',
                      overflowY: 'auto',
                    }}
                  >
                    {drawnItems.map((item, idx) => (
                      <span
                        key={`${item}-${idx}`}
                        className="output"
                        style={{
                          padding: '0.2rem 0.55rem',
                          borderRadius: '999px',
                          fontSize: '0.82rem',
                          fontWeight: idx === 0 ? 700 : 500,
                        }}
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
