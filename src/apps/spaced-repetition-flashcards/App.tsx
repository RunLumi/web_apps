import { useEffect, useMemo, useState, type CSSProperties, type ChangeEvent } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  FORECAST_DAYS,
  MAX_DECK_TITLE_LENGTH,
  MAX_TEXT_LENGTH,
  MS_PER_DAY,
  MS_PER_MINUTE,
  STARTER_DECK_IDS,
  addCardToDeck,
  applyReviewToDeck,
  collectAllTags,
  computeDeckStats,
  computeDueForecast,
  createStarterDeck,
  deleteCardFromDeck,
  exportDeckCsv,
  exportDeckJson,
  exportDeckTsv,
  filterCards,
  getDueQueue,
  importCardsFromDelimited,
  importDeckJson,
  isCardDue,
  mergeCardsIntoDeck,
  previewAllRatings,
  resetDeckCardScheduling,
  resetDeckScheduling,
  updateCardInDeck,
  type CardStatus,
  type CardValidationError,
  type Deck,
  type ExportFormat,
  type Flashcard,
  type ImportError,
  type ImportFormat,
  type ImportMergeMode,
  type IntervalPreview,
  type Rating,
  type ReviewRecord,
  type StarterDeckId,
  type StatusFilter,
} from './sm2';

type Mode = 'study' | 'deck' | 'transfer';

type UndoSnapshot = {
  cardBefore: Flashcard;
  reviewIndex: number;
};

type ImportStatus =
  | { kind: 'idle' }
  | { kind: 'error'; code: ImportError }
  | {
      kind: 'success-delimited';
      count: number;
      formatLabel: string;
      title: string;
      skipped: number;
    }
  | { kind: 'success-json'; count: number; title: string };

const statsGridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))',
  gap: '0.55rem',
};

const miniStatStyle: CSSProperties = {
  padding: '0.55rem 0.7rem',
  borderRadius: '0.5rem',
  border: '1px solid var(--line, currentColor)',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.15rem',
};

const flashcardStageStyle = (flipped: boolean): CSSProperties => ({
  width: '100%',
  minHeight: '14rem',
  padding: '1.25rem',
  borderRadius: '0.75rem',
  border: flipped
    ? '2px solid var(--accent, currentColor)'
    : '1.5px solid var(--line, currentColor)',
  background: flipped
    ? 'color-mix(in srgb, var(--accent, currentColor) 7%, transparent)'
    : 'transparent',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'space-between',
  gap: '1rem',
  cursor: 'pointer',
  textAlign: 'start',
  color: 'inherit',
  font: 'inherit',
});

const cardBodyTextStyle: CSSProperties = {
  fontSize: 'clamp(1.1rem, 2.4vw, 1.4rem)',
  lineHeight: 1.45,
  fontWeight: 600,
  wordBreak: 'break-word',
  whiteSpace: 'pre-wrap',
};

const cardAnswerStyle: CSSProperties = {
  fontSize: 'clamp(0.98rem, 2vw, 1.12rem)',
  lineHeight: 1.5,
  paddingTop: '0.85rem',
  borderTop: '1px dashed var(--line, currentColor)',
  wordBreak: 'break-word',
  whiteSpace: 'pre-wrap',
};

const ratingGridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))',
  gap: '0.5rem',
};

const ratingButtonStyle = (accent: string): CSSProperties => ({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0.2rem',
  padding: '0.6rem 0.5rem',
  borderRadius: '0.5rem',
  border: `1.5px solid ${accent}`,
  background: `color-mix(in srgb, ${accent} 10%, transparent)`,
  color: 'inherit',
  font: 'inherit',
  cursor: 'pointer',
});

const badgeStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '0.1rem 0.45rem',
  borderRadius: '999px',
  border: '1px solid var(--line, currentColor)',
  fontSize: '0.72rem',
  fontWeight: 600,
  whiteSpace: 'nowrap',
};

const statusBadgeStyle = (status: CardStatus): CSSProperties => {
  const color =
    status === 'new' ? '#2563eb' : status === 'learning' ? '#dc2626' : '#16a34a';
  return {
    ...badgeStyle,
    borderColor: color,
    color,
  };
};

const progressTrackStyle: CSSProperties = {
  width: '100%',
  height: '0.5rem',
  borderRadius: '999px',
  background: 'color-mix(in srgb, currentColor 12%, transparent)',
  overflow: 'hidden',
};

const progressFillStyle = (ratio: number): CSSProperties => ({
  height: '100%',
  width: `${Math.max(0, Math.min(100, ratio * 100))}%`,
  background: 'var(--accent, #2563eb)',
  borderRadius: '999px',
  transition: 'width 180ms ease',
});

const preStyle: CSSProperties = {
  margin: 0,
  whiteSpace: 'pre-wrap',
  overflowX: 'auto',
  fontSize: '0.8rem',
  lineHeight: 1.45,
  maxHeight: '16rem',
};

const tagListStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.3rem',
};

const checkLabelStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.45rem',
  cursor: 'pointer',
};

const RATING_COLORS: Record<Rating, string> = {
  again: '#dc2626',
  hard: '#d97706',
  good: '#16a34a',
  easy: '#2563eb',
};

const RATING_KEYS: Record<Rating, string> = {
  again: '1',
  hard: '2',
  good: '3',
  easy: '4',
};

const CHART_WIDTH = 520;
const CHART_HEIGHT = 185;
const CHART_LEFT = 34;
const CHART_RIGHT = 508;
const CHART_TOP = 18;
const CHART_BOTTOM = 152;

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function formatDecimal(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function getStarterTitle(id: StarterDeckId, ui: Record<string, string>): string {
  if (id === 'web-performance') return ui.starterWebPerf;
  if (id === 'vietnamese-greetings') return ui.starterVietnamese;
  return ui.starterJsAsync;
}

function getRatingLabel(rating: Rating, ui: Record<string, string>): string {
  if (rating === 'again') return ui.ratingAgain;
  if (rating === 'hard') return ui.ratingHard;
  if (rating === 'good') return ui.ratingGood;
  return ui.ratingEasy;
}

function getStatusLabel(status: CardStatus, ui: Record<string, string>): string {
  if (status === 'new') return ui.statusNew;
  if (status === 'learning') return ui.statusLearning;
  return ui.statusReview;
}

function formatPreviewInterval(preview: IntervalPreview, ui: Record<string, string>): string {
  return preview.unit === 'm'
    ? fillTemplate(ui.intervalMinutes, { value: String(preview.value) })
    : fillTemplate(ui.intervalDays, { value: String(preview.value) });
}

function formatDueRelative(card: Flashcard, now: number, ui: Record<string, string>): string {
  if (isCardDue(card, now)) return ui.dueNowLabel;
  const diffMs = card.dueAt - now;
  if (diffMs < MS_PER_DAY) {
    const mins = Math.max(1, Math.round(diffMs / MS_PER_MINUTE));
    return fillTemplate(ui.dueInMinutes, { value: String(mins) });
  }
  const days = Math.max(1, Math.round(diffMs / MS_PER_DAY));
  return fillTemplate(ui.dueInDays, { value: String(days) });
}

function getValidationErrorMessage(
  code: CardValidationError,
  ui: Record<string, string>,
): string {
  if (code === 'empty-front') return ui.errorEmptyFront;
  if (code === 'empty-back') return ui.errorEmptyBack;
  return ui.errorDeckFull;
}

function getImportErrorMessage(code: ImportError, ui: Record<string, string>): string {
  if (code === 'empty') return ui.errorImportEmpty;
  if (code === 'too-large') return ui.errorImportTooLarge;
  if (code === 'too-many-cards') return ui.errorImportTooMany;
  if (code === 'invalid-json') return ui.errorImportJson;
  if (code === 'invalid-schema') return ui.errorImportSchema;
  if (code === 'invalid-cards') return ui.errorImportCards;
  return ui.errorImportNoRows;
}

function truncateText(text: string, maxLen = 68): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 1) + '…';
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return (
    tag === 'input' ||
    tag === 'textarea' ||
    tag === 'select' ||
    target.isContentEditable
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [clockNow, setClockNow] = useState<number>(() => Date.now());
  const [mode, setMode] = useState<Mode>('study');
  const [deck, setDeck] = useState<Deck>(() =>
    createStarterDeck('web-performance', ui.starterWebPerf, Date.now()),
  );
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [undoStack, setUndoStack] = useState<UndoSnapshot[]>([]);
  const [lastStatusMsg, setLastStatusMsg] = useState<string>('');

  // Study controls
  const [flipped, setFlipped] = useState<boolean>(false);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [reverseMode, setReverseMode] = useState<boolean>(false);
  const [selectedForecastDay, setSelectedForecastDay] = useState<number>(0);

  // Deck manager form & filters
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [formFront, setFormFront] = useState<string>('');
  const [formBack, setFormBack] = useState<string>('');
  const [formHint, setFormHint] = useState<string>('');
  const [formTags, setFormTags] = useState<string>('');
  const [formError, setFormError] = useState<CardValidationError | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [tagFilter, setTagFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  // Import / Export state
  const [exportFormat, setExportFormat] = useState<ExportFormat>('csv');
  const [importFormat, setImportFormat] = useState<ImportFormat>('auto');
  const [importMerge, setImportMerge] = useState<ImportMergeMode>('append');
  const [importDraft, setImportDraft] = useState<string>('');
  const [importStatus, setImportStatus] = useState<ImportStatus>({ kind: 'idle' });

  const dueQueue = useMemo(() => getDueQueue(deck.cards, clockNow), [deck.cards, clockNow]);
  const activeCard = dueQueue[0] ?? null;
  const stats = useMemo(
    () => computeDeckStats(deck.cards, reviews, clockNow),
    [deck.cards, reviews, clockNow],
  );
  const forecast = useMemo(
    () => computeDueForecast(deck.cards, clockNow, FORECAST_DAYS),
    [deck.cards, clockNow],
  );
  const allTags = useMemo(() => collectAllTags(deck.cards), [deck.cards]);
  const filteredCards = useMemo(
    () =>
      filterCards(deck.cards, {
        query: searchQuery,
        tag: tagFilter,
        status: statusFilter,
        now: clockNow,
      }),
    [deck.cards, searchQuery, tagFilter, statusFilter, clockNow],
  );
  const previews = useMemo(
    () => (activeCard ? previewAllRatings(activeCard, clockNow) : []),
    [activeCard, clockNow],
  );

  const handleLoadStarter = (starterId: StarterDeckId) => {
    const now = Date.now();
    setClockNow(now);
    setDeck(createStarterDeck(starterId, getStarterTitle(starterId, ui), now));
    setReviews([]);
    setUndoStack([]);
    setFlipped(false);
    setShowHint(false);
    setLastStatusMsg('');
    setEditingCardId(null);
    setFormError(null);
    setTagFilter('');
    setImportStatus({ kind: 'idle' });
  };

  const handleRate = (rating: Rating) => {
    if (!activeCard) return;
    const now = Date.now();
    const preview = previews.find((p) => p.rating === rating);
    const snapshot: UndoSnapshot = {
      cardBefore: activeCard,
      reviewIndex: reviews.length,
    };
    setClockNow(now);
    setDeck((prev) => applyReviewToDeck(prev, activeCard.id, rating, now));
    setReviews((prev) => [...prev, { cardId: activeCard.id, rating, reviewedAt: now }]);
    setUndoStack((prev) => [...prev, snapshot]);
    setFlipped(false);
    setShowHint(false);
    if (preview) {
      setLastStatusMsg(
        fillTemplate(ui.lastRatedStatus, {
          front: truncateText(activeCard.front, 32),
          rating: getRatingLabel(rating, ui),
          interval: formatPreviewInterval(preview, ui),
        }),
      );
    }
  };

  const handleUndoLast = () => {
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setDeck((prev) => ({
      ...prev,
      cards: prev.cards.map((c) => (c.id === last.cardBefore.id ? last.cardBefore : c)),
      updatedAt: Date.now(),
    }));
    setReviews((prev) => prev.slice(0, last.reviewIndex));
    setUndoStack((prev) => prev.slice(0, -1));
    setFlipped(false);
    setShowHint(false);
    setLastStatusMsg('');
  };

  const handleResetSession = () => {
    setReviews([]);
    setUndoStack([]);
    setLastStatusMsg('');
  };

  const handleResetAllScheduling = () => {
    const now = Date.now();
    setClockNow(now);
    setDeck((prev) => resetDeckScheduling(prev, now));
    setReviews([]);
    setUndoStack([]);
    setFlipped(false);
    setShowHint(false);
    setLastStatusMsg('');
    setMode('study');
  };

  // Keyboard shortcuts for fast Study Session workflow
  useEffect(() => {
    if (mode !== 'study' || !activeCard) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;

      if (event.key === ' ') {
        const tag =
          event.target instanceof HTMLElement ? event.target.tagName.toLowerCase() : '';
        if (tag === 'button' || tag === 'a') return;
        event.preventDefault();
        setFlipped((prev) => !prev);
        return;
      }

      const lower = event.key.toLowerCase();
      if (lower === 'h' && activeCard.hint) {
        event.preventDefault();
        setShowHint((prev) => !prev);
        return;
      }

      if (!flipped) return;
      if (event.key === '1') {
        event.preventDefault();
        handleRate('again');
      } else if (event.key === '2') {
        event.preventDefault();
        handleRate('hard');
      } else if (event.key === '3') {
        event.preventDefault();
        handleRate('good');
      } else if (event.key === '4') {
        event.preventDefault();
        handleRate('easy');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Deck Manager actions
  const clearCardForm = () => {
    setEditingCardId(null);
    setFormFront('');
    setFormBack('');
    setFormHint('');
    setFormTags('');
    setFormError(null);
  };

  const startEditCard = (card: Flashcard) => {
    setEditingCardId(card.id);
    setFormFront(card.front);
    setFormBack(card.back);
    setFormHint(card.hint);
    setFormTags(card.tags.join('; '));
    setFormError(null);
    setMode('deck');
  };

  const handleSubmitCardForm = () => {
    const now = Date.now();
    if (editingCardId) {
      const res = updateCardInDeck(
        deck,
        editingCardId,
        { front: formFront, back: formBack, hint: formHint, tags: formTags },
        now,
      );
      if (!res.ok) {
        setFormError(res.error);
        return;
      }
      setDeck(res.deck);
      clearCardForm();
    } else {
      const res = addCardToDeck(
        deck,
        { front: formFront, back: formBack, hint: formHint, tags: formTags },
        now,
      );
      if (!res.ok) {
        setFormError(res.error);
        return;
      }
      setDeck(res.deck);
      clearCardForm();
    }
  };

  const handleDeleteCard = (cardId: string) => {
    const now = Date.now();
    setDeck((prev) => deleteCardFromDeck(prev, cardId, now));
    if (editingCardId === cardId) clearCardForm();
  };

  const handleResetSingleCard = (cardId: string) => {
    const now = Date.now();
    setClockNow(now);
    setDeck((prev) => resetDeckCardScheduling(prev, cardId, now));
  };

  // Import / Export actions
  const exportOutput = useMemo(() => {
    if (exportFormat === 'csv') return exportDeckCsv(deck);
    if (exportFormat === 'tsv') return exportDeckTsv(deck);
    return exportDeckJson(deck);
  }, [deck, exportFormat]);

  const exportFileName =
    exportFormat === 'csv'
      ? 'flashcards-deck.csv'
      : exportFormat === 'tsv'
        ? 'flashcards-anki.tsv'
        : 'flashcards-sm2-backup.json';

  const exportMime =
    exportFormat === 'csv'
      ? 'text/csv'
      : exportFormat === 'tsv'
        ? 'text/tab-separated-values'
        : 'application/json';

  const applyImportText = (raw: string, preferredFormat: ImportFormat) => {
    const now = Date.now();
    setClockNow(now);
    const trimmed = raw.trim();
    const shouldTryJson =
      preferredFormat === 'json' ||
      (preferredFormat === 'auto' && trimmed.startsWith('{'));

    if (shouldTryJson) {
      const res = importDeckJson(raw);
      if (!res.ok) {
        setImportStatus({ kind: 'error', code: res.error });
        return;
      }
      setDeck(res.deck);
      setReviews([]);
      setUndoStack([]);
      setFlipped(false);
      setShowHint(false);
      setTagFilter('');
      setImportDraft('');
      setImportStatus({
        kind: 'success-json',
        count: res.deck.cards.length,
        title: res.deck.title,
      });
      return;
    }

    const delimitedFormat: 'auto' | 'csv' | 'tsv' =
      preferredFormat === 'csv' || preferredFormat === 'tsv' ? preferredFormat : 'auto';
    const parsed = importCardsFromDelimited(raw, delimitedFormat);
    if (!parsed.ok) {
      setImportStatus({ kind: 'error', code: parsed.error });
      return;
    }
    const merged = mergeCardsIntoDeck(deck, parsed.cards, importMerge, now);
    if (!merged.ok) {
      setImportStatus({ kind: 'error', code: merged.error });
      return;
    }
    setDeck(merged.deck);
    setFlipped(false);
    setShowHint(false);
    setImportDraft('');
    setImportStatus({
      kind: 'success-delimited',
      count: merged.added,
      formatLabel: parsed.delimiter === '\t' ? ui.exportTsv : ui.exportCsv,
      title: merged.deck.title,
      skipped: parsed.skippedRows,
    });
  };

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setImportDraft(text);
      const lowerName = file.name.toLowerCase();
      const detected: ImportFormat = lowerName.endsWith('.json')
        ? 'json'
        : lowerName.endsWith('.tsv')
          ? 'tsv'
          : lowerName.endsWith('.csv')
            ? 'csv'
            : importFormat;
      setImportFormat(detected);
      applyImportText(text, detected);
    } catch {
      setImportStatus({ kind: 'error', code: 'no-valid-rows' });
    } finally {
      event.target.value = '';
    }
  };

  // Forecast bar geometry
  const plotW = CHART_RIGHT - CHART_LEFT;
  const plotH = CHART_BOTTOM - CHART_TOP;
  const barStep = plotW / FORECAST_DAYS;
  const barWidth = Math.max(10, barStep - 6);
  const yMax = Math.max(4, forecast.maxCount);
  const yTicks = [0, Math.round(yMax / 2), yMax].filter(
    (v, idx, arr) => arr.indexOf(v) === idx,
  );
  const activeDay = forecast.days[selectedForecastDay] ?? forecast.days[0];
  const progressTotal = stats.reviewedCount + stats.dueNow;
  const progressRatio = progressTotal > 0 ? stats.reviewedCount / progressTotal : 0;

  const promptText = activeCard ? (reverseMode ? activeCard.back : activeCard.front) : '';
  const answerText = activeCard ? (reverseMode ? activeCard.front : activeCard.back) : '';
  const promptLabel = reverseMode ? ui.sideBack : ui.sideFront;
  const answerLabel = reverseMode ? ui.sideFront : ui.sideBack;

  const formatDayLabel = (offset: number): string =>
    offset === 0
      ? ui.forecastToday
      : fillTemplate(ui.forecastDayPrefix, { day: String(offset) });

  const renderForecastPanel = () => (
    <div className="panel stack">
      <div className="row">
        <h3>{ui.forecastHeading}</h3>
        {activeDay && (
          <span className="meta" dir="ltr">
            {fillTemplate(ui.forecastSelectedDay, {
              day: formatDayLabel(activeDay.dayOffset),
              count: String(activeDay.count),
            })}
          </span>
        )}
      </div>

      <svg
        role="img"
        aria-label={ui.forecastAriaLabel}
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        width="100%"
        style={{ height: 'auto', display: 'block', maxWidth: '100%' }}
      >
        {yTicks.map((tick) => {
          const y = CHART_BOTTOM - (tick / yMax) * plotH;
          return (
            <g key={tick}>
              <line
                x1={CHART_LEFT}
                y1={y}
                x2={CHART_RIGHT}
                y2={y}
                stroke="currentColor"
                strokeOpacity={0.14}
                strokeWidth={1}
              />
              <text
                x={CHART_LEFT - 6}
                y={y}
                textAnchor="end"
                dominantBaseline="central"
                fontSize={10}
                fill="currentColor"
                fillOpacity={0.72}
              >
                {tick}
              </text>
            </g>
          );
        })}

        {forecast.days.map((day) => {
          const x = CHART_LEFT + day.dayOffset * barStep + (barStep - barWidth) / 2;
          const barH = day.count > 0 ? Math.max(4, (day.count / yMax) * plotH) : 2;
          const y = CHART_BOTTOM - barH;
          const isSelected = day.dayOffset === selectedForecastDay;
          const fill =
            day.count === 0
              ? 'currentColor'
              : day.isToday
                ? '#dc2626'
                : 'var(--accent, #2563eb)';
          return (
            <g
              key={day.dayOffset}
              style={{ cursor: 'pointer' }}
              onClick={() => setSelectedForecastDay(day.dayOffset)}
              onMouseEnter={() => setSelectedForecastDay(day.dayOffset)}
            >
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barH}
                rx={3}
                fill={fill}
                fillOpacity={day.count === 0 ? 0.14 : isSelected ? 1 : 0.78}
                stroke={isSelected ? 'currentColor' : 'none'}
                strokeWidth={isSelected ? 1.4 : 0}
              />
              {day.count > 0 && (
                <text
                  x={x + barWidth / 2}
                  y={y - 4}
                  textAnchor="middle"
                  fontSize={9}
                  fontWeight={isSelected ? 700 : 500}
                  fill="currentColor"
                  fillOpacity={0.85}
                >
                  {day.count}
                </text>
              )}
              {(day.dayOffset === 0 ||
                day.dayOffset % 2 === 1 ||
                day.dayOffset === FORECAST_DAYS - 1) && (
                <text
                  x={x + barWidth / 2}
                  y={CHART_BOTTOM + 14}
                  textAnchor="middle"
                  fontSize={9}
                  fontWeight={day.isToday ? 700 : 400}
                  fill="currentColor"
                  fillOpacity={0.75}
                >
                  {day.dayOffset === 0 ? '0' : `+${day.dayOffset}`}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {forecast.beyondCount > 0 && (
        <p className="meta">
          {fillTemplate(ui.forecastBeyond, { count: String(forecast.beyondCount) })}
        </p>
      )}
      {forecast.totalScheduled === 0 && forecast.beyondCount === 0 && (
        <p className="meta">{ui.forecastEmpty}</p>
      )}
    </div>
  );

  return (
    <div className="stack">
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
          <div className="actions" role="group" aria-label={ui.modeSwitchAria}>
            <button
              type="button"
              className={mode === 'study' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'study'}
              onClick={() => setMode('study')}
            >
              {ui.modeStudy} ({stats.dueNow})
            </button>
            <button
              type="button"
              className={mode === 'deck' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'deck'}
              onClick={() => setMode('deck')}
            >
              {ui.modeDeck} ({stats.total})
            </button>
            <button
              type="button"
              className={mode === 'transfer' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'transfer'}
              onClick={() => setMode('transfer')}
            >
              {ui.modeTransfer}
            </button>
          </div>
          <span style={badgeStyle}>{ui.deckPrivacyBadge}</span>
        </div>

        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <span className="meta">{ui.starterLabel}</span>
          <div className="actions" role="group" aria-label={ui.starterLabel}>
            {STARTER_DECK_IDS.map((starterId) => (
              <button
                key={starterId}
                type="button"
                className={deck.id === starterId ? 'btn primary' : 'btn'}
                aria-pressed={deck.id === starterId}
                onClick={() => handleLoadStarter(starterId)}
              >
                {getStarterTitle(starterId, ui)}
              </button>
            ))}
          </div>
        </div>

        <div style={statsGridStyle} aria-live="polite">
          <div style={miniStatStyle}>
            <span className="meta">{ui.statDue}</span>
            <strong className="stat" style={{ fontSize: '1.15rem' }} dir="ltr">
              {stats.dueNow}
            </strong>
          </div>
          <div style={miniStatStyle}>
            <span className="meta">{ui.statNew}</span>
            <strong dir="ltr">{stats.newCount}</strong>
          </div>
          <div style={miniStatStyle}>
            <span className="meta">{ui.statReviewed}</span>
            <strong dir="ltr">{stats.reviewedCount}</strong>
          </div>
          <div style={miniStatStyle}>
            <span className="meta">{ui.statRetention}</span>
            <strong dir="ltr">
              {stats.reviewedCount > 0 ? formatPercent(lang, stats.retentionRate) : '—'}
            </strong>
          </div>
          <div style={miniStatStyle}>
            <span className="meta">{ui.statAvgEase}</span>
            <strong dir="ltr">{formatDecimal(lang, stats.averageEase)}</strong>
          </div>
          <div style={miniStatStyle}>
            <span className="meta">{ui.statMastered}</span>
            <strong dir="ltr">{stats.masteredCount}</strong>
          </div>
        </div>
      </div>

      {mode === 'study' && (
        <div className="split">
          <div className="stack">
            <div className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h2>{deck.title}</h2>
                <span className="meta">
                  {fillTemplate(ui.progressSummary, {
                    reviewed: String(stats.reviewedCount),
                    remaining: String(stats.dueNow),
                  })}
                </span>
              </div>

              <div
                style={progressTrackStyle}
                role="progressbar"
                aria-label={ui.progressLabel}
                aria-valuemin={0}
                aria-valuemax={Math.max(1, progressTotal)}
                aria-valuenow={stats.reviewedCount}
              >
                <div style={progressFillStyle(progressRatio)} />
              </div>

              <div className="row" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
                <label style={checkLabelStyle}>
                  <input
                    type="checkbox"
                    checked={reverseMode}
                    onChange={(e) => {
                      setReverseMode(e.target.checked);
                      setFlipped(false);
                    }}
                  />
                  <span>{ui.reverseToggle}</span>
                </label>
                <div className="actions">
                  <button
                    type="button"
                    className="btn"
                    disabled={undoStack.length === 0}
                    onClick={handleUndoLast}
                  >
                    {ui.undoLastReview}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={reviews.length === 0}
                    onClick={handleResetSession}
                  >
                    {ui.resetSessionBtn}
                  </button>
                </div>
              </div>

              {lastStatusMsg && (
                <p className="meta" role="status">
                  {lastStatusMsg}
                </p>
              )}

              {activeCard ? (
                <>
                  <button
                    type="button"
                    style={flashcardStageStyle(flipped)}
                    aria-label={flipped ? ui.cardAriaBack : ui.cardAriaFront}
                    onClick={() => setFlipped((prev) => !prev)}
                  >
                    <div className="row" style={{ width: '100%', flexWrap: 'wrap', gap: '0.4rem' }}>
                      <div style={tagListStyle}>
                        <span style={statusBadgeStyle(activeCard.status)}>
                          {getStatusLabel(activeCard.status, ui)}
                        </span>
                        <span style={badgeStyle} dir="ltr">
                          {fillTemplate(ui.easeBadge, {
                            value: formatDecimal(lang, activeCard.easeFactor),
                          })}
                        </span>
                        <span style={badgeStyle} dir="ltr">
                          {fillTemplate(ui.repsBadge, { value: String(activeCard.reps) })}
                        </span>
                        {activeCard.lapses > 0 && (
                          <span style={badgeStyle} dir="ltr">
                            {fillTemplate(ui.lapsesBadge, { value: String(activeCard.lapses) })}
                          </span>
                        )}
                      </div>
                      <span className="meta">{flipped ? answerLabel : promptLabel}</span>
                    </div>

                    <div style={{ width: '100%' }}>
                      <div style={cardBodyTextStyle}>{promptText}</div>
                      {flipped && <div style={cardAnswerStyle}>{answerText}</div>}
                    </div>

                    <div className="row" style={{ width: '100%', flexWrap: 'wrap', gap: '0.4rem' }}>
                      <div style={tagListStyle}>
                        {activeCard.tags.map((tag) => (
                          <span key={tag} style={badgeStyle}>
                            #{tag}
                          </span>
                        ))}
                      </div>
                      <span className="meta">{flipped ? ui.flipBack : ui.showAnswer}</span>
                    </div>
                  </button>

                  {activeCard.hint && (
                    <div className="stack" style={{ gap: '0.4rem' }}>
                      <div className="actions">
                        <button
                          type="button"
                          className="btn"
                          aria-expanded={showHint}
                          onClick={() => setShowHint((prev) => !prev)}
                        >
                          {showHint ? ui.hintHide : ui.hintShow}
                        </button>
                      </div>
                      {showHint && (
                        <p className="panel" style={{ margin: 0, padding: '0.6rem 0.85rem' }}>
                          <strong>{ui.hintLabel}:</strong> {activeCard.hint}
                        </p>
                      )}
                    </div>
                  )}

                  {!flipped ? (
                    <div className="actions">
                      <button
                        type="button"
                        className="btn primary"
                        onClick={() => setFlipped(true)}
                      >
                        {ui.showAnswer}
                      </button>
                    </div>
                  ) : (
                    <div style={ratingGridStyle} role="group" aria-label={ui.ratingGroupAria}>
                      {previews.map((preview) => (
                        <button
                          key={preview.rating}
                          type="button"
                          style={ratingButtonStyle(RATING_COLORS[preview.rating])}
                          onClick={() => handleRate(preview.rating)}
                        >
                          <span className="meta" dir="ltr">
                            [{RATING_KEYS[preview.rating]}]
                          </span>
                          <strong>{getRatingLabel(preview.rating, ui)}</strong>
                          <span className="meta" dir="ltr">
                            {formatPreviewInterval(preview, ui)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  <p className="meta">{ui.shortcutLegend}</p>
                </>
              ) : (
                <div className="stack" role="status">
                  <h3>{stats.total === 0 ? ui.studyHeading : ui.emptyQueueTitle}</h3>
                  <p className="meta">
                    {stats.total === 0 ? ui.studyDeckEmpty : ui.emptyQueueBody}
                  </p>
                  <div className="actions">
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => setMode('deck')}
                    >
                      {ui.btnManageDeck}
                    </button>
                    {stats.total > 0 && (
                      <button
                        type="button"
                        className="btn"
                        onClick={handleResetAllScheduling}
                      >
                        {ui.btnReviewAgainNow}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="stack">
            {renderForecastPanel()}
          </div>
        </div>
      )}

      {mode === 'deck' && (
        <div className="stack">
          <div className="split">
            <div className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h2>{editingCardId ? ui.cardFormEditHeading : ui.cardFormAddHeading}</h2>
                <div className="actions">
                  <button
                    type="button"
                    className="btn"
                    disabled={deck.cards.length === 0}
                    onClick={handleResetAllScheduling}
                  >
                    {ui.btnResetDeckProgress}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={deck.cards.length === 0}
                    onClick={() => {
                      setDeck((prev) => ({ ...prev, cards: [], updatedAt: Date.now() }));
                      clearCardForm();
                    }}
                  >
                    {ui.btnClearDeck}
                  </button>
                </div>
              </div>

              <label>
                {ui.deckTitleLabel}
                <input
                  type="text"
                  maxLength={MAX_DECK_TITLE_LENGTH}
                  placeholder={ui.deckTitlePlaceholder}
                  value={deck.title}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDeck((prev) => ({ ...prev, title: val, updatedAt: Date.now() }));
                  }}
                />
              </label>

              <div className="pair">
                <label>
                  {ui.fieldFront}
                  <textarea
                    rows={2}
                    maxLength={MAX_TEXT_LENGTH}
                    placeholder={ui.fieldFrontPlaceholder}
                    value={formFront}
                    onChange={(e) => {
                      setFormFront(e.target.value);
                      if (formError === 'empty-front') setFormError(null);
                    }}
                  />
                </label>
                <label>
                  {ui.fieldBack}
                  <textarea
                    rows={2}
                    maxLength={MAX_TEXT_LENGTH}
                    placeholder={ui.fieldBackPlaceholder}
                    value={formBack}
                    onChange={(e) => {
                      setFormBack(e.target.value);
                      if (formError === 'empty-back') setFormError(null);
                    }}
                  />
                </label>
              </div>

              <div className="pair">
                <label>
                  {ui.fieldHint}
                  <input
                    type="text"
                    maxLength={MAX_TEXT_LENGTH}
                    placeholder={ui.fieldHintPlaceholder}
                    value={formHint}
                    onChange={(e) => setFormHint(e.target.value)}
                  />
                </label>
                <label>
                  {ui.fieldTags}
                  <input
                    type="text"
                    placeholder={ui.fieldTagsPlaceholder}
                    value={formTags}
                    onChange={(e) => setFormTags(e.target.value)}
                  />
                </label>
              </div>

              {formError && (
                <p role="alert">{getValidationErrorMessage(formError, ui)}</p>
              )}

              <div className="actions">
                <button
                  type="button"
                  className="btn primary"
                  onClick={handleSubmitCardForm}
                >
                  {editingCardId ? ui.btnSaveCard : ui.btnAddCard}
                </button>
                {editingCardId && (
                  <button type="button" className="btn" onClick={clearCardForm}>
                    {ui.btnCancelEdit}
                  </button>
                )}
              </div>
            </div>

            <div className="stack">{renderForecastPanel()}</div>
          </div>

          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3>{ui.deckHeading}</h3>
              <span className="meta">
                {fillTemplate(ui.deckCountSummary, {
                  shown: String(filteredCards.length),
                  total: String(deck.cards.length),
                })}
              </span>
            </div>

            <div className="pair">
              <label>
                {ui.filterSearchLabel}
                <input
                  type="search"
                  placeholder={ui.filterSearchPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </label>
              <div className="pair">
                <label>
                  {ui.filterTagLabel}
                  <select
                    value={tagFilter}
                    onChange={(e) => setTagFilter(e.target.value)}
                  >
                    <option value="">{ui.filterTagAll}</option>
                    {allTags.map((tag) => (
                      <option key={tag} value={tag}>
                        #{tag}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {ui.filterStatusLabel}
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                  >
                    <option value="all">{ui.filterStatusAll}</option>
                    <option value="due">{ui.statusDue}</option>
                    <option value="new">{ui.statusNew}</option>
                    <option value="learning">{ui.statusLearning}</option>
                    <option value="review">{ui.statusReview}</option>
                  </select>
                </label>
              </div>
            </div>

            {filteredCards.length === 0 ? (
              <p className="meta">{ui.noMatchingCards}</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{ui.colFront}</th>
                      <th scope="col">{ui.colBack}</th>
                      <th scope="col">{ui.colTags}</th>
                      <th scope="col">{ui.colStatus}</th>
                      <th scope="col">{ui.colReps}</th>
                      <th scope="col">{ui.colInterval}</th>
                      <th scope="col">{ui.colEase}</th>
                      <th scope="col">{ui.colDue}</th>
                      <th scope="col">{ui.colActions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCards.map((card) => (
                      <tr key={card.id}>
                        <td>
                          <strong>{truncateText(card.front, 48)}</strong>
                        </td>
                        <td>{truncateText(card.back, 64)}</td>
                        <td>
                          <div style={tagListStyle}>
                            {card.tags.map((t) => (
                              <span key={t} style={badgeStyle}>
                                #{t}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td>
                          <span style={statusBadgeStyle(card.status)}>
                            {getStatusLabel(card.status, ui)}
                          </span>
                        </td>
                        <td dir="ltr">{card.reps}</td>
                        <td dir="ltr">
                          {card.intervalDays > 0
                            ? fillTemplate(ui.intervalDays, {
                                value: String(card.intervalDays),
                              })
                            : ui.intervalNone}
                        </td>
                        <td dir="ltr">{formatDecimal(lang, card.easeFactor)}</td>
                        <td dir="ltr">{formatDueRelative(card, clockNow, ui)}</td>
                        <td>
                          <div className="actions" style={{ flexWrap: 'nowrap' }}>
                            <button
                              type="button"
                              className="btn"
                              style={{ padding: '0.2rem 0.5rem' }}
                              onClick={() => startEditCard(card)}
                            >
                              {ui.btnEdit}
                            </button>
                            <button
                              type="button"
                              className="btn"
                              style={{ padding: '0.2rem 0.5rem' }}
                              onClick={() => handleResetSingleCard(card.id)}
                            >
                              {ui.btnResetCard}
                            </button>
                            <button
                              type="button"
                              className="btn"
                              style={{ padding: '0.2rem 0.5rem' }}
                              onClick={() => handleDeleteCard(card.id)}
                            >
                              {ui.btnDelete}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {mode === 'transfer' && (
        <div className="split">
          <div className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2>{ui.exportHeading}</h2>
              <div className="actions" role="group" aria-label={ui.exportFormatAria}>
                <button
                  type="button"
                  className={exportFormat === 'csv' ? 'btn primary' : 'btn'}
                  aria-pressed={exportFormat === 'csv'}
                  onClick={() => setExportFormat('csv')}
                >
                  {ui.exportCsv}
                </button>
                <button
                  type="button"
                  className={exportFormat === 'tsv' ? 'btn primary' : 'btn'}
                  aria-pressed={exportFormat === 'tsv'}
                  onClick={() => setExportFormat('tsv')}
                >
                  {ui.exportTsv}
                </button>
                <button
                  type="button"
                  className={exportFormat === 'json' ? 'btn primary' : 'btn'}
                  aria-pressed={exportFormat === 'json'}
                  onClick={() => setExportFormat('json')}
                >
                  {ui.exportJson}
                </button>
              </div>
            </div>

            <p className="meta">{ui.exportPrivacyNote}</p>

            <pre
              className="output"
              dir="ltr"
              aria-label={ui.exportPreviewLabel}
              style={preStyle}
            >
              {exportOutput}
            </pre>

            <div className="actions">
              <Copy text={exportOutput} common={common} />
              <Download
                common={common}
                text={exportOutput}
                name={exportFileName}
                type={exportMime}
              />
            </div>
          </div>

          <div className="panel stack">
            <h2>{ui.importHeading}</h2>
            <p className="meta">{ui.importPrivacyNote}</p>

            <div className="pair">
              <label>
                {ui.importFormatLabel}
                <select
                  value={importFormat}
                  onChange={(e) => setImportFormat(e.target.value as ImportFormat)}
                >
                  <option value="auto">{ui.importFormatAuto}</option>
                  <option value="csv">{ui.importFormatCsv}</option>
                  <option value="tsv">{ui.importFormatTsv}</option>
                  <option value="json">{ui.importFormatJson}</option>
                </select>
              </label>
              <label>
                {ui.importMergeLabel}
                <select
                  value={importMerge}
                  onChange={(e) => setImportMerge(e.target.value as ImportMergeMode)}
                >
                  <option value="append">{ui.importMergeAppend}</option>
                  <option value="replace">{ui.importMergeReplace}</option>
                </select>
              </label>
            </div>

            <label>
              {ui.importFileLabel}
              <input
                type="file"
                accept=".csv,.tsv,.txt,.json,text/csv,text/tab-separated-values,application/json"
                onChange={handleFileUpload}
              />
            </label>

            <label>
              {ui.importTextareaLabel}
              <textarea
                rows={5}
                dir="ltr"
                placeholder={ui.importTextareaPlaceholder}
                value={importDraft}
                onChange={(e) => setImportDraft(e.target.value)}
              />
            </label>

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                onClick={() => applyImportText(importDraft, importFormat)}
              >
                {ui.importButton}
              </button>
            </div>

            {importStatus.kind === 'error' && (
              <p role="alert">{getImportErrorMessage(importStatus.code, ui)}</p>
            )}
            {importStatus.kind === 'success-delimited' && (
              <p role="status">
                {fillTemplate(ui.importSuccessDelimited, {
                  count: String(importStatus.count),
                  format: importStatus.formatLabel,
                  title: importStatus.title,
                })}
                {importStatus.skipped > 0
                  ? fillTemplate(ui.importSkippedNote, {
                      skipped: String(importStatus.skipped),
                    })
                  : ''}
              </p>
            )}
            {importStatus.kind === 'success-json' && (
              <p role="status">
                {fillTemplate(ui.importSuccessJson, {
                  count: String(importStatus.count),
                  title: importStatus.title,
                })}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
