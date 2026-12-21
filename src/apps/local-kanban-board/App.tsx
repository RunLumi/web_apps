import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowBackUp,
  IconArrowDown,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUp,
  IconCalendar,
  IconCheck,
  IconClipboard,
  IconDownload,
  IconEdit,
  IconFlag,
  IconInfoCircle,
  IconLayoutColumns,
  IconPlus,
  IconRefresh,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  addColumn,
  buildExportFilename,
  canRedo,
  canUndo,
  collectAllTags,
  commitBoard,
  computeBoardMetrics,
  countMatchingCards,
  createBoardFromTemplate,
  createCard,
  createDefaultFilter,
  createEmptyBoard,
  createHistory,
  deleteCard,
  deleteColumn,
  ESTIMATE_POINTS,
  exportBoardCsv,
  exportBoardJson,
  exportBoardMarkdown,
  filterAndSortColumnCards,
  formatTags,
  getChecklistProgress,
  importBoardJson,
  isCardOverdue,
  isEstimatePoint,
  isPriority,
  isSortMode,
  isTemplateId,
  makeId,
  MAX_BOARD_TITLE_LENGTH,
  MAX_CHECKLIST_ITEMS,
  MAX_CHECKLIST_TEXT_LENGTH,
  MAX_COLUMN_TITLE_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_IMPORT_BYTES,
  MAX_TITLE_LENGTH,
  MAX_WIP_LIMIT,
  moveCard,
  moveCardByOffset,
  moveColumn,
  parseTags,
  PRIORITIES,
  redoBoard,
  renameBoard,
  SORT_MODES,
  TEMPLATE_IDS,
  undoBoard,
  updateCard,
  updateColumn,
  type BoardFilter,
  type BoardHistory,
  type ChecklistItem,
  type EstimatePoint,
  type KanbanBoard,
  type KanbanCard,
  type KanbanColumn,
  type KanbanError,
  type Priority,
  type SortMode,
  type TemplateId,
} from './kanban';

type CardDraft = {
  id: string | null;
  columnId: string;
  title: string;
  description: string;
  priority: Priority;
  estimate: string;
  dueDate: string;
  tagsText: string;
  checklist: ChecklistItem[];
};

const PRIORITY_COLORS: Record<Priority, string> = {
  urgent: '#dc2626',
  high: '#d97706',
  medium: '#2563eb',
  low: '#64748b',
};

function getTodayIso(): string {
  const now = new Date();
  const y = String(now.getFullYear()).padStart(4, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function interpolate(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (match: string, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function triggerDownload(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function priorityLabel(priority: Priority, ui: Record<string, string>): string {
  switch (priority) {
    case 'urgent':
      return ui.priorityUrgent;
    case 'high':
      return ui.priorityHigh;
    case 'medium':
      return ui.priorityMedium;
    case 'low':
      return ui.priorityLow;
  }
}

function templateLabel(id: TemplateId, ui: Record<string, string>): string {
  switch (id) {
    case 'product-launch':
      return ui.templateProductLaunch;
    case 'personal-weekly':
      return ui.templatePersonalWeekly;
    case 'content-pipeline':
      return ui.templateContentPipeline;
  }
}

function sortLabel(mode: SortMode, ui: Record<string, string>): string {
  switch (mode) {
    case 'manual':
      return ui.sortManual;
    case 'priority':
      return ui.sortPriority;
    case 'dueDate':
      return ui.sortDueDate;
  }
}

function formatError(
  error: KanbanError,
  ui: Record<string, string>,
  lang: AppProps['lang'],
): string {
  const limit = error.limit !== undefined ? formatNumber(lang, error.limit) : '';
  switch (error.code) {
    case 'boardTitleEmpty':
      return ui.errorBoardTitleEmpty;
    case 'boardTitleTooLong':
      return interpolate(ui.errorBoardTitleTooLong, { limit });
    case 'columnTitleEmpty':
      return ui.errorColumnTitleEmpty;
    case 'columnTitleTooLong':
      return interpolate(ui.errorColumnTitleTooLong, { limit });
    case 'tooManyColumns':
      return interpolate(ui.errorTooManyColumns, { limit });
    case 'minOneColumn':
      return ui.errorMinOneColumn;
    case 'columnNotFound':
      return ui.errorColumnNotFound;
    case 'invalidWipLimit':
      return interpolate(ui.errorInvalidWipLimit, { limit: error.limit ?? MAX_WIP_LIMIT });
    case 'cardTitleEmpty':
      return ui.errorCardTitleEmpty;
    case 'cardTitleTooLong':
      return interpolate(ui.errorCardTitleTooLong, { limit });
    case 'descriptionTooLong':
      return interpolate(ui.errorDescriptionTooLong, { limit });
    case 'tooManyCards':
      return interpolate(ui.errorTooManyCards, { limit });
    case 'cardNotFound':
      return ui.errorCardNotFound;
    case 'invalidPriority':
      return ui.errorInvalidPriority;
    case 'invalidEstimate':
      return ui.errorInvalidEstimate;
    case 'invalidDueDate':
      return ui.errorInvalidDueDate;
    case 'tooManyTags':
      return interpolate(ui.errorTooManyTags, { limit });
    case 'tagTooLong':
      return interpolate(ui.errorTagTooLong, { limit });
    case 'tooManyChecklistItems':
      return interpolate(ui.errorTooManyChecklistItems, { limit });
    case 'checklistTextTooLong':
      return interpolate(ui.errorChecklistTextTooLong, { limit });
    case 'importTooLarge':
      return interpolate(ui.errorImportTooLarge, { limit: formatNumber(lang, error.limit ?? MAX_IMPORT_BYTES) });
    case 'importInvalidJson':
      return ui.errorImportInvalidJson;
    case 'importInvalidSchema':
      return ui.errorImportInvalidSchema;
    case 'importUnsupportedVersion':
      return ui.errorImportUnsupportedVersion;
    case 'importInvalidData':
      return ui.errorImportInvalidData;
  }
}

function truncateSvgLabel(label: string, maxLen: number): string {
  return label.length > maxLen ? `${label.slice(0, maxLen - 1)}…` : label;
}

function BoardFlowSvg({
  board,
  todayIso,
  ui,
  lang,
}: {
  board: KanbanBoard;
  todayIso: string;
  ui: Record<string, string>;
  lang: AppProps['lang'];
}) {
  const metrics = useMemo(() => computeBoardMetrics(board, todayIso), [board, todayIso]);
  const width = 680;
  const height = 196;
  const leftPlotX = 16;
  const leftPlotW = 392;
  const barTop = 38;
  const barMaxH = 104;
  const barBottom = barTop + barMaxH;

  const colCount = Math.max(metrics.columnStats.length, 1);
  const maxColValue = Math.max(
    1,
    ...metrics.columnStats.map((c) => Math.max(c.count, c.wipLimit ?? 0)),
  );
  const slotW = leftPlotW / colCount;
  const barW = Math.min(48, Math.max(16, slotW - 14));

  const rightX = 442;
  const rightBarX = 522;
  const rightBarMaxW = 112;
  const maxPriority = Math.max(
    1,
    metrics.priorityCounts.urgent,
    metrics.priorityCounts.high,
    metrics.priorityCounts.medium,
    metrics.priorityCounts.low,
  );

  const ariaLabel = interpolate(ui.chartAriaLabel, {
    total: formatNumber(lang, metrics.totalCards),
    columns: formatNumber(lang, metrics.columnStats.length),
  });

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        maxWidth: '100%',
      }}
    >
      <rect
        x={1}
        y={1}
        width={width - 2}
        height={height - 2}
        rx={10}
        fill="var(--surface-2, #f8fafc)"
        stroke="var(--line, #e2e8f0)"
      />
      <text
        x={leftPlotX}
        y={22}
        fontSize={12}
        fontWeight={600}
        fill="var(--ink, #0f172a)"
      >
        {ui.chartFlowTitle}
      </text>
      <line
        x1={leftPlotX}
        y1={barBottom}
        x2={leftPlotX + leftPlotW}
        y2={barBottom}
        stroke="var(--line, #cbd5e1)"
        strokeWidth={1}
      />

      {metrics.columnStats.map((col, idx) => {
        const cx = leftPlotX + idx * slotW + slotW / 2;
        const bx = cx - barW / 2;
        const bh = (col.count / maxColValue) * barMaxH;
        const by = barBottom - bh;
        const fill = col.overWip
          ? '#dc2626'
          : col.isDone
            ? '#059669'
            : col.wipLimit !== null && col.count === col.wipLimit
              ? '#d97706'
              : '#2563eb';
        const wipY =
          col.wipLimit !== null
            ? barBottom - (col.wipLimit / maxColValue) * barMaxH
            : null;
        return (
          <g key={col.id}>
            <rect
              x={bx}
              y={by}
              width={barW}
              height={Math.max(bh, col.count > 0 ? 4 : 0)}
              rx={5}
              fill={fill}
              opacity={0.9}
            />
            {wipY !== null && (
              <line
                x1={bx - 4}
                y1={wipY}
                x2={bx + barW + 4}
                y2={wipY}
                stroke={col.overWip ? '#991b1b' : '#b45309'}
                strokeWidth={1.5}
                strokeDasharray="4 2"
              />
            )}
            <text
              x={cx}
              y={Math.max(barTop - 4, by - 5)}
              textAnchor="middle"
              fontSize={11}
              fontWeight={600}
              fill="var(--ink, #0f172a)"
            >
              {formatNumber(lang, col.count)}
            </text>
            <text
              x={cx}
              y={barBottom + 16}
              textAnchor="middle"
              fontSize={10}
              fill="var(--muted, #475569)"
            >
              {truncateSvgLabel(col.title, colCount > 5 ? 9 : 13)}
            </text>
            {col.wipLimit !== null && (
              <text
                x={cx}
                y={barBottom + 30}
                textAnchor="middle"
                fontSize={9}
                fill={col.overWip ? '#dc2626' : 'var(--muted, #64748b)'}
              >
                {interpolate(ui.chartWipCapLabel, {
                  limit: formatNumber(lang, col.wipLimit),
                })}
              </text>
            )}
          </g>
        );
      })}

      <line
        x1={424}
        y1={16}
        x2={424}
        y2={height - 16}
        stroke="var(--line, #e2e8f0)"
        strokeWidth={1}
      />

      <text
        x={rightX}
        y={22}
        fontSize={12}
        fontWeight={600}
        fill="var(--ink, #0f172a)"
      >
        {ui.chartPriorityTitle}
      </text>

      {(['urgent', 'high', 'medium', 'low'] as const).map((prio, idx) => {
        const y = 48 + idx * 32;
        const count = metrics.priorityCounts[prio];
        const barLen = (count / maxPriority) * rightBarMaxW;
        return (
          <g key={prio}>
            <text
              x={rightX}
              y={y + 12}
              fontSize={11}
              fill="var(--muted, #334155)"
            >
              {priorityLabel(prio, ui)}
            </text>
            <rect
              x={rightBarX}
              y={y + 2}
              width={rightBarMaxW}
              height={12}
              rx={6}
              fill="var(--line, #e2e8f0)"
            />
            {count > 0 && (
              <rect
                x={rightBarX}
                y={y + 2}
                width={Math.max(8, barLen)}
                height={12}
                rx={6}
                fill={PRIORITY_COLORS[prio]}
              />
            )}
            <text
              x={rightBarX + rightBarMaxW + 8}
              y={y + 12}
              fontSize={11}
              fontWeight={600}
              fill="var(--ink, #0f172a)"
            >
              {formatNumber(lang, count)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const todayIso = useMemo(() => getTodayIso(), []);
  const [history, setHistory] = useState<BoardHistory>(() =>
    createHistory(createBoardFromTemplate('product-launch', todayIso)),
  );
  const board = history.present;

  const [selectedTemplate, setSelectedTemplate] =
    useState<TemplateId>('product-launch');
  const [titleDraft, setTitleDraft] = useState<string>(board.title);
  const [filter, setFilter] = useState<BoardFilter>(() => createDefaultFilter());
  const [showColumnManager, setShowColumnManager] = useState<boolean>(false);

  const [newColTitle, setNewColTitle] = useState<string>('');
  const [newColWip, setNewColWip] = useState<string>('');
  const [newColDone, setNewColDone] = useState<boolean>(false);

  const [quickAddByCol, setQuickAddByCol] = useState<Record<string, string>>({});
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
  const [dropColId, setDropColId] = useState<string | null>(null);

  const [cardDraft, setCardDraft] = useState<CardDraft | null>(null);
  const [newSubtaskText, setNewSubtaskText] = useState<string>('');

  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setTitleDraft(board.title);
  }, [board.title]);

  useEffect(() => {
    if (!cardDraft) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCardDraft(null);
        setNewSubtaskText('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cardDraft]);

  const metrics = useMemo(
    () => computeBoardMetrics(board, todayIso),
    [board, todayIso],
  );
  const allTags = useMemo(() => collectAllTags(board), [board]);
  const matchingCount = useMemo(
    () => countMatchingCards(board, filter, todayIso),
    [board, filter, todayIso],
  );
  const markdownPreview = useMemo(
    () => exportBoardMarkdown(board, todayIso),
    [board, todayIso],
  );

  function notifySuccess(msg: string): void {
    setErrorMessage('');
    setStatusMessage(msg);
  }

  function notifyError(err: KanbanError): void {
    setStatusMessage('');
    setErrorMessage(formatError(err, ui, lang));
  }

  function commitResult(
    nextBoard: KanbanBoard,
    message: string,
  ): void {
    setHistory((prev) => commitBoard(prev, nextBoard));
    notifySuccess(message);
  }

  function handleBoardTitleCommit(): void {
    if (titleDraft.trim() === board.title) return;
    const res = renameBoard(board, titleDraft, todayIso);
    if (!res.ok) {
      notifyError(res.error);
      setTitleDraft(board.title);
      return;
    }
    setHistory((prev) => commitBoard(prev, res.value));
  }

  function handleLoadTemplate(): void {
    const next = createBoardFromTemplate(selectedTemplate, todayIso);
    setFilter(createDefaultFilter());
    commitResult(
      next,
      interpolate(ui.statusTemplateLoaded, {
        name: templateLabel(selectedTemplate, ui),
      }),
    );
  }

  function handleCreateBlank(): void {
    const next = createEmptyBoard(ui.blankBoardButton, todayIso);
    setFilter(createDefaultFilter());
    commitResult(next, ui.statusBlankCreated);
  }

  function handleUndo(): void {
    if (!canUndo(history)) return;
    setHistory((prev) => undoBoard(prev));
    notifySuccess(ui.statusUndone);
  }

  function handleRedo(): void {
    if (!canRedo(history)) return;
    setHistory((prev) => redoBoard(prev));
    notifySuccess(ui.statusRedone);
  }

  function handleExportJson(): void {
    const filename = buildExportFilename(board.title, 'json');
    triggerDownload(exportBoardJson(board), filename, 'application/json');
    notifySuccess(interpolate(ui.statusExported, { filename }));
  }

  function handleExportMd(): void {
    const filename = buildExportFilename(board.title, 'md');
    triggerDownload(exportBoardMarkdown(board, todayIso), filename, 'text/markdown');
    notifySuccess(interpolate(ui.statusExported, { filename }));
  }

  function handleExportCsv(): void {
    const filename = buildExportFilename(board.title, 'csv');
    triggerDownload(exportBoardCsv(board, todayIso), filename, 'text/csv');
    notifySuccess(interpolate(ui.statusExported, { filename }));
  }

  async function handleImportJson(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      notifyError({ code: 'importTooLarge', limit: MAX_IMPORT_BYTES });
      return;
    }
    try {
      const text = await file.text();
      const res = importBoardJson(text);
      if (!res.ok) {
        notifyError(res.error);
        return;
      }
      setFilter(createDefaultFilter());
      commitResult(
        res.value,
        interpolate(ui.statusImported, {
          name: res.value.title,
          count: formatNumber(lang, res.value.cards.length),
        }),
      );
    } catch {
      notifyError({ code: 'importInvalidJson' });
    }
  }

  function handleAddColumn(event: FormEvent): void {
    event.preventDefault();
    const trimmedWip = newColWip.trim();
    let parsedWip: number | null = null;
    if (trimmedWip !== '') {
      const num = Number(trimmedWip);
      if (!Number.isInteger(num) || num < 1 || num > MAX_WIP_LIMIT) {
        notifyError({ code: 'invalidWipLimit', limit: MAX_WIP_LIMIT });
        return;
      }
      parsedWip = num;
    }
    const res = addColumn(board, newColTitle, parsedWip, newColDone, todayIso);
    if (!res.ok) {
      notifyError(res.error);
      return;
    }
    setNewColTitle('');
    setNewColWip('');
    setNewColDone(false);
    commitResult(
      res.value,
      interpolate(ui.statusColumnAdded, { name: newColTitle.trim() }),
    );
  }

  function handleUpdateColumnTitle(col: KanbanColumn, value: string): void {
    if (value.trim() === col.title) return;
    const res = updateColumn(board, col.id, { title: value }, todayIso);
    if (!res.ok) {
      notifyError(res.error);
      return;
    }
    commitResult(res.value, ui.statusColumnUpdated);
  }

  function handleUpdateColumnWip(col: KanbanColumn, rawValue: string): void {
    const trimmed = rawValue.trim();
    let parsed: number | null = null;
    if (trimmed !== '') {
      const num = Number(trimmed);
      if (!Number.isInteger(num) || num < 1 || num > MAX_WIP_LIMIT) {
        notifyError({ code: 'invalidWipLimit', limit: MAX_WIP_LIMIT });
        return;
      }
      parsed = num;
    }
    if (parsed === col.wipLimit) return;
    const res = updateColumn(board, col.id, { wipLimit: parsed }, todayIso);
    if (!res.ok) {
      notifyError(res.error);
      return;
    }
    commitResult(res.value, ui.statusColumnUpdated);
  }

  function handleToggleColumnDone(col: KanbanColumn): void {
    const res = updateColumn(board, col.id, { isDone: !col.isDone }, todayIso);
    if (!res.ok) {
      notifyError(res.error);
      return;
    }
    commitResult(res.value, ui.statusColumnUpdated);
  }

  function handleMoveColumn(colId: string, dir: 'left' | 'right'): void {
    const res = moveColumn(board, colId, dir, todayIso);
    if (!res.ok) {
      notifyError(res.error);
      return;
    }
    setHistory((prev) => commitBoard(prev, res.value));
  }

  function handleDeleteColumn(colId: string): void {
    const res = deleteColumn(board, colId, undefined, todayIso);
    if (!res.ok) {
      notifyError(res.error);
      return;
    }
    commitResult(res.value, ui.statusColumnDeleted);
  }

  function openNewCardModal(columnId?: string): void {
    const fallbackCol = columnId ?? board.columns[0]?.id ?? '';
    setNewSubtaskText('');
    setCardDraft({
      id: null,
      columnId: fallbackCol,
      title: '',
      description: '',
      priority: 'medium',
      estimate: '',
      dueDate: '',
      tagsText: '',
      checklist: [],
    });
  }

  function openEditCardModal(card: KanbanCard): void {
    setNewSubtaskText('');
    setCardDraft({
      id: card.id,
      columnId: card.columnId,
      title: card.title,
      description: card.description,
      priority: card.priority,
      estimate: card.estimate !== null ? String(card.estimate) : '',
      dueDate: card.dueDate,
      tagsText: formatTags(card.tags),
      checklist: card.checklist.map((item) => ({ ...item })),
    });
  }

  function handleSaveCardDraft(event: FormEvent): void {
    event.preventDefault();
    if (!cardDraft) return;
    const estimateValue: EstimatePoint | null =
      cardDraft.estimate === ''
        ? null
        : isEstimatePoint(Number(cardDraft.estimate))
          ? (Number(cardDraft.estimate) as EstimatePoint)
          : null;
    if (cardDraft.estimate !== '' && estimateValue === null) {
      notifyError({ code: 'invalidEstimate' });
      return;
    }

    const tags = parseTags(cardDraft.tagsText);
    const payload = {
      columnId: cardDraft.columnId,
      title: cardDraft.title,
      description: cardDraft.description,
      priority: cardDraft.priority,
      estimate: estimateValue,
      dueDate: cardDraft.dueDate,
      tags,
      checklist: cardDraft.checklist,
    };

    if (cardDraft.id === null) {
      const res = createCard(board, payload, todayIso);
      if (!res.ok) {
        notifyError(res.error);
        return;
      }
      const colName =
        board.columns.find((c) => c.id === payload.columnId)?.title ?? '';
      setCardDraft(null);
      commitResult(
        res.value,
        interpolate(ui.statusCardAdded, { column: colName }),
      );
    } else {
      const res = updateCard(board, cardDraft.id, payload, todayIso);
      if (!res.ok) {
        notifyError(res.error);
        return;
      }
      setCardDraft(null);
      commitResult(res.value, ui.statusCardSaved);
    }
  }

  function handleDeleteCard(cardId: string): void {
    const res = deleteCard(board, cardId, todayIso);
    if (!res.ok) {
      notifyError(res.error);
      return;
    }
    if (cardDraft?.id === cardId) setCardDraft(null);
    commitResult(res.value, ui.statusCardDeleted);
  }

  function handleQuickAddCard(col: KanbanColumn, event: FormEvent): void {
    event.preventDefault();
    const raw = (quickAddByCol[col.id] ?? '').trim();
    if (!raw) return;
    const res = createCard(board, { columnId: col.id, title: raw }, todayIso);
    if (!res.ok) {
      notifyError(res.error);
      return;
    }
    setQuickAddByCol((prev) => ({ ...prev, [col.id]: '' }));
    commitResult(res.value, interpolate(ui.statusCardAdded, { column: col.title }));
  }

  function handleMoveCardOffset(
    cardId: string,
    dir: 'left' | 'right' | 'up' | 'down',
  ): void {
    const res = moveCardByOffset(board, cardId, dir, todayIso);
    if (!res.ok) {
      notifyError(res.error);
      return;
    }
    setHistory((prev) => commitBoard(prev, res.value));
  }

  function handleCardDragStart(event: DragEvent<HTMLElement>, cardId: string): void {
    setDraggingCardId(cardId);
    try {
      event.dataTransfer.setData('text/plain', cardId);
      event.dataTransfer.effectAllowed = 'move';
    } catch {
      // ignore sandboxed drag restrictions
    }
  }

  function handleColumnDragOver(event: DragEvent<HTMLElement>, colId: string): void {
    event.preventDefault();
    if (dropColId !== colId) setDropColId(colId);
  }

  function handleColumnDrop(event: DragEvent<HTMLElement>, targetColId: string): void {
    event.preventDefault();
    let cardId = draggingCardId;
    if (!cardId) {
      try {
        cardId = event.dataTransfer.getData('text/plain') || null;
      } catch {
        cardId = null;
      }
    }
    setDraggingCardId(null);
    setDropColId(null);
    if (!cardId) return;
    const res = moveCard(board, cardId, targetColId, undefined, todayIso);
    if (!res.ok) {
      notifyError(res.error);
      return;
    }
    setHistory((prev) => commitBoard(prev, res.value));
  }

  function handleAddSubtask(): void {
    if (!cardDraft) return;
    const text = newSubtaskText.trim();
    if (!text) return;
    if (cardDraft.checklist.length >= MAX_CHECKLIST_ITEMS) {
      notifyError({ code: 'tooManyChecklistItems', limit: MAX_CHECKLIST_ITEMS });
      return;
    }
    if (text.length > MAX_CHECKLIST_TEXT_LENGTH) {
      notifyError({
        code: 'checklistTextTooLong',
        limit: MAX_CHECKLIST_TEXT_LENGTH,
      });
      return;
    }
    setCardDraft({
      ...cardDraft,
      checklist: [
        ...cardDraft.checklist,
        { id: makeId('chk'), text, done: false },
      ],
    });
    setNewSubtaskText('');
  }

  function handleSubtaskKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleAddSubtask();
    }
  }

  const hasActiveFilter =
    filter.query.trim() !== '' ||
    filter.priority !== 'all' ||
    filter.tag !== '' ||
    filter.overdueOnly ||
    filter.sort !== 'manual';

  return (
    <div className="stack" style={{ gap: '1rem' }}>
      {/* Privacy & Workspace Banner */}
      <div
        className="panel"
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '0.625rem',
          padding: '0.75rem 1rem',
        }}
      >
        <IconInfoCircle
          size={18}
          aria-hidden
          style={{ flexShrink: 0, marginTop: '2px' }}
        />
        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyNote}
        </p>
      </div>

      {/* Top Controls & Backup Toolbar */}
      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <div
          className="pair"
          style={{ alignItems: 'flex-end', gap: '0.75rem' }}
        >
          <label style={{ flex: '1 1 220px' }}>
            {ui.boardTitleLabel}
            <input
              type="text"
              value={titleDraft}
              maxLength={MAX_BOARD_TITLE_LENGTH}
              placeholder={ui.boardTitlePlaceholder}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={handleBoardTitleCommit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                }
              }}
            />
          </label>
          <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <label style={{ minWidth: '170px', flex: '1 1 170px' }}>
              {ui.templateLabel}
              <select
                value={selectedTemplate}
                onChange={(e) => {
                  const val = e.target.value;
                  if (isTemplateId(val)) setSelectedTemplate(val);
                }}
              >
                {TEMPLATE_IDS.map((tpl) => (
                  <option key={tpl} value={tpl}>
                    {templateLabel(tpl, ui)}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="btn" onClick={handleLoadTemplate}>
              <IconRefresh size={16} aria-hidden />
              {ui.loadTemplateButton}
            </button>
            <button type="button" className="btn" onClick={handleCreateBlank}>
              <IconPlus size={16} aria-hidden />
              {ui.blankBoardButton}
            </button>
          </div>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn primary"
            onClick={() => openNewCardModal()}
          >
            <IconPlus size={16} aria-hidden />
            {ui.addCardButton}
          </button>
          <button
            type="button"
            className="btn"
            disabled={!canUndo(history)}
            onClick={handleUndo}
          >
            <IconArrowBackUp size={16} aria-hidden />
            {ui.undoButton}
          </button>
          <button
            type="button"
            className="btn"
            disabled={!canRedo(history)}
            onClick={handleRedo}
          >
            <IconArrowRight size={16} aria-hidden />
            {ui.redoButton}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setShowColumnManager((prev) => !prev)}
          >
            <IconLayoutColumns size={16} aria-hidden />
            {showColumnManager ? ui.hideColumnsButton : ui.manageColumnsButton}
          </button>
          <button type="button" className="btn" onClick={handleExportJson}>
            <IconDownload size={16} aria-hidden />
            {ui.exportJsonButton}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <IconUpload size={16} aria-hidden />
            {ui.importJsonButton}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJson}
            style={{ display: 'none' }}
          />
          <button type="button" className="btn" onClick={handleExportMd}>
            <IconDownload size={16} aria-hidden />
            {ui.exportMdButton}
          </button>
          <button type="button" className="btn" onClick={handleExportCsv}>
            <IconDownload size={16} aria-hidden />
            {ui.exportCsvButton}
          </button>
          <Copy text={markdownPreview} common={common}>
            {ui.copyMdButton}
          </Copy>
        </div>
      </section>

      {/* Alerts / Status */}
      {errorMessage && (
        <div
          role="alert"
          className="panel row"
          style={{
            borderColor: '#dc2626',
            color: '#991b1b',
            backgroundColor: '#fef2f2',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.65rem 1rem',
          }}
        >
          <span className="row" style={{ gap: '0.5rem', alignItems: 'center' }}>
            <IconAlertTriangle size={18} aria-hidden />
            {errorMessage}
          </span>
          <button
            type="button"
            className="btn"
            aria-label={ui.closeButton}
            onClick={() => setErrorMessage('')}
            style={{ padding: '0.25rem 0.45rem' }}
          >
            <IconX size={16} aria-hidden />
          </button>
        </div>
      )}

      {statusMessage && !errorMessage && (
        <div
          role="status"
          aria-live="polite"
          className="panel row"
          style={{
            borderColor: '#059669',
            color: '#065f46',
            backgroundColor: '#ecfdf5',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.65rem 1rem',
          }}
        >
          <span className="row" style={{ gap: '0.5rem', alignItems: 'center' }}>
            <IconCheck size={18} aria-hidden />
            {statusMessage}
          </span>
          <button
            type="button"
            className="btn"
            aria-label={ui.closeButton}
            onClick={() => setStatusMessage('')}
            style={{ padding: '0.25rem 0.45rem' }}
          >
            <IconX size={16} aria-hidden />
          </button>
        </div>
      )}

      {/* Live Metrics Strip */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(128px, 1fr))',
          gap: '0.6rem',
        }}
      >
        <div className="stat panel" style={{ padding: '0.7rem 0.85rem' }}>
          <span className="meta">{ui.statTotalCards}</span>
          <strong>{formatNumber(lang, metrics.totalCards)}</strong>
        </div>
        <div className="stat panel" style={{ padding: '0.7rem 0.85rem' }}>
          <span className="meta">{ui.statCompletion}</span>
          <strong>{formatPercent(lang, metrics.completionRate)}</strong>
        </div>
        <div className="stat panel" style={{ padding: '0.7rem 0.85rem' }}>
          <span className="meta">{ui.statOverdue}</span>
          <strong style={{ color: metrics.overdueCount > 0 ? '#dc2626' : undefined }}>
            {formatNumber(lang, metrics.overdueCount)}
          </strong>
        </div>
        <div className="stat panel" style={{ padding: '0.7rem 0.85rem' }}>
          <span className="meta">{ui.statPoints}</span>
          <strong>
            {formatNumber(lang, metrics.donePoints)} / {formatNumber(lang, metrics.totalPoints)}
          </strong>
        </div>
        <div className="stat panel" style={{ padding: '0.7rem 0.85rem' }}>
          <span className="meta">{ui.statWipAlerts}</span>
          <strong style={{ color: metrics.wipAlertCount > 0 ? '#dc2626' : undefined }}>
            {formatNumber(lang, metrics.wipAlertCount)}
          </strong>
        </div>
        <div className="stat panel" style={{ padding: '0.7rem 0.85rem' }}>
          <span className="meta">{ui.statSubtasks}</span>
          <strong>
            {formatNumber(lang, metrics.checklistDone)} / {formatNumber(lang, metrics.checklistTotal)}
          </strong>
        </div>
      </section>

      {/* Collapsible Column Manager */}
      {showColumnManager && (
        <section className="panel stack" style={{ gap: '0.75rem' }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <strong className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
              <IconAdjustments size={17} aria-hidden />
              {ui.columnManagerTitle}
            </strong>
            <button
              type="button"
              className="btn"
              onClick={() => setShowColumnManager(false)}
            >
              <IconX size={15} aria-hidden />
              {ui.closeButton}
            </button>
          </div>

          <div className="stack" style={{ gap: '0.5rem' }}>
            {board.columns.map((col, idx) => (
              <div
                key={col.id}
                className="row"
                style={{
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  padding: '0.5rem',
                  border: '1px solid var(--line, #e2e8f0)',
                  borderRadius: '8px',
                }}
              >
                <input
                  type="text"
                  defaultValue={col.title}
                  key={`${col.id}-${col.title}`}
                  maxLength={MAX_COLUMN_TITLE_LENGTH}
                  aria-label={ui.columnNameLabel}
                  onBlur={(e) => handleUpdateColumnTitle(col, e.target.value)}
                  style={{ flex: '1 1 160px', minWidth: '120px' }}
                />
                <input
                  type="number"
                  min={1}
                  max={MAX_WIP_LIMIT}
                  defaultValue={col.wipLimit ?? ''}
                  key={`${col.id}-wip-${col.wipLimit ?? 'none'}`}
                  placeholder={ui.wipLimitPlaceholder}
                  aria-label={ui.wipLimitLabel}
                  onBlur={(e) => handleUpdateColumnWip(col, e.target.value)}
                  style={{ width: '110px' }}
                />
                <label className="row" style={{ gap: '0.35rem', alignItems: 'center', margin: 0 }}>
                  <input
                    type="checkbox"
                    checked={col.isDone}
                    onChange={() => handleToggleColumnDone(col)}
                  />
                  <span className="meta">{ui.doneColumnLabel}</span>
                </label>
                <div className="row" style={{ gap: '0.25rem' }}>
                  <button
                    type="button"
                    className="btn"
                    disabled={idx === 0}
                    aria-label={interpolate(ui.moveColumnLeftAria, { name: col.title })}
                    onClick={() => handleMoveColumn(col.id, 'left')}
                    style={{ padding: '0.3rem 0.45rem' }}
                  >
                    <IconArrowLeft size={15} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={idx === board.columns.length - 1}
                    aria-label={interpolate(ui.moveColumnRightAria, { name: col.title })}
                    onClick={() => handleMoveColumn(col.id, 'right')}
                    style={{ padding: '0.3rem 0.45rem' }}
                  >
                    <IconArrowRight size={15} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={board.columns.length <= 1}
                    aria-label={interpolate(ui.deleteColumnAria, { name: col.title })}
                    onClick={() => handleDeleteColumn(col.id)}
                    style={{ padding: '0.3rem 0.45rem' }}
                  >
                    <IconTrash size={15} aria-hidden />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddColumn}
            className="row"
            style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'flex-end' }}
          >
            <label style={{ flex: '1 1 180px' }}>
              {ui.columnNameLabel}
              <input
                type="text"
                value={newColTitle}
                maxLength={MAX_COLUMN_TITLE_LENGTH}
                placeholder={ui.columnNamePlaceholder}
                onChange={(e) => setNewColTitle(e.target.value)}
              />
            </label>
            <label style={{ width: '130px' }}>
              {ui.wipLimitLabel}
              <input
                type="number"
                min={1}
                max={MAX_WIP_LIMIT}
                value={newColWip}
                placeholder={ui.wipLimitPlaceholder}
                onChange={(e) => setNewColWip(e.target.value)}
              />
            </label>
            <label
              className="row"
              style={{ gap: '0.35rem', alignItems: 'center', marginBottom: '0.45rem' }}
            >
              <input
                type="checkbox"
                checked={newColDone}
                onChange={(e) => setNewColDone(e.target.checked)}
              />
              <span className="meta">{ui.doneColumnLabel}</span>
            </label>
            <button type="submit" className="btn primary">
              <IconPlus size={16} aria-hidden />
              {ui.addColumnButton}
            </button>
          </form>
        </section>
      )}

      {/* Search, Filter & Sort Toolbar */}
      <section className="panel stack" style={{ gap: '0.65rem' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '0.6rem',
            alignItems: 'end',
          }}
        >
          <label style={{ gridColumn: 'span 1' }}>
            {ui.filterSearchLabel}
            <input
              type="search"
              value={filter.query}
              placeholder={ui.filterSearchPlaceholder}
              onChange={(e) =>
                setFilter((prev) => ({ ...prev, query: e.target.value }))
              }
            />
          </label>
          <label>
            {ui.filterPriorityLabel}
            <select
              value={filter.priority}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'all' || isPriority(val)) {
                  setFilter((prev) => ({ ...prev, priority: val }));
                }
              }}
            >
              <option value="all">{ui.allPriorities}</option>
              {PRIORITIES.map((prio) => (
                <option key={prio} value={prio}>
                  {priorityLabel(prio, ui)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {ui.filterTagLabel}
            <select
              value={filter.tag}
              onChange={(e) =>
                setFilter((prev) => ({ ...prev, tag: e.target.value }))
              }
            >
              <option value="">{ui.allTags}</option>
              {allTags.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          </label>
          <label>
            {ui.filterSortLabel}
            <select
              value={filter.sort}
              onChange={(e) => {
                const val = e.target.value;
                if (isSortMode(val)) {
                  setFilter((prev) => ({ ...prev, sort: val }));
                }
              }}
            >
              {SORT_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {sortLabel(mode, ui)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div
          className="row"
          style={{
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          <div className="row" style={{ gap: '0.85rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <label className="row" style={{ gap: '0.35rem', alignItems: 'center', margin: 0 }}>
              <input
                type="checkbox"
                checked={filter.overdueOnly}
                onChange={(e) =>
                  setFilter((prev) => ({ ...prev, overdueOnly: e.target.checked }))
                }
              />
              <span className="meta">{ui.filterOverdueLabel}</span>
            </label>
            {hasActiveFilter && (
              <button
                type="button"
                className="btn"
                onClick={() => setFilter(createDefaultFilter())}
                style={{ padding: '0.25rem 0.6rem', fontSize: '0.85rem' }}
              >
                <IconX size={14} aria-hidden />
                {ui.clearFiltersButton}
              </button>
            )}
          </div>
          <span className="meta">
            {interpolate(ui.matchingCountText, {
              shown: formatNumber(lang, matchingCount),
              total: formatNumber(lang, metrics.totalCards),
            })}{' '}
            · {ui.dragHintText}
          </span>
        </div>
      </section>

      {/* Kanban Columns Board */}
      <section
        style={{
          overflowX: 'auto',
          WebkitOverflowScrolling: 'touch',
          paddingBottom: '0.5rem',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridAutoFlow: 'column',
            gridAutoColumns: 'minmax(262px, 1fr)',
            gap: '0.75rem',
            alignItems: 'start',
          }}
        >
          {board.columns.map((col, colIndex) => {
            const totalInCol = board.cards.filter((c) => c.columnId === col.id).length;
            const visibleCards = filterAndSortColumnCards(board, col.id, filter, todayIso);
            const overWip = col.wipLimit !== null && totalInCol > col.wipLimit;
            const atLimit = col.wipLimit !== null && totalInCol === col.wipLimit;
            const isDropActive = dropColId === col.id;

            return (
              <div
                key={col.id}
                onDragOver={(e) => handleColumnDragOver(e, col.id)}
                onDragLeave={() => {
                  if (dropColId === col.id) setDropColId(null);
                }}
                onDrop={(e) => handleColumnDrop(e, col.id)}
                className="panel stack"
                style={{
                  gap: '0.6rem',
                  padding: '0.75rem',
                  borderColor: isDropActive
                    ? '#2563eb'
                    : overWip
                      ? '#dc2626'
                      : atLimit
                        ? '#d97706'
                        : undefined,
                  borderStyle: isDropActive ? 'dashed' : 'solid',
                  borderWidth: isDropActive || overWip ? '2px' : '1px',
                  minHeight: '220px',
                }}
              >
                <div
                  className="row"
                  style={{
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.35rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <div className="row" style={{ gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.95rem' }}>{col.title}</strong>
                    <span
                      className="meta"
                      style={{
                        padding: '0.1rem 0.45rem',
                        borderRadius: '999px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        backgroundColor: overWip
                          ? '#fee2e2'
                          : atLimit
                            ? '#fef3c7'
                            : 'var(--surface-2, #f1f5f9)',
                        color: overWip
                          ? '#991b1b'
                          : atLimit
                            ? '#92400e'
                            : 'var(--muted, #475569)',
                      }}
                    >
                      {col.wipLimit !== null
                        ? interpolate(ui.wipBadgeText, {
                            count: formatNumber(lang, totalInCol),
                            limit: formatNumber(lang, col.wipLimit),
                          })
                        : formatNumber(lang, totalInCol)}
                    </span>
                    {col.isDone && (
                      <span
                        style={{
                          padding: '0.1rem 0.4rem',
                          borderRadius: '999px',
                          fontSize: '0.7rem',
                          fontWeight: 600,
                          backgroundColor: '#d1fae5',
                          color: '#065f46',
                        }}
                      >
                        {ui.doneBadge}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn"
                    aria-label={ui.addCardButton}
                    onClick={() => openNewCardModal(col.id)}
                    style={{ padding: '0.2rem 0.4rem' }}
                  >
                    <IconPlus size={15} aria-hidden />
                  </button>
                </div>

                {overWip && (
                  <div
                    role="status"
                    className="row"
                    style={{
                      gap: '0.35rem',
                      alignItems: 'center',
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      color: '#991b1b',
                      backgroundColor: '#fef2f2',
                      border: '1px solid #fecaca',
                      borderRadius: '6px',
                      padding: '0.3rem 0.5rem',
                    }}
                  >
                    <IconAlertTriangle size={14} aria-hidden />
                    {interpolate(ui.wipOverWarning, {
                      count: formatNumber(lang, totalInCol),
                      limit: formatNumber(lang, col.wipLimit ?? 0),
                    })}
                  </div>
                )}

                {atLimit && !overWip && (
                  <div
                    style={{
                      fontSize: '0.75rem',
                      color: '#92400e',
                      backgroundColor: '#fffbeb',
                      border: '1px solid #fde68a',
                      borderRadius: '6px',
                      padding: '0.22rem 0.5rem',
                    }}
                  >
                    {interpolate(ui.wipAtLimitNote, {
                      count: formatNumber(lang, totalInCol),
                      limit: formatNumber(lang, col.wipLimit ?? 0),
                    })}
                  </div>
                )}

                {isDropActive && (
                  <div
                    style={{
                      fontSize: '0.78rem',
                      color: '#1d4ed8',
                      textAlign: 'center',
                      border: '1px dashed #60a5fa',
                      borderRadius: '6px',
                      padding: '0.3rem',
                    }}
                  >
                    {ui.dropHereHint}
                  </div>
                )}

                <div className="stack" style={{ gap: '0.5rem' }}>
                  {visibleCards.length === 0 ? (
                    <p
                      className="meta"
                      style={{
                        margin: 0,
                        padding: '0.75rem 0.5rem',
                        textAlign: 'center',
                        border: '1px dashed var(--line, #cbd5e1)',
                        borderRadius: '8px',
                      }}
                    >
                      {ui.emptyColumnText}
                    </p>
                  ) : (
                    visibleCards.map((card, cardIdx) => {
                      const overdue = isCardOverdue(card, todayIso, col.isDone);
                      const progress = getChecklistProgress(card);
                      const isDragging = draggingCardId === card.id;
                      return (
                        <article
                          key={card.id}
                          draggable
                          onDragStart={(e) => handleCardDragStart(e, card.id)}
                          onDragEnd={() => {
                            setDraggingCardId(null);
                            setDropColId(null);
                          }}
                          style={{
                            border: `1px solid ${overdue ? '#fca5a5' : 'var(--line, #e2e8f0)'}`,
                            borderInlineStart: `4px solid ${PRIORITY_COLORS[card.priority]}`,
                            borderRadius: '8px',
                            padding: '0.6rem 0.65rem',
                            backgroundColor: 'var(--surface, #ffffff)',
                            opacity: isDragging ? 0.5 : 1,
                            cursor: 'grab',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.4rem',
                          }}
                        >
                          <div
                            className="row"
                            style={{
                              justifyContent: 'space-between',
                              alignItems: 'flex-start',
                              gap: '0.35rem',
                            }}
                          >
                            <strong
                              style={{
                                fontSize: '0.9rem',
                                lineHeight: 1.3,
                                wordBreak: 'break-word',
                              }}
                            >
                              {card.title}
                            </strong>
                          </div>

                          {card.description && (
                            <p
                              className="meta"
                              style={{
                                margin: 0,
                                fontSize: '0.8rem',
                                lineHeight: 1.35,
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                              }}
                            >
                              {card.description}
                            </p>
                          )}

                          <div
                            className="row"
                            style={{
                              gap: '0.3rem',
                              flexWrap: 'wrap',
                              alignItems: 'center',
                              fontSize: '0.72rem',
                            }}
                          >
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.2rem',
                                padding: '0.08rem 0.4rem',
                                borderRadius: '999px',
                                backgroundColor: `${PRIORITY_COLORS[card.priority]}1a`,
                                color: PRIORITY_COLORS[card.priority],
                                fontWeight: 600,
                              }}
                            >
                              <IconFlag size={11} aria-hidden />
                              {priorityLabel(card.priority, ui)}
                            </span>

                            {card.estimate !== null && (
                              <span
                                className="meta"
                                style={{
                                  padding: '0.08rem 0.4rem',
                                  borderRadius: '999px',
                                  border: '1px solid var(--line, #e2e8f0)',
                                  fontWeight: 600,
                                }}
                              >
                                {interpolate(ui.pointsUnit, {
                                  pts: formatNumber(lang, card.estimate),
                                })}
                              </span>
                            )}

                            {card.dueDate && (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.2rem',
                                  padding: '0.08rem 0.4rem',
                                  borderRadius: '999px',
                                  backgroundColor: overdue ? '#fee2e2' : 'var(--surface-2, #f1f5f9)',
                                  color: overdue ? '#991b1b' : 'var(--muted, #475569)',
                                  fontWeight: overdue ? 600 : 500,
                                }}
                              >
                                <IconCalendar size={11} aria-hidden />
                                {card.dueDate}
                                {overdue ? ` · ${ui.overdueBadge}` : ''}
                              </span>
                            )}

                            {progress.total > 0 && (
                              <span
                                className="meta"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.2rem',
                                  padding: '0.08rem 0.4rem',
                                  borderRadius: '999px',
                                  border: '1px solid var(--line, #e2e8f0)',
                                }}
                              >
                                <IconClipboard size={11} aria-hidden />
                                {interpolate(ui.checklistCount, {
                                  done: formatNumber(lang, progress.done),
                                  total: formatNumber(lang, progress.total),
                                })}
                              </span>
                            )}
                          </div>

                          {card.tags.length > 0 && (
                            <div className="row" style={{ gap: '0.25rem', flexWrap: 'wrap' }}>
                              {card.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="meta"
                                  style={{
                                    fontSize: '0.7rem',
                                    padding: '0.05rem 0.35rem',
                                    borderRadius: '4px',
                                    backgroundColor: 'var(--surface-2, #f1f5f9)',
                                  }}
                                >
                                  #{tag}
                                </span>
                              ))}
                            </div>
                          )}

                          <div
                            className="row"
                            style={{
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: '0.25rem',
                              paddingTop: '0.25rem',
                              borderTop: '1px solid var(--line, #f1f5f9)',
                            }}
                          >
                            <div className="row" style={{ gap: '0.18rem' }}>
                              <button
                                type="button"
                                className="btn"
                                disabled={colIndex === 0}
                                aria-label={interpolate(ui.moveCardLeftAria, {
                                  title: card.title,
                                })}
                                onClick={() => handleMoveCardOffset(card.id, 'left')}
                                style={{ padding: '0.18rem 0.32rem' }}
                              >
                                <IconArrowLeft size={13} aria-hidden />
                              </button>
                              <button
                                type="button"
                                className="btn"
                                disabled={colIndex === board.columns.length - 1}
                                aria-label={interpolate(ui.moveCardRightAria, {
                                  title: card.title,
                                })}
                                onClick={() => handleMoveCardOffset(card.id, 'right')}
                                style={{ padding: '0.18rem 0.32rem' }}
                              >
                                <IconArrowRight size={13} aria-hidden />
                              </button>
                              <button
                                type="button"
                                className="btn"
                                disabled={cardIdx === 0 || filter.sort !== 'manual'}
                                aria-label={interpolate(ui.moveCardUpAria, {
                                  title: card.title,
                                })}
                                onClick={() => handleMoveCardOffset(card.id, 'up')}
                                style={{ padding: '0.18rem 0.32rem' }}
                              >
                                <IconArrowUp size={13} aria-hidden />
                              </button>
                              <button
                                type="button"
                                className="btn"
                                disabled={
                                  cardIdx === visibleCards.length - 1 ||
                                  filter.sort !== 'manual'
                                }
                                aria-label={interpolate(ui.moveCardDownAria, {
                                  title: card.title,
                                })}
                                onClick={() => handleMoveCardOffset(card.id, 'down')}
                                style={{ padding: '0.18rem 0.32rem' }}
                              >
                                <IconArrowDown size={13} aria-hidden />
                              </button>
                            </div>
                            <div className="row" style={{ gap: '0.18rem' }}>
                              <button
                                type="button"
                                className="btn"
                                aria-label={interpolate(ui.editCardAria, {
                                  title: card.title,
                                })}
                                onClick={() => openEditCardModal(card)}
                                style={{ padding: '0.18rem 0.32rem' }}
                              >
                                <IconEdit size={13} aria-hidden />
                              </button>
                              <button
                                type="button"
                                className="btn"
                                aria-label={interpolate(ui.deleteCardAria, {
                                  title: card.title,
                                })}
                                onClick={() => handleDeleteCard(card.id)}
                                style={{ padding: '0.18rem 0.32rem' }}
                              >
                                <IconTrash size={13} aria-hidden />
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>

                {/* Inline quick-add form */}
                <form
                  onSubmit={(e) => handleQuickAddCard(col, e)}
                  className="row"
                  style={{ gap: '0.35rem', marginTop: 'auto' }}
                >
                  <input
                    type="text"
                    value={quickAddByCol[col.id] ?? ''}
                    maxLength={MAX_TITLE_LENGTH}
                    placeholder={ui.quickAddPlaceholder}
                    aria-label={ui.quickAddPlaceholder}
                    onChange={(e) =>
                      setQuickAddByCol((prev) => ({
                        ...prev,
                        [col.id]: e.target.value,
                      }))
                    }
                    style={{ flex: 1, minWidth: 0, fontSize: '0.85rem' }}
                  />
                  <button
                    type="submit"
                    className="btn"
                    style={{ padding: '0.3rem 0.55rem', fontSize: '0.82rem' }}
                  >
                    {ui.quickAddButton}
                  </button>
                </form>
              </div>
            );
          })}
        </div>
      </section>

      {/* SVG Column Flow & Priority Breakdown Chart */}
      <section className="panel stack" style={{ gap: '0.6rem' }}>
        <strong style={{ fontSize: '0.95rem' }}>{ui.chartSectionTitle}</strong>
        <BoardFlowSvg board={board} todayIso={todayIso} ui={ui} lang={lang} />
      </section>

      {/* Card Create/Edit Modal */}
      {cardDraft && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            cardDraft.id === null ? ui.modalNewCardTitle : ui.modalEditCardTitle
          }
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setCardDraft(null);
              setNewSubtaskText('');
            }
          }}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            zIndex: 1000,
          }}
        >
          <form
            onSubmit={handleSaveCardDraft}
            className="panel stack"
            style={{
              width: '100%',
              maxWidth: '560px',
              maxHeight: '90vh',
              overflowY: 'auto',
              gap: '0.75rem',
              padding: '1.15rem',
            }}
          >
            <div
              className="row"
              style={{ justifyContent: 'space-between', alignItems: 'center' }}
            >
              <strong style={{ fontSize: '1.05rem' }}>
                {cardDraft.id === null
                  ? ui.modalNewCardTitle
                  : ui.modalEditCardTitle}
              </strong>
              <button
                type="button"
                className="btn"
                aria-label={ui.closeButton}
                onClick={() => {
                  setCardDraft(null);
                  setNewSubtaskText('');
                }}
                style={{ padding: '0.25rem 0.45rem' }}
              >
                <IconX size={16} aria-hidden />
              </button>
            </div>

            <label>
              {ui.cardTitleLabel}
              <input
                type="text"
                required
                maxLength={MAX_TITLE_LENGTH}
                value={cardDraft.title}
                placeholder={ui.cardTitlePlaceholder}
                onChange={(e) =>
                  setCardDraft({ ...cardDraft, title: e.target.value })
                }
              />
            </label>

            <div className="pair" style={{ gap: '0.65rem' }}>
              <label style={{ flex: 1 }}>
                {ui.cardColumnLabel}
                <select
                  value={cardDraft.columnId}
                  onChange={(e) =>
                    setCardDraft({ ...cardDraft, columnId: e.target.value })
                  }
                >
                  {board.columns.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.title}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ flex: 1 }}>
                {ui.cardPriorityLabel}
                <select
                  value={cardDraft.priority}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (isPriority(val)) {
                      setCardDraft({ ...cardDraft, priority: val });
                    }
                  }}
                >
                  {PRIORITIES.map((prio) => (
                    <option key={prio} value={prio}>
                      {priorityLabel(prio, ui)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair" style={{ gap: '0.65rem' }}>
              <label style={{ flex: 1 }}>
                {ui.cardEstimateLabel}
                <select
                  value={cardDraft.estimate}
                  onChange={(e) =>
                    setCardDraft({ ...cardDraft, estimate: e.target.value })
                  }
                >
                  <option value="">{ui.noEstimate}</option>
                  {ESTIMATE_POINTS.map((pts) => (
                    <option key={pts} value={String(pts)}>
                      {interpolate(ui.pointsUnit, { pts: formatNumber(lang, pts) })}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ flex: 1 }}>
                {ui.cardDueDateLabel}
                <input
                  type="date"
                  value={cardDraft.dueDate}
                  onChange={(e) =>
                    setCardDraft({ ...cardDraft, dueDate: e.target.value })
                  }
                />
              </label>
            </div>

            <label>
              {ui.cardTagsLabel}
              <input
                type="text"
                value={cardDraft.tagsText}
                placeholder={ui.cardTagsPlaceholder}
                onChange={(e) =>
                  setCardDraft({ ...cardDraft, tagsText: e.target.value })
                }
              />
            </label>

            <label>
              {ui.cardDescriptionLabel}
              <textarea
                rows={3}
                maxLength={MAX_DESCRIPTION_LENGTH}
                value={cardDraft.description}
                placeholder={ui.cardDescriptionPlaceholder}
                onChange={(e) =>
                  setCardDraft({ ...cardDraft, description: e.target.value })
                }
              />
            </label>

            {/* Checklist Subtasks */}
            <div className="stack" style={{ gap: '0.45rem' }}>
              <div
                className="row"
                style={{ justifyContent: 'space-between', alignItems: 'center' }}
              >
                <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                  {ui.cardChecklistLabel}
                </span>
                <span className="meta">
                  {interpolate(ui.checklistCount, {
                    done: formatNumber(
                      lang,
                      cardDraft.checklist.filter((i) => i.done).length,
                    ),
                    total: formatNumber(lang, cardDraft.checklist.length),
                  })}
                </span>
              </div>

              {cardDraft.checklist.map((item) => (
                <div
                  key={item.id}
                  className="row"
                  style={{
                    gap: '0.45rem',
                    alignItems: 'center',
                    padding: '0.3rem 0.5rem',
                    border: '1px solid var(--line, #e2e8f0)',
                    borderRadius: '6px',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={item.done}
                    aria-label={interpolate(ui.toggleSubtaskAria, {
                      text: item.text,
                    })}
                    onChange={() =>
                      setCardDraft({
                        ...cardDraft,
                        checklist: cardDraft.checklist.map((entry) =>
                          entry.id === item.id
                            ? { ...entry, done: !entry.done }
                            : entry,
                        ),
                      })
                    }
                  />
                  <span
                    style={{
                      flex: 1,
                      fontSize: '0.88rem',
                      textDecoration: item.done ? 'line-through' : 'none',
                      opacity: item.done ? 0.65 : 1,
                    }}
                  >
                    {item.text}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    aria-label={interpolate(ui.removeSubtaskAria, {
                      text: item.text,
                    })}
                    onClick={() =>
                      setCardDraft({
                        ...cardDraft,
                        checklist: cardDraft.checklist.filter(
                          (entry) => entry.id !== item.id,
                        ),
                      })
                    }
                    style={{ padding: '0.18rem 0.35rem' }}
                  >
                    <IconTrash size={14} aria-hidden />
                  </button>
                </div>
              ))}

              <div className="row" style={{ gap: '0.4rem' }}>
                <input
                  type="text"
                  value={newSubtaskText}
                  maxLength={MAX_CHECKLIST_TEXT_LENGTH}
                  placeholder={ui.addSubtaskPlaceholder}
                  onChange={(e) => setNewSubtaskText(e.target.value)}
                  onKeyDown={handleSubtaskKeyDown}
                  style={{ flex: 1, minWidth: 0 }}
                />
                <button
                  type="button"
                  className="btn"
                  onClick={handleAddSubtask}
                >
                  <IconPlus size={15} aria-hidden />
                  {ui.addSubtaskButton}
                </button>
              </div>
            </div>

            <div
              className="actions"
              style={{
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.5rem',
                paddingTop: '0.4rem',
                borderTop: '1px solid var(--line, #e2e8f0)',
              }}
            >
              <div>
                {cardDraft.id !== null && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => handleDeleteCard(cardDraft.id!)}
                    style={{ color: '#991b1b', borderColor: '#fca5a5' }}
                  >
                    <IconTrash size={15} aria-hidden />
                    {ui.deleteCardButton}
                  </button>
                )}
              </div>
              <div className="row" style={{ gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setCardDraft(null);
                    setNewSubtaskText('');
                  }}
                >
                  {ui.cancelButton}
                </button>
                <button type="submit" className="btn primary">
                  <IconCheck size={16} aria-hidden />
                  {ui.saveCardButton}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
