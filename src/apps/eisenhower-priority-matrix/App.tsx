import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type DragEvent,
  type FormEvent,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowBackUp,
  IconCalendar,
  IconCheck,
  IconClipboard,
  IconEdit,
  IconInfoCircle,
  IconLayoutGrid,
  IconPlus,
  IconRefresh,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_ESTIMATE_MIN,
  MAX_ESTIMATE_MIN,
  MAX_NOTES_LENGTH,
  MAX_TAG_LENGTH,
  MAX_TITLE_LENGTH,
  MIN_ESTIMATE_MIN,
  QUADRANTS,
  QUADRANT_META,
  SCORE_OPTIONS,
  TEMPLATE_IDS,
  analyzeFocusHealth,
  canRedo,
  canUndo,
  clearCompletedTasks,
  collectUniqueTags,
  computePriorityScore,
  createHistory,
  createTask,
  defaultScoresForQuadrant,
  deleteTask,
  exportSummaryText,
  exportToCsv,
  exportToJson,
  exportToMarkdown,
  filterTasks,
  formatMinutesCompact,
  getTemplateTasks,
  importFromJson,
  moveTaskToQuadrant,
  pushHistory,
  redoHistory,
  sortTasksForQuadrant,
  suggestQuadrant,
  toggleTaskDone,
  undoHistory,
  updateTask,
  type ExportLabels,
  type FocusHealthStatus,
  type FocusMetric,
  type HistoryState,
  type MatrixErrorCode,
  type MatrixTask,
  type QuadrantId,
  type SortMode,
  type TemplateId,
} from './matrix';

type QuickAddState = {
  title: string;
  estimateMin: string;
  urgency: number;
  importance: number;
  dueDate: string;
  tag: string;
  notes: string;
  expanded: boolean;
};

type EditDraftState = {
  id: string;
  title: string;
  quadrant: QuadrantId;
  urgency: number;
  importance: number;
  estimateMin: string;
  dueDate: string;
  tag: string;
  notes: string;
};

type PreviewTab = 'markdown' | 'csv' | 'json';

function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}

function resolveError(code: MatrixErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'EMPTY_TITLE':
      return ui.errorEmptyTitle;
    case 'TITLE_TOO_LONG':
      return ui.errorTitleTooLong;
    case 'INVALID_QUADRANT':
      return ui.errorInvalidQuadrant;
    case 'INVALID_SCORE':
      return ui.errorInvalidScore;
    case 'INVALID_ESTIMATE':
      return ui.errorInvalidEstimate;
    case 'INVALID_DATE':
      return ui.errorInvalidDate;
    case 'TAG_TOO_LONG':
      return ui.errorTagTooLong;
    case 'NOTES_TOO_LONG':
      return ui.errorNotesTooLong;
    case 'MAX_TASKS_REACHED':
      return ui.errorMaxTasks;
    case 'TASK_NOT_FOUND':
      return ui.errorTaskNotFound;
    case 'INVALID_JSON':
      return ui.errorInvalidJson;
    case 'INVALID_BACKUP_SCHEMA':
      return ui.errorInvalidBackup;
    case 'BACKUP_TOO_LARGE':
      return ui.errorBackupTooLarge;
  }
}

function quadrantLabel(qId: QuadrantId, ui: Record<string, string>): string {
  if (qId === 'q1') return ui.q1Name;
  if (qId === 'q2') return ui.q2Name;
  if (qId === 'q3') return ui.q3Name;
  return ui.q4Name;
}

function quadrantSubtitle(qId: QuadrantId, ui: Record<string, string>): string {
  if (qId === 'q1') return ui.q1Sub;
  if (qId === 'q2') return ui.q2Sub;
  if (qId === 'q3') return ui.q3Sub;
  return ui.q4Sub;
}

function statusLabel(status: FocusHealthStatus, ui: Record<string, string>): string {
  if (status === 'optimal') return ui.statusOptimal;
  if (status === 'balanced') return ui.statusBalanced;
  if (status === 'firefighting') return ui.statusFirefighting;
  if (status === 'drifting') return ui.statusDrifting;
  return ui.statusEmpty;
}

function statusColor(status: FocusHealthStatus): string {
  if (status === 'optimal') return '#1b8a6b';
  if (status === 'balanced') return '#2f6fad';
  if (status === 'firefighting') return '#c93b3b';
  if (status === 'drifting') return '#b87a14';
  return '#5f6f7f';
}

function templateLabel(id: TemplateId, ui: Record<string, string>): string {
  if (id === 'founder') return ui.templateFounder;
  if (id === 'sprint') return ui.templateSprint;
  return ui.templatePersonal;
}

function makeQuickAdd(quadrant: QuadrantId): QuickAddState {
  const scores = defaultScoresForQuadrant(quadrant);
  return {
    title: '',
    estimateMin: String(DEFAULT_ESTIMATE_MIN),
    urgency: scores.urgency,
    importance: scores.importance,
    dueDate: '',
    tag: '',
    notes: '',
    expanded: false,
  };
}

function initialQuickAdds(): Record<QuadrantId, QuickAddState> {
  return {
    q1: makeQuickAdd('q1'),
    q2: makeQuickAdd('q2'),
    q3: makeQuickAdd('q3'),
    q4: makeQuickAdd('q4'),
  };
}

function formatRatio(lang: AppProps['lang'], ratio: number): string {
  return formatPercent(lang, Number.isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) : 0);
}

const SCOPED_CSS = `
.epm-wrap { display: flex; flex-direction: column; gap: 1rem; min-width: 0; }
.epm-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 0.75rem; }
.epm-chart-row { display: grid; grid-template-columns: 1fr; gap: 1rem; align-items: center; }
@media (min-width: 680px) {
  .epm-chart-row { grid-template-columns: 112px minmax(0, 1fr); }
}
.epm-legend { display: grid; grid-template-columns: repeat(auto-fit, minmax(145px, 1fr)); gap: 0.5rem 0.75rem; margin-top: 0.65rem; }
.epm-legend-item { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; font-size: 0.84rem; padding: 0.3rem 0.5rem; border-radius: 0.45rem; background: rgba(127, 140, 154, 0.08); }
.epm-dot { width: 0.65rem; height: 0.65rem; border-radius: 999px; flex: 0 0 auto; }
.epm-toolbar-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 0.75rem; align-items: end; }
.epm-axis-top { display: none; }
.epm-board { display: grid; grid-template-columns: 1fr; gap: 1rem; min-width: 0; }
@media (min-width: 780px) {
  .epm-axis-top { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; padding: 0 0.25rem; font-size: 0.76rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; opacity: 0.7; text-align: center; }
  .epm-board { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.epm-quad { display: flex; flex-direction: column; gap: 0.7rem; padding: 0.9rem; border-radius: 0.75rem; border: 1px solid rgba(127, 140, 154, 0.26); min-width: 0; transition: box-shadow 140ms ease, border-color 140ms ease; }
.epm-quad-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.5rem; flex-wrap: wrap; padding-bottom: 0.55rem; border-bottom: 1px solid rgba(127, 140, 154, 0.2); }
.epm-code { display: inline-flex; align-items: center; justify-content: center; min-width: 2rem; height: 1.5rem; padding: 0 0.4rem; border-radius: 0.35rem; font-size: 0.75rem; font-weight: 700; color: #ffffff; }
.epm-cards { display: flex; flex-direction: column; gap: 0.55rem; min-height: 2.5rem; }
.epm-card { display: flex; flex-direction: column; gap: 0.45rem; padding: 0.65rem 0.75rem; border-radius: 0.55rem; border: 1px solid rgba(127, 140, 154, 0.24); background: var(--surface, rgba(255, 255, 255, 0.6)); min-width: 0; cursor: grab; transition: transform 120ms ease, border-color 120ms ease; }
.epm-card:active { cursor: grabbing; }
.epm-card-done { opacity: 0.66; }
.epm-card-top { display: flex; align-items: flex-start; gap: 0.55rem; min-width: 0; }
.epm-check { flex: 0 0 auto; width: 1.4rem; height: 1.4rem; border-radius: 999px; border: 1.5px solid rgba(127, 140, 154, 0.55); background: transparent; color: inherit; display: inline-flex; align-items: center; justify-content: center; padding: 0; cursor: pointer; margin-top: 0.08rem; }
.epm-card-title { flex: 1 1 auto; min-width: 0; font-size: 0.93rem; font-weight: 600; line-height: 1.35; overflow-wrap: anywhere; }
.epm-card-title-done { text-decoration: line-through; }
.epm-chips { display: flex; flex-wrap: wrap; gap: 0.35rem; align-items: center; font-size: 0.75rem; }
.epm-chip { display: inline-flex; align-items: center; gap: 0.25rem; padding: 0.12rem 0.45rem; border-radius: 999px; background: rgba(127, 140, 154, 0.14); font-weight: 500; white-space: nowrap; }
.epm-card-actions { display: flex; justify-content: space-between; align-items: center; gap: 0.4rem; flex-wrap: wrap; padding-top: 0.25rem; border-top: 1px dashed rgba(127, 140, 154, 0.2); }
.epm-move-group { display: inline-flex; gap: 0.25rem; flex-wrap: wrap; }
.epm-move-btn { border: 1px solid rgba(127, 140, 154, 0.35); background: transparent; color: inherit; border-radius: 0.32rem; padding: 0.18rem 0.42rem; font-size: 0.73rem; font-weight: 700; cursor: pointer; min-width: 2rem; }
.epm-move-btn:disabled { cursor: default; color: #ffffff; border-color: transparent; }
.epm-icon-btn { border: 1px solid rgba(127, 140, 154, 0.28); background: transparent; color: inherit; border-radius: 0.32rem; padding: 0.22rem 0.36rem; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
.epm-quick-add { display: flex; flex-direction: column; gap: 0.45rem; padding-top: 0.55rem; border-top: 1px solid rgba(127, 140, 154, 0.2); margin-top: auto; }
.epm-quick-row { display: flex; gap: 0.4rem; flex-wrap: wrap; align-items: stretch; }
.epm-quick-row input[type="text"] { flex: 1 1 140px; min-width: 0; }
.epm-quick-row input[type="number"] { width: 4.5rem; }
.epm-field-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(115px, 1fr)); gap: 0.5rem; }
.epm-empty { font-size: 0.85rem; opacity: 0.7; padding: 0.65rem 0.4rem; text-align: center; border: 1px dashed rgba(127, 140, 154, 0.32); border-radius: 0.5rem; }
.epm-alert { display: flex; align-items: flex-start; gap: 0.55rem; padding: 0.65rem 0.85rem; border-radius: 0.55rem; font-size: 0.88rem; line-height: 1.4; }
.epm-preview { max-height: 280px; overflow: auto; margin: 0; padding: 0.75rem; border-radius: 0.5rem; border: 1px solid rgba(127, 140, 154, 0.26); font-size: 0.82rem; white-space: pre-wrap; overflow-wrap: anywhere; }
.epm-mirror { transform: scaleX(-1); }
.epm-btn-sm { padding: 0.35rem 0.65rem; font-size: 0.84rem; }
`;

export default function App({ lang, ui, common }: AppProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateId>('founder');
  const [history, setHistory] = useState<HistoryState>(() =>
    createHistory(getTemplateTasks('founder', ui)),
  );
  const [metric, setMetric] = useState<FocusMetric>('minutes');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [tagFilter, setTagFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortMode>('score');
  const [hideDone, setHideDone] = useState<boolean>(false);

  const [quickAdds, setQuickAdds] = useState<Record<QuadrantId, QuickAddState>>(initialQuickAdds);
  const [quadrantErrors, setQuadrantErrors] = useState<Partial<Record<QuadrantId, string>>>({});
  const [editing, setEditing] = useState<EditDraftState | null>(null);
  const [editError, setEditError] = useState<string>('');
  const [globalError, setGlobalError] = useState<string>('');
  const [notice, setNotice] = useState<string>('');

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<QuadrantId | null>(null);
  const [showPreview, setShowPreview] = useState<boolean>(false);
  const [previewTab, setPreviewTab] = useState<PreviewTab>('markdown');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const tasks = history.present;

  const report = useMemo(() => analyzeFocusHealth(tasks, metric), [tasks, metric]);
  const uniqueTags = useMemo(() => collectUniqueTags(tasks), [tasks]);
  const filteredTasks = useMemo(
    () => filterTasks(tasks, searchQuery, tagFilter, hideDone),
    [tasks, searchQuery, tagFilter, hideDone],
  );

  const exportLabels: ExportLabels = useMemo(
    () => ({
      title: ui.exportTitle,
      quadrantNames: {
        q1: ui.q1Name,
        q2: ui.q2Name,
        q3: ui.q3Name,
        q4: ui.q4Name,
      },
      healthScoreLabel: ui.statHealthScore,
      statusLabel: ui.statHealthScore,
      statusNames: {
        optimal: ui.statusOptimal,
        balanced: ui.statusBalanced,
        firefighting: ui.statusFirefighting,
        drifting: ui.statusDrifting,
        empty: ui.statusEmpty,
      },
      openTasksLabel: ui.exportOpenTasks,
      openMinutesLabel: ui.exportOpenMinutes,
      firefightingWarning: fillTemplate(ui.firefightingAlert, {
        pct: formatRatio(lang, report.firefightingRatio),
      }),
      scorePrefix: ui.scorePrefix,
      estimateUnit: ui.estimateUnit,
      duePrefix: ui.duePrefix,
      emptyQuadrant: ui.emptyQuadrant,
    }),
    [lang, report.firefightingRatio, ui],
  );

  const jsonExport = useMemo(() => exportToJson(tasks), [tasks]);
  const markdownExport = useMemo(() => exportToMarkdown(tasks, exportLabels), [tasks, exportLabels]);
  const csvExport = useMemo(() => exportToCsv(tasks), [tasks]);
  const summaryExport = useMemo(
    () => exportSummaryText(tasks, report, exportLabels),
    [tasks, report, exportLabels],
  );

  const commit = (next: MatrixTask[]): void => {
    setHistory((prev) => pushHistory(prev, next));
    setGlobalError('');
    setNotice('');
  };

  const handleLoadTemplate = (tplId: TemplateId): void => {
    setSelectedTemplate(tplId);
    const next = getTemplateTasks(tplId, ui);
    commit(next);
    setEditing(null);
    setEditError('');
    setQuadrantErrors({});
    setTagFilter('');
  };

  const handleUndo = (): void => {
    setHistory((prev) => undoHistory(prev));
    setEditing(null);
    setGlobalError('');
    setNotice('');
  };

  const handleRedo = (): void => {
    setHistory((prev) => redoHistory(prev));
    setEditing(null);
    setGlobalError('');
    setNotice('');
  };

  const handleToggleDone = (id: string): void => {
    const res = toggleTaskDone(tasks, id);
    if (!res.ok) {
      setGlobalError(resolveError(res.error, ui));
      return;
    }
    commit(res.value);
  };

  const handleMove = (id: string, target: QuadrantId, beforeId?: string): void => {
    const res = moveTaskToQuadrant(tasks, id, target, beforeId);
    if (!res.ok) {
      setGlobalError(resolveError(res.error, ui));
      return;
    }
    commit(res.value);
  };

  const handleDelete = (id: string): void => {
    const res = deleteTask(tasks, id);
    if (!res.ok) {
      setGlobalError(resolveError(res.error, ui));
      return;
    }
    if (editing?.id === id) setEditing(null);
    commit(res.value);
  };

  const handleClearCompleted = (): void => {
    const next = clearCompletedTasks(tasks);
    if (next.length === tasks.length) return;
    commit(next);
  };

  const handleQuickAddField = <K extends keyof QuickAddState>(
    qId: QuadrantId,
    field: K,
    value: QuickAddState[K],
  ): void => {
    setQuickAdds((prev) => ({
      ...prev,
      [qId]: { ...prev[qId], [field]: value },
    }));
    setQuadrantErrors((prev) => ({ ...prev, [qId]: '' }));
  };

  const handleQuickAddSubmit = (e: FormEvent, qId: QuadrantId): void => {
    e.preventDefault();
    const form = quickAdds[qId];
    const parsedEst = Number(form.estimateMin);
    const res = createTask(tasks, {
      title: form.title,
      quadrant: qId,
      urgency: form.urgency,
      importance: form.importance,
      estimateMin: Number.isNaN(parsedEst) ? -1 : parsedEst,
      dueDate: form.dueDate,
      tag: form.tag,
      notes: form.notes,
    });
    if (!res.ok) {
      setQuadrantErrors((prev) => ({ ...prev, [qId]: resolveError(res.error, ui) }));
      return;
    }
    commit(res.value);
    setQuickAdds((prev) => ({
      ...prev,
      [qId]: { ...makeQuickAdd(qId), expanded: form.expanded },
    }));
    setQuadrantErrors((prev) => ({ ...prev, [qId]: '' }));
  };

  const startEdit = (task: MatrixTask): void => {
    setEditing({
      id: task.id,
      title: task.title,
      quadrant: task.quadrant,
      urgency: task.urgency,
      importance: task.importance,
      estimateMin: String(task.estimateMin),
      dueDate: task.dueDate,
      tag: task.tag,
      notes: task.notes,
    });
    setEditError('');
  };

  const handleEditSubmit = (e: FormEvent): void => {
    e.preventDefault();
    if (!editing) return;
    const parsedEst = Number(editing.estimateMin);
    const res = updateTask(tasks, editing.id, {
      title: editing.title,
      quadrant: editing.quadrant,
      urgency: editing.urgency,
      importance: editing.importance,
      estimateMin: Number.isNaN(parsedEst) ? -1 : parsedEst,
      dueDate: editing.dueDate,
      tag: editing.tag,
      notes: editing.notes,
    });
    if (!res.ok) {
      setEditError(resolveError(res.error, ui));
      return;
    }
    commit(res.value);
    setEditing(null);
    setEditError('');
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = importFromJson(text);
      if (!res.ok) {
        setGlobalError(resolveError(res.error, ui));
        setNotice('');
        return;
      }
      setHistory((prev) => pushHistory(prev, res.value));
      setEditing(null);
      setTagFilter('');
      setGlobalError('');
      setNotice(fillTemplate(ui.importSuccess, { n: res.value.length }));
    } catch {
      setGlobalError(ui.errorInvalidJson);
      setNotice('');
    }
  };

  const onDragStart = (e: DragEvent<HTMLElement>, id: string): void => {
    setDraggingId(id);
    e.dataTransfer.setData('text/plain', id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const onDragEnd = (): void => {
    setDraggingId(null);
    setDropTarget(null);
  };

  const onQuadDragOver = (e: DragEvent<HTMLElement>, qId: QuadrantId): void => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dropTarget !== qId) setDropTarget(qId);
  };

  const onQuadDrop = (e: DragEvent<HTMLElement>, qId: QuadrantId): void => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggingId;
    setDraggingId(null);
    setDropTarget(null);
    if (!id) return;
    handleMove(id, qId);
  };

  const onCardDrop = (e: DragEvent<HTMLElement>, qId: QuadrantId, beforeId: string): void => {
    e.preventDefault();
    e.stopPropagation();
    const id = e.dataTransfer.getData('text/plain') || draggingId;
    setDraggingId(null);
    setDropTarget(null);
    if (!id || id === beforeId) return;
    handleMove(id, qId, beforeId);
  };

  // Stacked SVG bar segments (ordered Q2 strategic first for executive clarity)
  const barOrder: readonly { id: QuadrantId; label: string; ratio: number }[] = [
    { id: 'q2', label: ui.legendStrategic, ratio: report.strategicRatio },
    { id: 'q1', label: ui.legendFirefighting, ratio: report.firefightingRatio },
    { id: 'q3', label: ui.legendNoise, ratio: report.noiseRatio },
    { id: 'q4', label: ui.legendClutter, ratio: report.clutterRatio },
  ];

  const barWidth = 400;
  let runningX = 0;
  const barSegments = barOrder.map((seg) => {
    const w = report.openTasks > 0 ? Math.max(0, seg.ratio * barWidth) : 0;
    const x = runningX;
    runningX += w;
    return { ...seg, x, w };
  });

  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const scoreFraction = Math.max(0, Math.min(1, report.healthScore / 100));
  const ringDash = `${scoreFraction * ringCircumference} ${ringCircumference}`;
  const activeStatusColor = statusColor(report.status);

  const previewText =
    previewTab === 'markdown' ? markdownExport : previewTab === 'csv' ? csvExport : jsonExport;

  return (
    <div className="epm-wrap">
      <style>{SCOPED_CSS}</style>

      {/* Strategic Focus Overview Panel */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.6rem', justifyContent: 'space-between' }}>
          <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', margin: 0 }}>
            <IconLayoutGrid size={20} aria-hidden />
            {ui.overviewHeading}
          </h2>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            <label className="row" style={{ gap: '0.35rem', fontSize: '0.86rem' }}>
              <span>{ui.templateLabel}</span>
              <select
                value={selectedTemplate}
                onChange={(e) => handleLoadTemplate(e.target.value as TemplateId)}
                aria-label={ui.templateLabel}
              >
                {TEMPLATE_IDS.map((tplId) => (
                  <option key={tplId} value={tplId}>
                    {templateLabel(tplId, ui)}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="btn epm-btn-sm"
              onClick={() => handleLoadTemplate(selectedTemplate)}
            >
              <IconRefresh size={16} aria-hidden />
              {ui.loadTemplateBtn}
            </button>
            <button
              type="button"
              className="btn epm-btn-sm"
              onClick={handleUndo}
              disabled={!canUndo(history)}
              aria-label={ui.undoBtn}
            >
              <IconArrowBackUp size={16} aria-hidden />
              {ui.undoBtn}
            </button>
            <button
              type="button"
              className="btn epm-btn-sm"
              onClick={handleRedo}
              disabled={!canRedo(history)}
              aria-label={ui.redoBtn}
            >
              <IconArrowBackUp size={16} aria-hidden className="epm-mirror" />
              {ui.redoBtn}
            </button>
          </div>
        </div>

        <div className="epm-kpis">
          <div className="stat">
            <span>{ui.statHealthScore}</span>
            <strong style={{ color: activeStatusColor }}>
              {report.healthScore}/100
            </strong>
            <span className="meta">{statusLabel(report.status, ui)}</span>
          </div>
          <div className="stat">
            <span>{ui.statStrategicShare}</span>
            <strong style={{ color: QUADRANT_META.q2.color }}>
              {formatRatio(lang, report.strategicRatio)}
            </strong>
            <span className="meta">
              {fillTemplate(ui.quadrantCountMeta, {
                open: report.quadrants.q2.openCount,
                time: formatMinutesCompact(report.quadrants.q2.openMinutes),
              })}
            </span>
          </div>
          <div className="stat">
            <span>{ui.statOpenLoad}</span>
            <strong>{formatMinutesCompact(report.openMinutes)}</strong>
            <span className="meta">
              {fillTemplate(ui.statTasksRatio, { open: report.openTasks, done: report.doneTasks })}
            </span>
          </div>
          <div className="stat">
            <span>{ui.statCompleted}</span>
            <strong>{report.doneTasks}</strong>
            <span className="meta">
              {report.totalTasks > 0 ? formatRatio(lang, report.doneTasks / report.totalTasks) : formatRatio(lang, 0)}
            </span>
          </div>
        </div>

        {report.firefightingOverload && (
          <div
            role="alert"
            className="epm-alert"
            style={{
              background: QUADRANT_META.q1.tint,
              border: `1px solid ${QUADRANT_META.q1.borderTint}`,
              color: QUADRANT_META.q1.color,
            }}
          >
            <IconAlertTriangle size={18} aria-hidden style={{ flex: '0 0 auto', marginTop: '0.1rem' }} />
            <span>
              {fillTemplate(ui.firefightingAlert, {
                pct: formatRatio(lang, report.firefightingRatio),
              })}
            </span>
          </div>
        )}

        {/* SVG Focus Health Distribution Chart */}
        <div className="epm-chart-row">
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <svg
              role="img"
              aria-label={fillTemplate(ui.donutAria, { score: report.healthScore })}
              viewBox="0 0 100 100"
              width="104"
              height="104"
            >
              <circle
                cx="50"
                cy="50"
                r={ringRadius}
                fill="none"
                stroke="rgba(127, 140, 154, 0.22)"
                strokeWidth="10"
              />
              <circle
                cx="50"
                cy="50"
                r={ringRadius}
                fill="none"
                stroke={activeStatusColor}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={ringDash}
                transform="rotate(-90 50 50)"
              />
              <text
                x="50"
                y="49"
                textAnchor="middle"
                fontSize="22"
                fontWeight="700"
                fill="currentColor"
              >
                {report.healthScore}
              </text>
              <text
                x="50"
                y="64"
                textAnchor="middle"
                fontSize="9.5"
                fill="currentColor"
                opacity="0.72"
              >
                {ui.donutCenterLabel}
              </text>
            </svg>
          </div>

          <div style={{ minWidth: 0 }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
              <strong style={{ fontSize: '0.9rem' }}>{ui.distributionHeading}</strong>
              <div className="actions" role="group" aria-label={ui.metricLabel} style={{ gap: '0.35rem' }}>
                <button
                  type="button"
                  className={metric === 'minutes' ? 'btn primary epm-btn-sm' : 'btn epm-btn-sm'}
                  aria-pressed={metric === 'minutes'}
                  onClick={() => setMetric('minutes')}
                >
                  {ui.metricMinutes}
                </button>
                <button
                  type="button"
                  className={metric === 'count' ? 'btn primary epm-btn-sm' : 'btn epm-btn-sm'}
                  aria-pressed={metric === 'count'}
                  onClick={() => setMetric('count')}
                >
                  {ui.metricCount}
                </button>
              </div>
            </div>

            <svg
              role="img"
              aria-label={fillTemplate(ui.distributionAria, {
                q1: formatRatio(lang, report.firefightingRatio),
                q2: formatRatio(lang, report.strategicRatio),
                q3: formatRatio(lang, report.noiseRatio),
                q4: formatRatio(lang, report.clutterRatio),
              })}
              viewBox={`0 0 ${barWidth} 24`}
              width="100%"
              height="24"
              preserveAspectRatio="none"
              style={{ display: 'block', borderRadius: '999px', overflow: 'hidden' }}
            >
              <rect x="0" y="0" width={barWidth} height="24" fill="rgba(127, 140, 154, 0.2)" />
              {barSegments.map(
                (seg) =>
                  seg.w > 0 && (
                    <rect
                      key={seg.id}
                      x={seg.x}
                      y="0"
                      width={seg.w}
                      height="24"
                      fill={QUADRANT_META[seg.id].color}
                    />
                  ),
              )}
            </svg>

            <div className="epm-legend">
              {barOrder.map((seg) => {
                const stat = report.quadrants[seg.id];
                return (
                  <div key={seg.id} className="epm-legend-item">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
                      <span className="epm-dot" style={{ background: QUADRANT_META[seg.id].color }} />
                      <span>{seg.label}</span>
                    </span>
                    <strong>
                      {formatRatio(lang, seg.ratio)} · {metric === 'minutes' ? formatMinutesCompact(stat.openMinutes) : stat.openCount}
                    </strong>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Filter, Sort & Backup Toolbar */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconAdjustments size={18} aria-hidden />
            {ui.toolbarHeading}
          </strong>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <Copy text={summaryExport} common={common}>
              {ui.copySummaryBtn}
            </Copy>
            <Download
              common={common}
              text={jsonExport}
              name="eisenhower-matrix-backup.json"
              type="application/json"
            />
            <Download
              common={common}
              text={markdownExport}
              name="eisenhower-matrix.md"
              type="text/markdown"
            />
            <Download
              common={common}
              text={csvExport}
              name="eisenhower-matrix.csv"
              type="text/csv"
            />
            <button
              type="button"
              className="btn epm-btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={16} aria-hidden />
              {ui.importJsonBtn}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              style={{ display: 'none' }}
              aria-label={ui.importJsonBtn}
            />
          </div>
        </div>

        <div className="epm-toolbar-grid">
          <label>
            {ui.searchLabel}
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={ui.searchPlaceholder}
            />
          </label>
          <label>
            {ui.tagFilterLabel}
            <select value={tagFilter} onChange={(e) => setTagFilter(e.target.value)}>
              <option value="">{ui.tagAll}</option>
              {uniqueTags.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          </label>
          <label>
            {ui.sortLabel}
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as SortMode)}>
              <option value="score">{ui.sortScore}</option>
              <option value="estimate">{ui.sortEstimate}</option>
              <option value="due">{ui.sortDue}</option>
              <option value="manual">{ui.sortManual}</option>
            </select>
          </label>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
            <label className="row" style={{ gap: '0.35rem', cursor: 'pointer', fontSize: '0.86rem' }}>
              <input
                type="checkbox"
                checked={hideDone}
                onChange={(e) => setHideDone(e.target.checked)}
              />
              <span>{ui.hideDoneLabel}</span>
            </label>
            <button
              type="button"
              className="btn epm-btn-sm"
              disabled={report.doneTasks === 0}
              onClick={handleClearCompleted}
            >
              <IconTrash size={15} aria-hidden />
              {fillTemplate(ui.clearCompletedBtn, { n: report.doneTasks })}
            </button>
            <button
              type="button"
              className="btn epm-btn-sm"
              aria-expanded={showPreview}
              onClick={() => setShowPreview((v) => !v)}
            >
              <IconClipboard size={15} aria-hidden />
              {showPreview ? ui.previewToggleHide : ui.previewToggleShow}
            </button>
          </div>
        </div>

        {globalError && (
          <div
            role="alert"
            className="epm-alert"
            style={{
              background: QUADRANT_META.q1.tint,
              border: `1px solid ${QUADRANT_META.q1.borderTint}`,
              color: QUADRANT_META.q1.color,
            }}
          >
            <IconAlertTriangle size={16} aria-hidden />
            <span>{globalError}</span>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="epm-alert"
            style={{
              background: QUADRANT_META.q2.tint,
              border: `1px solid ${QUADRANT_META.q2.borderTint}`,
              color: QUADRANT_META.q2.color,
            }}
          >
            <IconCheck size={16} aria-hidden />
            <span>{notice}</span>
          </div>
        )}

        {showPreview && (
          <div className="stack" style={{ gap: '0.5rem' }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.45rem', justifyContent: 'space-between' }}>
              <div className="actions" style={{ gap: '0.35rem' }}>
                <button
                  type="button"
                  className={previewTab === 'markdown' ? 'btn primary epm-btn-sm' : 'btn epm-btn-sm'}
                  aria-pressed={previewTab === 'markdown'}
                  onClick={() => setPreviewTab('markdown')}
                >
                  {ui.previewTabMarkdown}
                </button>
                <button
                  type="button"
                  className={previewTab === 'csv' ? 'btn primary epm-btn-sm' : 'btn epm-btn-sm'}
                  aria-pressed={previewTab === 'csv'}
                  onClick={() => setPreviewTab('csv')}
                >
                  {ui.previewTabCsv}
                </button>
                <button
                  type="button"
                  className={previewTab === 'json' ? 'btn primary epm-btn-sm' : 'btn epm-btn-sm'}
                  aria-pressed={previewTab === 'json'}
                  onClick={() => setPreviewTab('json')}
                >
                  {ui.previewTabJson}
                </button>
              </div>
              <Copy text={previewText} common={common} />
            </div>
            <pre dir="ltr" className="epm-preview">
              <code className="output" dir="ltr">
                {previewText}
              </code>
            </pre>
          </div>
        )}
      </section>

      {/* 2x2 Eisenhower Quadrants Grid */}
      <div className="epm-axis-top" aria-hidden="true">
        <span>{ui.axisUrgent}</span>
        <span>{ui.axisNotUrgent}</span>
      </div>

      <section className="epm-board" aria-label={ui.exportTitle}>
        {QUADRANTS.map((qId) => {
          const meta = QUADRANT_META[qId];
          const stat = report.quadrants[qId];
          const items = sortTasksForQuadrant(filteredTasks, qId, sortBy);
          const isOver = dropTarget === qId;
          const quickAdd = quickAdds[qId];
          const qErr = quadrantErrors[qId];
          const quadSuggested = suggestQuadrant(quickAdd.urgency, quickAdd.importance);

          const quadStyle: CSSProperties = {
            background: meta.tint,
            borderColor: isOver ? meta.color : meta.borderTint,
            borderTopWidth: '4px',
            borderTopColor: meta.color,
            boxShadow: isOver ? `0 0 0 2px ${meta.borderTint}` : undefined,
          };

          return (
            <article
              key={qId}
              className="epm-quad"
              style={quadStyle}
              aria-label={`${meta.code} ${quadrantLabel(qId, ui)}`}
              onDragOver={(e) => onQuadDragOver(e, qId)}
              onDragLeave={() => {
                if (dropTarget === qId) setDropTarget(null);
              }}
              onDrop={(e) => onQuadDrop(e, qId)}
            >
              <header className="epm-quad-head">
                <div style={{ minWidth: 0 }}>
                  <div className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start', flexWrap: 'wrap' }}>
                    <span className="epm-code" style={{ background: meta.color }}>
                      {meta.code}
                    </span>
                    <h3 style={{ margin: 0, fontSize: '1.04rem' }}>{quadrantLabel(qId, ui)}</h3>
                  </div>
                  <p className="meta" style={{ margin: '0.2rem 0 0', fontSize: '0.8rem' }}>
                    {quadrantSubtitle(qId, ui)}
                  </p>
                </div>
                <span className="epm-chip" style={{ fontWeight: 600 }}>
                  {fillTemplate(ui.quadrantCountMeta, {
                    open: stat.openCount,
                    time: formatMinutesCompact(stat.openMinutes),
                  })}
                </span>
              </header>

              {isOver && (
                <div
                  className="epm-empty"
                  style={{ borderColor: meta.color, color: meta.color, fontWeight: 600 }}
                >
                  {fillTemplate(ui.dropHint, { code: meta.code })}
                </div>
              )}

              <div className="epm-cards">
                {items.length === 0 ? (
                  <p className="epm-empty" style={{ margin: 0 }}>
                    {ui.emptyQuadrant}
                  </p>
                ) : (
                  items.map((task) => {
                    const isEditingCard = editing?.id === task.id;
                    const score = computePriorityScore(task.urgency, task.importance);

                    if (isEditingCard && editing) {
                      return (
                        <form
                          key={task.id}
                          className="epm-card"
                          style={{ cursor: 'default' }}
                          onSubmit={handleEditSubmit}
                        >
                          <label>
                            {ui.fieldTitle}
                            <input
                              type="text"
                              value={editing.title}
                              maxLength={MAX_TITLE_LENGTH}
                              onChange={(e) => {
                                setEditing({ ...editing, title: e.target.value });
                                setEditError('');
                              }}
                            />
                          </label>
                          <div className="epm-field-grid">
                            <label>
                              {ui.fieldQuadrant}
                              <select
                                value={editing.quadrant}
                                onChange={(e) =>
                                  setEditing({ ...editing, quadrant: e.target.value as QuadrantId })
                                }
                              >
                                {QUADRANTS.map((optionId) => (
                                  <option key={optionId} value={optionId}>
                                    {QUADRANT_META[optionId].code} — {quadrantLabel(optionId, ui)}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              {ui.fieldUrgency}
                              <select
                                value={editing.urgency}
                                onChange={(e) =>
                                  setEditing({ ...editing, urgency: Number(e.target.value) })
                                }
                              >
                                {SCORE_OPTIONS.map((v) => (
                                  <option key={v} value={v}>
                                    {v}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              {ui.fieldImportance}
                              <select
                                value={editing.importance}
                                onChange={(e) =>
                                  setEditing({ ...editing, importance: Number(e.target.value) })
                                }
                              >
                                {SCORE_OPTIONS.map((v) => (
                                  <option key={v} value={v}>
                                    {v}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              {ui.fieldEstimate}
                              <input
                                type="number"
                                min={MIN_ESTIMATE_MIN}
                                max={MAX_ESTIMATE_MIN}
                                value={editing.estimateMin}
                                onChange={(e) => {
                                  setEditing({ ...editing, estimateMin: e.target.value });
                                  setEditError('');
                                }}
                              />
                            </label>
                            <label>
                              {ui.fieldDueDate}
                              <input
                                type="date"
                                value={editing.dueDate}
                                onChange={(e) =>
                                  setEditing({ ...editing, dueDate: e.target.value })
                                }
                              />
                            </label>
                            <label>
                              {ui.fieldTag}
                              <input
                                type="text"
                                maxLength={MAX_TAG_LENGTH}
                                value={editing.tag}
                                placeholder={ui.fieldTagPlaceholder}
                                onChange={(e) => setEditing({ ...editing, tag: e.target.value })}
                              />
                            </label>
                          </div>
                          <label>
                            {ui.fieldNotes}
                            <textarea
                              rows={2}
                              maxLength={MAX_NOTES_LENGTH}
                              value={editing.notes}
                              placeholder={ui.fieldNotesPlaceholder}
                              onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                            />
                          </label>
                          {editError && (
                            <p role="alert" style={{ color: QUADRANT_META.q1.color, margin: 0, fontSize: '0.82rem' }}>
                              {editError}
                            </p>
                          )}
                          <div className="actions" style={{ gap: '0.4rem' }}>
                            <button type="submit" className="btn primary epm-btn-sm">
                              <IconCheck size={15} aria-hidden />
                              {ui.saveBtn}
                            </button>
                            <button
                              type="button"
                              className="btn epm-btn-sm"
                              onClick={() => {
                                setEditing(null);
                                setEditError('');
                              }}
                            >
                              <IconX size={15} aria-hidden />
                              {ui.cancelBtn}
                            </button>
                          </div>
                        </form>
                      );
                    }

                    return (
                      <div
                        key={task.id}
                        className={task.done ? 'epm-card epm-card-done' : 'epm-card'}
                        draggable
                        onDragStart={(e) => onDragStart(e, task.id)}
                        onDragEnd={onDragEnd}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => onCardDrop(e, qId, task.id)}
                        style={{
                          opacity: draggingId === task.id ? 0.55 : task.done ? 0.66 : 1,
                        }}
                      >
                        <div className="epm-card-top">
                          <button
                            type="button"
                            className="epm-check"
                            aria-pressed={task.done}
                            aria-label={fillTemplate(task.done ? ui.markOpenAria : ui.markDoneAria, {
                              title: task.title,
                            })}
                            onClick={() => handleToggleDone(task.id)}
                            style={
                              task.done
                                ? { background: meta.color, borderColor: meta.color, color: '#ffffff' }
                                : undefined
                            }
                          >
                            {task.done && <IconCheck size={13} aria-hidden />}
                          </button>
                          <div className={task.done ? 'epm-card-title epm-card-title-done' : 'epm-card-title'}>
                            {task.title}
                          </div>
                        </div>

                        {task.notes && (
                          <p className="meta" style={{ margin: 0, fontSize: '0.8rem', overflowWrap: 'anywhere' }}>
                            {task.notes}
                          </p>
                        )}

                        <div className="epm-chips">
                          <span className="epm-chip" style={{ color: meta.color, fontWeight: 600 }}>
                            {fillTemplate(ui.scoreBadge, {
                              u: task.urgency,
                              i: task.importance,
                              score,
                            })}
                          </span>
                          <span className="epm-chip">{formatMinutesCompact(task.estimateMin)}</span>
                          {task.dueDate && (
                            <span className="epm-chip">
                              <IconCalendar size={12} aria-hidden />
                              {task.dueDate}
                            </span>
                          )}
                          {task.tag && <span className="epm-chip">#{task.tag}</span>}
                          {task.done && <span className="epm-chip">{ui.doneBadge}</span>}
                        </div>

                        <div className="epm-card-actions">
                          <div className="epm-move-group">
                            {QUADRANTS.map((targetId) => {
                              const targetMeta = QUADRANT_META[targetId];
                              const active = targetId === task.quadrant;
                              return (
                                <button
                                  key={targetId}
                                  type="button"
                                  className="epm-move-btn"
                                  disabled={active}
                                  aria-pressed={active}
                                  aria-label={fillTemplate(ui.moveToAria, { code: targetMeta.code })}
                                  onClick={() => handleMove(task.id, targetId)}
                                  style={active ? { background: targetMeta.color } : undefined}
                                >
                                  {targetMeta.code}
                                </button>
                              );
                            })}
                          </div>
                          <div className="actions" style={{ gap: '0.28rem' }}>
                            <button
                              type="button"
                              className="epm-icon-btn"
                              aria-label={`${ui.editBtn}: ${task.title}`}
                              onClick={() => startEdit(task)}
                            >
                              <IconEdit size={14} aria-hidden />
                            </button>
                            <button
                              type="button"
                              className="epm-icon-btn"
                              aria-label={`${ui.deleteBtn}: ${task.title}`}
                              onClick={() => handleDelete(task.id)}
                            >
                              <IconTrash size={14} aria-hidden />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Inline Quick-Add inside each Quadrant */}
              <form className="epm-quick-add" onSubmit={(e) => handleQuickAddSubmit(e, qId)}>
                <div className="epm-quick-row">
                  <input
                    type="text"
                    value={quickAdd.title}
                    maxLength={MAX_TITLE_LENGTH}
                    placeholder={fillTemplate(ui.quickAddPlaceholder, { code: meta.code })}
                    aria-label={fillTemplate(ui.quickAddAria, { code: meta.code })}
                    onChange={(e) => handleQuickAddField(qId, 'title', e.target.value)}
                  />
                  <input
                    type="number"
                    min={MIN_ESTIMATE_MIN}
                    max={MAX_ESTIMATE_MIN}
                    value={quickAdd.estimateMin}
                    aria-label={ui.fieldEstimate}
                    onChange={(e) => handleQuickAddField(qId, 'estimateMin', e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn epm-btn-sm"
                    aria-expanded={quickAdd.expanded}
                    onClick={() => handleQuickAddField(qId, 'expanded', !quickAdd.expanded)}
                  >
                    {quickAdd.expanded ? ui.lessDetailsBtn : ui.moreDetailsBtn}
                  </button>
                  <button type="submit" className="btn primary epm-btn-sm">
                    <IconPlus size={15} aria-hidden />
                    {ui.addBtn}
                  </button>
                </div>

                {quickAdd.expanded && (
                  <div className="stack" style={{ gap: '0.45rem' }}>
                    <div className="epm-field-grid">
                      <label>
                        {ui.fieldUrgency}
                        <select
                          value={quickAdd.urgency}
                          onChange={(e) =>
                            handleQuickAddField(qId, 'urgency', Number(e.target.value))
                          }
                        >
                          {SCORE_OPTIONS.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {ui.fieldImportance}
                        <select
                          value={quickAdd.importance}
                          onChange={(e) =>
                            handleQuickAddField(qId, 'importance', Number(e.target.value))
                          }
                        >
                          {SCORE_OPTIONS.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {ui.fieldDueDate}
                        <input
                          type="date"
                          value={quickAdd.dueDate}
                          onChange={(e) => handleQuickAddField(qId, 'dueDate', e.target.value)}
                        />
                      </label>
                      <label>
                        {ui.fieldTag}
                        <input
                          type="text"
                          maxLength={MAX_TAG_LENGTH}
                          value={quickAdd.tag}
                          placeholder={ui.fieldTagPlaceholder}
                          onChange={(e) => handleQuickAddField(qId, 'tag', e.target.value)}
                        />
                      </label>
                    </div>
                    <label>
                      {ui.fieldNotes}
                      <input
                        type="text"
                        maxLength={MAX_NOTES_LENGTH}
                        value={quickAdd.notes}
                        placeholder={ui.fieldNotesPlaceholder}
                        onChange={(e) => handleQuickAddField(qId, 'notes', e.target.value)}
                      />
                    </label>
                    <p className="meta" style={{ margin: 0, fontSize: '0.78rem' }}>
                      {fillTemplate(ui.suggestedQuadrantHint, {
                        code: QUADRANT_META[quadSuggested].code,
                      })}{' '}
                      ·{' '}
                      {fillTemplate(ui.scoreBadge, {
                        u: quickAdd.urgency,
                        i: quickAdd.importance,
                        score: computePriorityScore(quickAdd.urgency, quickAdd.importance),
                      })}
                    </p>
                  </div>
                )}

                {qErr && (
                  <p role="alert" style={{ color: QUADRANT_META.q1.color, margin: 0, fontSize: '0.82rem' }}>
                    {qErr}
                  </p>
                )}
              </form>
            </article>
          );
        })}
      </section>

      {/* Collapsible Urgency x Importance Reference Matrix */}
      <details className="panel">
        <summary style={{ cursor: 'pointer', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
          <IconInfoCircle size={17} aria-hidden />
          {ui.guideHeading}
        </summary>
        <p className="meta" style={{ margin: '0.55rem 0 0.75rem' }}>
          {ui.guideSub}
        </p>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.guideCorner}</th>
                {SCORE_OPTIONS.map((u) => (
                  <th key={u}>{u}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[5, 4, 3, 2, 1].map((imp) => (
                <tr key={imp}>
                  <th>{imp}</th>
                  {SCORE_OPTIONS.map((urg) => {
                    const q = suggestQuadrant(urg, imp);
                    const score = computePriorityScore(urg, imp);
                    return (
                      <td
                        key={urg}
                        style={{
                          background: QUADRANT_META[q].tint,
                          color: QUADRANT_META[q].color,
                          fontWeight: 600,
                          textAlign: 'center',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {QUADRANT_META[q].code} · {score}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
