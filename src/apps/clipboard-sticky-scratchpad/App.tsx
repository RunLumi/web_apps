import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconCopy,
  IconDownload,
  IconFileText,
  IconInfoCircle,
  IconLayoutGrid,
  IconMaximize,
  IconPlus,
  IconRefresh,
  IconShieldLock,
  IconSparkles,
  IconStar,
  IconStarFilled,
  IconTrash,
  IconUpload,
  IconWand,
} from '@tabler/icons-react';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  applyTransform,
  buildStarterNotes,
  computeStats,
  computeTotalStats,
  createNote,
  deleteNote,
  duplicateNote,
  filterNotes,
  formatAllNotesAsMarkdown,
  formatNoteAsMarkdown,
  MAX_BACKUP_BYTES,
  MAX_CONTENT_LENGTH,
  MAX_NOTES,
  MAX_TITLE_LENGTH,
  mergeNotes,
  nextOrder,
  NOTE_COLORS,
  NOTE_TRANSFORMS,
  parseBackupJson,
  reorderNote,
  serializeBackupJson,
  slugifyFilename,
  sortNotes,
  updateNote,
  type Note,
  type NoteColor,
  type NoteTransform,
  type StarterNoteSeed,
  type ValidationErrorCode,
} from './scratchpad';

type ViewMode = 'grid' | 'focus';
type ArchivedFilter = 'active' | 'archived';
type ImportMode = 'merge' | 'replace';

type ColorTheme = {
  accent: string;
  softBg: string;
  border: string;
};

const COLOR_THEMES: Record<NoteColor, ColorTheme> = {
  paper: {
    accent: '#64748b',
    softBg: 'color-mix(in srgb, #94a3b8 8%, transparent)',
    border: 'color-mix(in srgb, #64748b 28%, transparent)',
  },
  amber: {
    accent: '#d97706',
    softBg: 'color-mix(in srgb, #f59e0b 12%, transparent)',
    border: 'color-mix(in srgb, #d97706 34%, transparent)',
  },
  sage: {
    accent: '#15803d',
    softBg: 'color-mix(in srgb, #22c55e 11%, transparent)',
    border: 'color-mix(in srgb, #15803d 32%, transparent)',
  },
  sky: {
    accent: '#0284c7',
    softBg: 'color-mix(in srgb, #0ea5e9 11%, transparent)',
    border: 'color-mix(in srgb, #0284c7 32%, transparent)',
  },
  rose: {
    accent: '#e11d48',
    softBg: 'color-mix(in srgb, #f43f5e 10%, transparent)',
    border: 'color-mix(in srgb, #e11d48 30%, transparent)',
  },
  lavender: {
    accent: '#7c3aed',
    softBg: 'color-mix(in srgb, #8b5cf6 11%, transparent)',
    border: 'color-mix(in srgb, #7c3aed 32%, transparent)',
  },
};

const COLOR_LABEL_KEYS: Record<NoteColor, string> = {
  paper: 'colorPaper',
  amber: 'colorAmber',
  sage: 'colorSage',
  sky: 'colorSky',
  rose: 'colorRose',
  lavender: 'colorLavender',
};

const TRANSFORM_LABEL_KEYS: Record<NoteTransform, { label: string; title: string }> = {
  trim: { label: 'tfTrim', title: 'tfTrimTitle' },
  dedupe: { label: 'tfDedupe', title: 'tfDedupeTitle' },
  sort: { label: 'tfSort', title: 'tfSortTitle' },
  upper: { label: 'tfUpper', title: 'tfUpperTitle' },
  lower: { label: 'tfLower', title: 'tfLowerTitle' },
  title: { label: 'tfTitle', title: 'tfTitleTitle' },
  bullet: { label: 'tfBullet', title: 'tfBulletTitle' },
  checkbox: { label: 'tfCheckbox', title: 'tfCheckboxTitle' },
  number: { label: 'tfNumber', title: 'tfNumberTitle' },
};

const ERROR_KEYS: Record<ValidationErrorCode, string> = {
  PAYLOAD_TOO_LARGE: 'errPayloadTooLarge',
  INVALID_JSON: 'errInvalidJson',
  INVALID_SCHEMA: 'errInvalidSchema',
  INVALID_VERSION: 'errInvalidVersion',
  INVALID_NOTES: 'errInvalidNotes',
  EMPTY_BACKUP: 'errEmptyBackup',
  TOO_MANY_NOTES: 'errTooManyNotes',
  INVALID_NOTE: 'errInvalidNote',
  TITLE_TOO_LONG: 'errTitleTooLong',
  CONTENT_TOO_LONG: 'errContentTooLong',
};

function makeStarterSeeds(ui: Record<string, string>): StarterNoteSeed[] {
  return [
    {
      id: 'starter-meeting',
      title: ui.starter1Title,
      content: ui.starter1Content,
      color: 'amber',
      pinned: true,
    },
    {
      id: 'starter-code',
      title: ui.starter2Title,
      content: ui.starter2Content,
      color: 'sky',
      pinned: true,
    },
    {
      id: 'starter-shopping',
      title: ui.starter3Title,
      content: ui.starter3Content,
      color: 'sage',
      pinned: false,
    },
    {
      id: 'starter-links',
      title: ui.starter4Title,
      content: ui.starter4Content,
      color: 'lavender',
      pinned: false,
    },
  ];
}

function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

function formatReadTime(
  lang: AppProps['lang'],
  readingSeconds: number,
  readingMinutes: number,
  ui: Record<string, string>,
): string {
  if (readingSeconds === 0) return `0${ui.unitSecShort}`;
  if (readingSeconds < 60) {
    return `${formatNumber(lang, readingSeconds, { maximumFractionDigits: 0 })}${ui.unitSecShort}`;
  }
  return `${formatNumber(lang, readingMinutes, { maximumFractionDigits: 0 })}${ui.unitMinShort}`;
}

export default function App({ lang, ui, common }: AppProps) {
  const isRtl = getLocale(lang).dir === 'rtl';
  const searchInputId = useId();
  const importPasteId = useId();
  const importFileId = useId();
  const idCounterRef = useRef(1);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [notes, setNotes] = useState<Note[]>(() => buildStarterNotes(makeStarterSeeds(ui)));
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [focusedId, setFocusedId] = useState<string>('starter-meeting');
  const [query, setQuery] = useState('');
  const [colorFilter, setColorFilter] = useState<NoteColor | 'all'>('all');
  const [archivedFilter, setArchivedFilter] = useState<ArchivedFilter>('active');

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyFallbackText, setCopyFallbackText] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [lastDeleted, setLastDeleted] = useState<Note | null>(null);

  const [importOpen, setImportOpen] = useState(false);
  const [importMode, setImportMode] = useState<ImportMode>('merge');
  const [importRaw, setImportRaw] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const nextId = (prefix = 'note'): string => {
    const seq = idCounterRef.current;
    idCounterRef.current += 1;
    return `${prefix}-${Date.now().toString(36)}-${seq}`;
  };

  const announce = (message: string): void => {
    setToast(message);
  };

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (!copiedId) return;
    const id = window.setTimeout(() => setCopiedId(null), 1800);
    return () => window.clearTimeout(id);
  }, [copiedId]);

  const orderedAll = useMemo(() => sortNotes(notes), [notes]);

  const visibleNotes = useMemo(
    () =>
      filterNotes(orderedAll, {
        query,
        color: colorFilter,
        archivedFilter,
      }),
    [orderedAll, query, colorFilter, archivedFilter],
  );

  const activeNotes: Note[] = useMemo(
    () => orderedAll.filter((n) => !n.archived),
    [orderedAll],
  );
  const archivedNotes: Note[] = useMemo(
    () => orderedAll.filter((n) => n.archived),
    [orderedAll],
  );
  const pinnedActiveCount = useMemo(
    () => activeNotes.filter((n) => n.pinned).length,
    [activeNotes],
  );

  const totalStats = useMemo(() => computeTotalStats(activeNotes), [activeNotes]);

  const visibleIds = useMemo(() => visibleNotes.map((n) => n.id), [visibleNotes]);

  const activeFocusNote = useMemo(() => {
    const exact = visibleNotes.find((n) => n.id === focusedId);
    if (exact) return exact;
    return visibleNotes[0] ?? null;
  }, [visibleNotes, focusedId]);

  const handleCreateNote = (color: NoteColor = 'paper'): void => {
    if (notes.length >= MAX_NOTES) {
      announce(ui.maxNotesWarning);
      return;
    }
    const created = createNote({
      id: nextId('note'),
      title: '',
      content: '',
      color,
      pinned: false,
      order: nextOrder(notes),
    });
    setNotes((prev) => [...prev, created]);
    setArchivedFilter('active');
    setColorFilter('all');
    setQuery('');
    setFocusedId(created.id);
    setCopyFallbackText(null);
    announce(ui.toastCreated);
  };

  const handleUpdateNote = (
    id: string,
    patch: Partial<Pick<Note, 'title' | 'content' | 'color' | 'pinned' | 'archived'>>,
  ): void => {
    setNotes((prev) => updateNote(prev, id, patch));
  };

  const handleToggleArchive = (note: Note): void => {
    const nextArchived = !note.archived;
    handleUpdateNote(note.id, { archived: nextArchived, pinned: nextArchived ? false : note.pinned });
    announce(nextArchived ? ui.toastArchived : ui.toastRestored);
  };

  const handleDeleteNote = (note: Note): void => {
    setLastDeleted(note);
    setNotes((prev) => deleteNote(prev, note.id));
  };

  const handleUndoDelete = (): void => {
    if (!lastDeleted) return;
    const restored = lastDeleted;
    setLastDeleted(null);
    setNotes((prev) => {
      if (prev.length >= MAX_NOTES || prev.some((n) => n.id === restored.id)) return prev;
      return sortNotes([...prev, restored]).map((n, idx) => ({ ...n, order: idx }));
    });
    setFocusedId(restored.id);
  };

  const handleDuplicate = (targetId: string): void => {
    if (notes.length >= MAX_NOTES) {
      announce(ui.maxNotesWarning);
      return;
    }
    const cloneId = nextId('copy');
    setNotes((prev) => duplicateNote(prev, targetId, cloneId, ui.copySuffix));
    setFocusedId(cloneId);
    announce(ui.toastDuplicated);
  };

  const handleReorder = (targetId: string, direction: 'left' | 'right'): void => {
    setNotes((prev) => reorderNote(prev, targetId, direction, visibleIds));
  };

  const handleTransform = (note: Note, transform: NoteTransform): void => {
    const transformed = applyTransform(note.content, transform);
    handleUpdateNote(note.id, { content: transformed });
    const labelKey = TRANSFORM_LABEL_KEYS[transform].label;
    announce(`${ui.toastTransformed} ${ui[labelKey]}`);
  };

  const copyTextSafely = async (
    text: string,
    markerId: string,
    successMsg: string,
  ): Promise<void> => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(markerId);
      setCopyFallbackText(null);
      announce(successMsg);
    } catch {
      setCopyFallbackText(text);
    }
  };

  const handleCopySingle = (note: Note): void => {
    const header = note.title.trim();
    const text = header ? `${header}\n\n${note.content}` : note.content;
    void copyTextSafely(text, note.id, ui.toastCopiedNote);
  };

  const handleCopyAllMarkdown = (): void => {
    const source = visibleNotes.length > 0 ? visibleNotes : activeNotes;
    const md = formatAllNotesAsMarkdown(source, {
      heading: ui.mdBundleHeading,
      untitled: ui.untitledNote,
      pinnedTag: ui.tagPinned,
      archivedTag: ui.tagArchived,
    });
    void copyTextSafely(md, '__all__', ui.toastCopiedAll);
  };

  const handleDownloadSingle = (note: Note, ext: 'txt' | 'md'): void => {
    const baseName = slugifyFilename(note.title, 'note');
    if (ext === 'md') {
      const md = formatNoteAsMarkdown(note, {
        untitled: ui.untitledNote,
        pinnedTag: ui.tagPinned,
        archivedTag: ui.tagArchived,
      });
      triggerDownload(md, `${baseName}.md`, 'text/markdown');
      announce(ui.toastExportedMd);
    } else {
      const body = note.title.trim() ? `${note.title.trim()}\n\n${note.content}` : note.content;
      triggerDownload(body, `${baseName}.txt`, 'text/plain');
      announce(ui.toastExportedTxt);
    }
  };

  const handleDownloadAllMarkdown = (): void => {
    const source = orderedAll;
    const md = formatAllNotesAsMarkdown(source, {
      heading: ui.mdBundleHeading,
      untitled: ui.untitledNote,
      pinnedTag: ui.tagPinned,
      archivedTag: ui.tagArchived,
    });
    triggerDownload(md, 'clipboard-scratchpad-notes.md', 'text/markdown');
    announce(ui.toastExportedMd);
  };

  const handleExportJson = (): void => {
    const payload = serializeBackupJson(notes);
    triggerDownload(payload, 'clipboard-scratchpad-backup.json', 'application/json');
    announce(ui.toastExportedJson);
  };

  const handleImportFile = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      setImportError(ui.errPayloadTooLarge);
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      setImportRaw(result);
      setImportError(null);
    };
    reader.onerror = () => {
      setImportError(ui.errReadFile);
    };
    reader.readAsText(file, 'utf-8');
    event.target.value = '';
  };

  const handleApplyImport = (): void => {
    if (!importRaw.trim()) {
      setImportError(ui.errEmptyPaste);
      return;
    }
    const parsed = parseBackupJson(importRaw);
    if (!parsed.ok) {
      setImportError(ui[ERROR_KEYS[parsed.code]]);
      return;
    }
    if (importMode === 'replace') {
      setNotes(parsed.notes);
      setFocusedId(parsed.notes[0]?.id ?? '');
      setArchivedFilter('active');
      setColorFilter('all');
      setQuery('');
      setLastDeleted(null);
      setImportError(null);
      setImportRaw('');
      setImportOpen(false);
      announce(ui.toastImportedReplace);
      return;
    }

    const merged = mergeNotes(notes, parsed.notes, (seed) => nextId(seed.slice(0, 12)));
    setNotes(merged.notes);
    setImportError(null);
    setImportRaw('');
    setImportOpen(false);
    const msg = `${ui.toastImportedMerge} ${formatNumber(lang, merged.added, { maximumFractionDigits: 0 })}${
      merged.truncated ? ` — ${ui.toastImportedTruncated}` : ''
    }`;
    announce(msg);
  };

  const handleResetDemo = (): void => {
    const starters = buildStarterNotes(makeStarterSeeds(ui));
    setNotes(starters);
    setFocusedId(starters[0]?.id ?? '');
    setQuery('');
    setColorFilter('all');
    setArchivedFilter('active');
    setLastDeleted(null);
    setCopyFallbackText(null);
    announce(ui.toastReset);
  };

  const canMoveWithinGroup = (note: Note): { left: boolean; right: boolean } => {
    const group: Note[] = visibleNotes.filter(
      (n) => n.pinned === note.pinned && n.archived === note.archived,
    );
    const idx = group.findIndex((n) => n.id === note.id);
    return {
      left: idx > 0,
      right: idx >= 0 && idx < group.length - 1,
    };
  };

  const renderColorSwatches = (note: Note, compact = false) => (
    <div
      role="group"
      aria-label={ui.colorGroupAria}
      style={{ display: 'flex', alignItems: 'center', gap: compact ? '0.3rem' : '0.4rem', flexWrap: 'wrap' }}
    >
      {NOTE_COLORS.map((color) => {
        const theme = COLOR_THEMES[color];
        const selected = note.color === color;
        return (
          <button
            key={color}
            type="button"
            aria-label={ui[COLOR_LABEL_KEYS[color]]}
            aria-pressed={selected}
            title={ui[COLOR_LABEL_KEYS[color]]}
            onClick={() => handleUpdateNote(note.id, { color })}
            style={{
              width: compact ? '16px' : '20px',
              height: compact ? '16px' : '20px',
              borderRadius: '999px',
              border: selected ? '2px solid currentColor' : `1px solid ${theme.border}`,
              backgroundColor: theme.accent,
              opacity: selected ? 1 : 0.72,
              cursor: 'pointer',
              padding: 0,
              flexShrink: 0,
              boxShadow: selected ? '0 0 0 2px color-mix(in srgb, currentColor 22%, transparent)' : 'none',
            }}
          />
        );
      })}
    </div>
  );

  const renderTransformBar = (note: Note, compact = false) => (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '0.3rem',
      }}
    >
      <span
        className="meta"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.2rem',
          fontSize: '0.72rem',
          marginInlineEnd: '0.15rem',
        }}
      >
        <IconWand size={13} aria-hidden="true" />
        {!compact && ui.transformsLabel}
      </span>
      {NOTE_TRANSFORMS.map((tf) => (
        <button
          key={tf}
          type="button"
          className="btn"
          title={ui[TRANSFORM_LABEL_KEYS[tf].title]}
          onClick={() => handleTransform(note, tf)}
          style={{
            padding: compact ? '0.2rem 0.45rem' : '0.3rem 0.6rem',
            fontSize: compact ? '0.72rem' : '0.78rem',
            minHeight: 'auto',
            lineHeight: 1.25,
          }}
        >
          {ui[TRANSFORM_LABEL_KEYS[tf].label]}
        </button>
      ))}
    </div>
  );

  const MovePrevIcon = isRtl ? IconArrowRight : IconArrowLeft;
  const MoveNextIcon = isRtl ? IconArrowLeft : IconArrowRight;

  return (
    <div className="stack" style={{ gap: '1rem' }}>
      {/* Privacy Banner + Live Global Counters */}
      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.75rem',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.28rem 0.65rem',
                borderRadius: '999px',
                fontSize: '0.78rem',
                fontWeight: 600,
                backgroundColor: 'color-mix(in srgb, #15803d 14%, transparent)',
                border: '1px solid color-mix(in srgb, #15803d 35%, transparent)',
                color: 'inherit',
                whiteSpace: 'nowrap',
              }}
            >
              <IconShieldLock size={15} aria-hidden="true" />
              {ui.privacyBadge}
            </span>
            <span className="meta" style={{ fontSize: '0.84rem' }}>
              {ui.privacyDetail}
            </span>
          </div>

          <div
            role="group"
            aria-label={ui.viewToggleAria}
            style={{ display: 'inline-flex', gap: '0.35rem', flexShrink: 0 }}
          >
            <button
              type="button"
              className={viewMode === 'grid' ? 'btn primary' : 'btn'}
              aria-pressed={viewMode === 'grid'}
              onClick={() => setViewMode('grid')}
              style={{ padding: '0.4rem 0.7rem', fontSize: '0.82rem' }}
            >
              <IconLayoutGrid size={16} aria-hidden="true" />
              {ui.viewGrid}
            </button>
            <button
              type="button"
              className={viewMode === 'focus' ? 'btn primary' : 'btn'}
              aria-pressed={viewMode === 'focus'}
              onClick={() => {
                if (visibleNotes.length > 0 && !visibleNotes.some((n) => n.id === focusedId)) {
                  setFocusedId(visibleNotes[0].id);
                }
                setViewMode('focus');
              }}
              style={{ padding: '0.4rem 0.7rem', fontSize: '0.82rem' }}
            >
              <IconMaximize size={16} aria-hidden="true" />
              {ui.viewFocus}
            </button>
          </div>
        </div>

        {/* Summary Stats */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(105px, 1fr))',
            gap: '0.6rem',
          }}
        >
          <div className="stat" style={{ padding: '0.55rem 0.7rem' }}>
            <span className="meta" style={{ fontSize: '0.72rem' }}>{ui.statNotes}</span>
            <strong style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.05rem' }}>
              {formatNumber(lang, activeNotes.length, { maximumFractionDigits: 0 })}
            </strong>
          </div>
          <div className="stat" style={{ padding: '0.55rem 0.7rem' }}>
            <span className="meta" style={{ fontSize: '0.72rem' }}>{ui.statPinned}</span>
            <strong style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.05rem' }}>
              {formatNumber(lang, pinnedActiveCount, { maximumFractionDigits: 0 })}
            </strong>
          </div>
          <div className="stat" style={{ padding: '0.55rem 0.7rem' }}>
            <span className="meta" style={{ fontSize: '0.72rem' }}>{ui.statWords}</span>
            <strong style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.05rem' }}>
              {formatNumber(lang, totalStats.words, { maximumFractionDigits: 0 })}
            </strong>
          </div>
          <div className="stat" style={{ padding: '0.55rem 0.7rem' }}>
            <span className="meta" style={{ fontSize: '0.72rem' }}>{ui.statChars}</span>
            <strong style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.05rem' }}>
              {formatNumber(lang, totalStats.chars, { maximumFractionDigits: 0 })}
            </strong>
          </div>
          <div className="stat" style={{ padding: '0.55rem 0.7rem' }}>
            <span className="meta" style={{ fontSize: '0.72rem' }}>{ui.statLines}</span>
            <strong style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.05rem' }}>
              {formatNumber(lang, totalStats.lines, { maximumFractionDigits: 0 })}
            </strong>
          </div>
          <div className="stat" style={{ padding: '0.55rem 0.7rem' }}>
            <span className="meta" style={{ fontSize: '0.72rem' }}>{ui.statReadTime}</span>
            <strong style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.05rem' }}>
              {formatReadTime(lang, totalStats.readingSeconds, totalStats.readingMinutes, ui)}
            </strong>
          </div>
        </div>

        {/* Workspace Actions */}
        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn primary"
            disabled={notes.length >= MAX_NOTES}
            onClick={() => handleCreateNote('paper')}
          >
            <IconPlus size={17} aria-hidden="true" />
            {ui.btnNewNote}
          </button>
          <button type="button" className="btn" onClick={handleCopyAllMarkdown}>
            {copiedId === '__all__' ? (
              <IconCheck size={16} aria-hidden="true" />
            ) : (
              <IconCopy size={16} aria-hidden="true" />
            )}
            {copiedId === '__all__' ? common.copied : ui.btnCopyAllMd}
          </button>
          <button type="button" className="btn" disabled={notes.length === 0} onClick={handleDownloadAllMarkdown}>
            <IconDownload size={16} aria-hidden="true" />
            {ui.btnDownloadAllMd}
          </button>
          <button type="button" className="btn" disabled={notes.length === 0} onClick={handleExportJson}>
            <IconFileText size={16} aria-hidden="true" />
            {ui.btnExportJson}
          </button>
          <button
            type="button"
            className="btn"
            aria-expanded={importOpen}
            onClick={() => {
              setImportOpen((v) => !v);
              setImportError(null);
            }}
          >
            <IconUpload size={16} aria-hidden="true" />
            {ui.btnImportJson}
          </button>
          <button type="button" className="btn" onClick={handleResetDemo}>
            <IconRefresh size={16} aria-hidden="true" />
            {ui.btnResetDemo}
          </button>
        </div>

        {notes.length >= MAX_NOTES && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.55rem 0.8rem',
              borderRadius: '0.5rem',
              border: '1px solid color-mix(in srgb, #d97706 40%, transparent)',
              backgroundColor: 'color-mix(in srgb, #f59e0b 12%, transparent)',
              fontSize: '0.84rem',
            }}
          >
            <IconAlertTriangle size={16} aria-hidden="true" />
            <span>{ui.maxNotesWarning}</span>
          </div>
        )}

        {/* Filter Bar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.75rem',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: '0.5rem',
            borderTop: '1px solid color-mix(in srgb, currentColor 12%, transparent)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: '1 1 220px', minWidth: 0 }}>
            <label htmlFor={searchInputId} className="meta" style={{ whiteSpace: 'nowrap', fontSize: '0.82rem' }}>
              {ui.searchLabel}
            </label>
            <input
              id={searchInputId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={ui.searchPlaceholder}
              style={{ width: '100%', minWidth: 0 }}
            />
            {query && (
              <button
                type="button"
                className="btn"
                onClick={() => setQuery('')}
                style={{ padding: '0.35rem 0.6rem', fontSize: '0.78rem', flexShrink: 0 }}
              >
                {ui.clearSearch}
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
            <span className="meta" style={{ fontSize: '0.8rem' }}>{ui.filterColorLabel}</span>
            <button
              type="button"
              className={colorFilter === 'all' ? 'btn primary' : 'btn'}
              aria-pressed={colorFilter === 'all'}
              onClick={() => setColorFilter('all')}
              style={{ padding: '0.28rem 0.55rem', fontSize: '0.76rem', minHeight: 'auto' }}
            >
              {ui.filterAllColors}
            </button>
            {NOTE_COLORS.map((color) => {
              const theme = COLOR_THEMES[color];
              const selected = colorFilter === color;
              return (
                <button
                  key={color}
                  type="button"
                  aria-label={ui[COLOR_LABEL_KEYS[color]]}
                  aria-pressed={selected}
                  title={ui[COLOR_LABEL_KEYS[color]]}
                  onClick={() => setColorFilter(selected ? 'all' : color)}
                  style={{
                    width: '20px',
                    height: '20px',
                    borderRadius: '999px',
                    border: selected ? '2px solid currentColor' : `1px solid ${theme.border}`,
                    backgroundColor: theme.accent,
                    opacity: selected ? 1 : 0.68,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                />
              );
            })}
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span className="meta" style={{ fontSize: '0.8rem' }}>{ui.filterStatusLabel}</span>
            <button
              type="button"
              className={archivedFilter === 'active' ? 'btn primary' : 'btn'}
              aria-pressed={archivedFilter === 'active'}
              onClick={() => setArchivedFilter('active')}
              style={{ padding: '0.28rem 0.58rem', fontSize: '0.76rem', minHeight: 'auto' }}
            >
              {ui.statusActive} ({formatNumber(lang, activeNotes.length, { maximumFractionDigits: 0 })})
            </button>
            <button
              type="button"
              className={archivedFilter === 'archived' ? 'btn primary' : 'btn'}
              aria-pressed={archivedFilter === 'archived'}
              onClick={() => setArchivedFilter('archived')}
              style={{ padding: '0.28rem 0.58rem', fontSize: '0.76rem', minHeight: 'auto' }}
            >
              {ui.statusArchived} ({formatNumber(lang, archivedNotes.length, { maximumFractionDigits: 0 })})
            </button>
          </div>
        </div>
      </section>

      {/* Collapsible Import JSON Panel */}
      {importOpen && (
        <section className="panel stack" style={{ gap: '0.75rem' }}>
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{ui.importHeading}</strong>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setImportOpen(false);
                setImportError(null);
              }}
              style={{ padding: '0.3rem 0.65rem', fontSize: '0.8rem' }}
            >
              {ui.btnCancelImport}
            </button>
          </div>
          <p className="meta" style={{ margin: 0, fontSize: '0.85rem' }}>
            {ui.importSubtext}
          </p>

          <div className="pair" style={{ gap: '0.75rem', alignItems: 'end' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
              <span className="meta" style={{ fontSize: '0.8rem' }}>{ui.importModeLabel}</span>
              <select
                value={importMode}
                onChange={(e) => setImportMode(e.target.value === 'replace' ? 'replace' : 'merge')}
              >
                <option value="merge">{ui.importModeMerge}</option>
                <option value="replace">{ui.importModeReplace}</option>
              </select>
            </label>
            <label htmlFor={importFileId} style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
              <span className="meta" style={{ fontSize: '0.8rem' }}>{ui.importFileLabel}</span>
              <input
                ref={fileInputRef}
                id={importFileId}
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
              />
            </label>
          </div>

          <label htmlFor={importPasteId} style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
            <span className="meta" style={{ fontSize: '0.8rem' }}>{ui.importPasteLabel}</span>
            <textarea
              id={importPasteId}
              rows={5}
              value={importRaw}
              onChange={(e) => {
                setImportRaw(e.target.value);
                if (importError) setImportError(null);
              }}
              placeholder={ui.importPastePlaceholder}
              style={{
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                fontSize: '0.8rem',
                direction: 'ltr',
              }}
            />
          </label>

          {importError && (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.6rem 0.8rem',
                borderRadius: '0.5rem',
                border: '1px solid color-mix(in srgb, #e11d48 40%, transparent)',
                backgroundColor: 'color-mix(in srgb, #f43f5e 12%, transparent)',
                fontSize: '0.84rem',
              }}
            >
              <IconAlertTriangle size={16} aria-hidden="true" />
              <span>{importError}</span>
            </div>
          )}

          <div className="actions">
            <button type="button" className="btn primary" onClick={handleApplyImport}>
              <IconUpload size={16} aria-hidden="true" />
              {ui.btnApplyImport}
            </button>
          </div>
        </section>
      )}

      {/* Undo Delete Banner */}
      {lastDeleted && (
        <div
          role="alert"
          className="panel row"
          style={{
            flexWrap: 'wrap',
            gap: '0.65rem',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderColor: 'color-mix(in srgb, #d97706 42%, transparent)',
            backgroundColor: 'color-mix(in srgb, #f59e0b 10%, transparent)',
          }}
        >
          <span style={{ fontSize: '0.88rem' }}>
            {ui.undoDeletePrompt}{' '}
            <strong>{lastDeleted.title.trim() || ui.untitledNote}</strong>
          </span>
          <div style={{ display: 'flex', gap: '0.45rem' }}>
            <button type="button" className="btn primary" onClick={handleUndoDelete}>
              {ui.btnUndo}
            </button>
            <button type="button" className="btn" onClick={() => setLastDeleted(null)}>
              {ui.btnDismiss}
            </button>
          </div>
        </div>
      )}

      {/* Clipboard Fallback Box */}
      {copyFallbackText !== null && (
        <section className="panel stack" style={{ gap: '0.5rem' }}>
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="meta" style={{ fontSize: '0.84rem' }}>{ui.copyFallbackHeading}</span>
            <button
              type="button"
              className="btn"
              onClick={() => setCopyFallbackText(null)}
              style={{ padding: '0.25rem 0.55rem', fontSize: '0.78rem' }}
            >
              {ui.btnDismiss}
            </button>
          </div>
          <textarea
            readOnly
            rows={4}
            value={copyFallbackText}
            onFocus={(e) => e.target.select()}
            aria-label={common.copyManually}
          />
        </section>
      )}

      {/* Live Status Toast */}
      {toast && (
        <div
          aria-live="polite"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            alignSelf: 'flex-start',
            padding: '0.45rem 0.85rem',
            borderRadius: '999px',
            border: '1px solid color-mix(in srgb, currentColor 20%, transparent)',
            backgroundColor: 'color-mix(in srgb, currentColor 6%, transparent)',
            fontSize: '0.82rem',
          }}
        >
          <IconInfoCircle size={15} aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {/* Main Workspace: Empty State, Sticky Grid Board, or Focused Single-Note Editor */}
      {visibleNotes.length === 0 ? (
        <section className="panel stack" style={{ alignItems: 'flex-start', gap: '0.6rem', padding: '1.75rem' }}>
          <strong>{ui.emptyTitle}</strong>
          <p className="meta" style={{ margin: 0 }}>
            {archivedFilter === 'archived' ? ui.emptyArchivedHint : ui.emptyActiveHint}
          </p>
          <div className="actions">
            {(query || colorFilter !== 'all' || archivedFilter === 'archived') && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setQuery('');
                  setColorFilter('all');
                  setArchivedFilter('active');
                }}
              >
                {ui.btnShowAll}
              </button>
            )}
            <button type="button" className="btn primary" onClick={() => handleCreateNote('paper')}>
              <IconPlus size={16} aria-hidden="true" />
              {ui.btnNewNote}
            </button>
          </div>
        </section>
      ) : viewMode === 'grid' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))',
            gap: '1rem',
            alignItems: 'stretch',
          }}
        >
          {visibleNotes.map((note) => {
            const theme = COLOR_THEMES[note.color];
            const stats = computeStats(note.content);
            const moves = canMoveWithinGroup(note);
            const isCopied = copiedId === note.id;

            return (
              <article
                key={note.id}
                className="panel stack"
                style={{
                  gap: '0.6rem',
                  padding: '0.85rem',
                  minWidth: 0,
                  backgroundColor: theme.softBg,
                  border: `1px solid ${theme.border}`,
                  borderTop: `4px solid ${theme.accent}`,
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                {/* Header: title input + pin + focus */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
                  <input
                    type="text"
                    value={note.title}
                    maxLength={MAX_TITLE_LENGTH}
                    aria-label={ui.noteTitlePlaceholder}
                    placeholder={ui.noteTitlePlaceholder}
                    onChange={(e) => handleUpdateNote(note.id, { title: e.target.value })}
                    style={{
                      flex: '1 1 auto',
                      minWidth: 0,
                      fontWeight: 600,
                      fontSize: '0.96rem',
                      padding: '0.35rem 0.5rem',
                      backgroundColor: 'color-mix(in srgb, currentColor 4%, transparent)',
                      borderColor: 'color-mix(in srgb, currentColor 14%, transparent)',
                    }}
                  />
                  {!note.archived && (
                    <button
                      type="button"
                      className="btn"
                      aria-label={note.pinned ? ui.unpinAction : ui.pinAction}
                      aria-pressed={note.pinned}
                      title={note.pinned ? ui.unpinAction : ui.pinAction}
                      onClick={() => handleUpdateNote(note.id, { pinned: !note.pinned })}
                      style={{
                        padding: '0.35rem',
                        minHeight: 'auto',
                        flexShrink: 0,
                        color: note.pinned ? theme.accent : 'inherit',
                      }}
                    >
                      {note.pinned ? (
                        <IconStarFilled size={16} aria-hidden="true" />
                      ) : (
                        <IconStar size={16} aria-hidden="true" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn"
                    aria-label={ui.expandAction}
                    title={ui.expandAction}
                    onClick={() => {
                      setFocusedId(note.id);
                      setViewMode('focus');
                    }}
                    style={{ padding: '0.35rem', minHeight: 'auto', flexShrink: 0 }}
                  >
                    <IconMaximize size={15} aria-hidden="true" />
                  </button>
                </div>

                {/* Color swatches row */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {renderColorSwatches(note, true)}
                  {note.pinned && (
                    <span
                      className="meta"
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        color: theme.accent,
                      }}
                    >
                      {ui.tagPinned}
                    </span>
                  )}
                </div>

                {/* Body Editor */}
                <textarea
                  value={note.content}
                  maxLength={MAX_CONTENT_LENGTH}
                  rows={7}
                  aria-label={ui.noteContentPlaceholder}
                  placeholder={ui.noteContentPlaceholder}
                  onChange={(e) => handleUpdateNote(note.id, { content: e.target.value })}
                  style={{
                    width: '100%',
                    minHeight: '148px',
                    resize: 'vertical',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                    fontSize: '0.84rem',
                    lineHeight: 1.55,
                    padding: '0.55rem 0.65rem',
                    backgroundColor: 'color-mix(in srgb, currentColor 3%, transparent)',
                    borderColor: 'color-mix(in srgb, currentColor 14%, transparent)',
                    flex: '1 1 auto',
                  }}
                />

                {/* Instant Text Transforms */}
                {renderTransformBar(note, true)}

                {/* Per-note live stats */}
                <div
                  className="meta"
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.55rem',
                    fontSize: '0.74rem',
                    fontVariantNumeric: 'tabular-nums',
                    paddingTop: '0.2rem',
                    borderTop: '1px solid color-mix(in srgb, currentColor 10%, transparent)',
                  }}
                >
                  <span>
                    {formatNumber(lang, stats.words, { maximumFractionDigits: 0 })} {ui.statWords}
                  </span>
                  <span>
                    {formatNumber(lang, stats.chars, { maximumFractionDigits: 0 })} {ui.statChars}
                  </span>
                  <span>
                    {formatNumber(lang, stats.lines, { maximumFractionDigits: 0 })} {ui.statLines}
                  </span>
                  <span>
                    {formatReadTime(lang, stats.readingSeconds, stats.readingMinutes, ui)}
                  </span>
                </div>

                {/* Card footer actions */}
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.3rem',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'inline-flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn"
                      disabled={!moves.left}
                      aria-label={ui.moveLeftAction}
                      title={ui.moveLeftAction}
                      onClick={() => handleReorder(note.id, 'left')}
                      style={{ padding: '0.28rem 0.42rem', minHeight: 'auto' }}
                    >
                      <MovePrevIcon size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={!moves.right}
                      aria-label={ui.moveRightAction}
                      title={ui.moveRightAction}
                      onClick={() => handleReorder(note.id, 'right')}
                      style={{ padding: '0.28rem 0.42rem', minHeight: 'auto' }}
                    >
                      <MoveNextIcon size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.copyNoteAction}
                      title={ui.copyNoteAction}
                      onClick={() => handleCopySingle(note)}
                      style={{ padding: '0.28rem 0.5rem', minHeight: 'auto', fontSize: '0.74rem' }}
                    >
                      {isCopied ? (
                        <IconCheck size={14} aria-hidden="true" />
                      ) : (
                        <IconCopy size={14} aria-hidden="true" />
                      )}
                      {isCopied ? common.copied : common.copy}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={notes.length >= MAX_NOTES}
                      aria-label={ui.duplicateAction}
                      title={ui.duplicateAction}
                      onClick={() => handleDuplicate(note.id)}
                      style={{ padding: '0.28rem 0.42rem', minHeight: 'auto' }}
                    >
                      <IconSparkles size={14} aria-hidden="true" />
                    </button>
                  </div>

                  <div style={{ display: 'inline-flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn"
                      title={common.download}
                      onClick={() => handleDownloadSingle(note, 'txt')}
                      style={{ padding: '0.28rem 0.45rem', minHeight: 'auto', fontSize: '0.72rem' }}
                    >
                      {ui.downloadTxtAction}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      title={common.download}
                      onClick={() => handleDownloadSingle(note, 'md')}
                      style={{ padding: '0.28rem 0.45rem', minHeight: 'auto', fontSize: '0.72rem' }}
                    >
                      {ui.downloadMdAction}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      title={note.archived ? ui.restoreAction : ui.archiveAction}
                      onClick={() => handleToggleArchive(note)}
                      style={{ padding: '0.28rem 0.45rem', minHeight: 'auto', fontSize: '0.72rem' }}
                    >
                      {note.archived ? ui.restoreAction : ui.archiveAction}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      aria-label={ui.deleteAction}
                      title={ui.deleteAction}
                      onClick={() => handleDeleteNote(note)}
                      style={{ padding: '0.28rem 0.42rem', minHeight: 'auto', color: '#e11d48' }}
                    >
                      <IconTrash size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Focused Single-Note Editor */
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '1rem',
            alignItems: 'flex-start',
          }}
        >
          <aside
            className="panel stack"
            aria-label={ui.focusSidebarAria}
            style={{
              gap: '0.45rem',
              padding: '0.75rem',
              flex: '1 1 230px',
              minWidth: 0,
              maxWidth: '100%',
            }}
          >
            <button
              type="button"
              className="btn"
              onClick={() => setViewMode('grid')}
              style={{ justifyContent: 'flex-start', fontSize: '0.82rem' }}
            >
              <MovePrevIcon size={15} aria-hidden="true" />
              {ui.backToGrid}
            </button>
            <div className="stack" style={{ gap: '0.35rem', maxHeight: '520px', overflowY: 'auto' }}>
              {visibleNotes.map((note) => {
                const theme = COLOR_THEMES[note.color];
                const selected = activeFocusNote?.id === note.id;
                const s = computeStats(note.content);
                return (
                  <button
                    key={note.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setFocusedId(note.id)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      gap: '0.2rem',
                      textAlign: 'start',
                      padding: '0.55rem 0.65rem',
                      borderRadius: '0.5rem',
                      border: selected ? `2px solid ${theme.accent}` : `1px solid ${theme.border}`,
                      backgroundColor: selected ? theme.softBg : 'transparent',
                      cursor: 'pointer',
                      color: 'inherit',
                      width: '100%',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', width: '100%' }}>
                      <span
                        aria-hidden="true"
                        style={{
                          width: '9px',
                          height: '9px',
                          borderRadius: '999px',
                          backgroundColor: theme.accent,
                          flexShrink: 0,
                        }}
                      />
                      <strong
                        style={{
                          fontSize: '0.85rem',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          flex: '1 1 auto',
                        }}
                      >
                        {note.title.trim() || ui.untitledNote}
                      </strong>
                      {note.pinned && <IconStarFilled size={13} aria-hidden="true" style={{ color: theme.accent, flexShrink: 0 }} />}
                    </div>
                    <span className="meta" style={{ fontSize: '0.73rem', fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, s.words, { maximumFractionDigits: 0 })} {ui.statWords} ·{' '}
                      {formatReadTime(lang, s.readingSeconds, s.readingMinutes, ui)}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          {activeFocusNote ? (
            (() => {
              const note = activeFocusNote;
              const theme = COLOR_THEMES[note.color];
              const stats = computeStats(note.content);
              const isCopied = copiedId === note.id;

              return (
                <section
                  className="panel stack"
                  style={{
                    gap: '0.85rem',
                    minWidth: 0,
                    maxWidth: '100%',
                    flex: '999 1 300px',
                    backgroundColor: theme.softBg,
                    border: `1px solid ${theme.border}`,
                    borderTop: `4px solid ${theme.accent}`,
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                    <input
                      type="text"
                      value={note.title}
                      maxLength={MAX_TITLE_LENGTH}
                      aria-label={ui.noteTitlePlaceholder}
                      placeholder={ui.noteTitlePlaceholder}
                      onChange={(e) => handleUpdateNote(note.id, { title: e.target.value })}
                      style={{
                        flex: '1 1 220px',
                        minWidth: 0,
                        fontSize: '1.15rem',
                        fontWeight: 700,
                        padding: '0.45rem 0.65rem',
                        backgroundColor: 'color-mix(in srgb, currentColor 4%, transparent)',
                      }}
                    />
                    {!note.archived && (
                      <button
                        type="button"
                        className="btn"
                        aria-label={note.pinned ? ui.unpinAction : ui.pinAction}
                        aria-pressed={note.pinned}
                        onClick={() => handleUpdateNote(note.id, { pinned: !note.pinned })}
                        style={{ color: note.pinned ? theme.accent : 'inherit' }}
                      >
                        {note.pinned ? (
                          <IconStarFilled size={16} aria-hidden="true" />
                        ) : (
                          <IconStar size={16} aria-hidden="true" />
                        )}
                        {note.pinned ? ui.unpinAction : ui.pinAction}
                      </button>
                    )}
                  </div>

                  {renderColorSwatches(note, false)}

                  {renderTransformBar(note, false)}

                  <textarea
                    value={note.content}
                    maxLength={MAX_CONTENT_LENGTH}
                    rows={16}
                    aria-label={ui.noteContentPlaceholder}
                    placeholder={ui.noteContentPlaceholder}
                    onChange={(e) => handleUpdateNote(note.id, { content: e.target.value })}
                    style={{
                      width: '100%',
                      minHeight: '340px',
                      resize: 'vertical',
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                      fontSize: '0.92rem',
                      lineHeight: 1.65,
                      padding: '0.75rem 0.85rem',
                      backgroundColor: 'color-mix(in srgb, currentColor 3%, transparent)',
                    }}
                  />

                  {/* Detailed stats strip */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                      gap: '0.5rem',
                    }}
                  >
                    <div className="stat" style={{ padding: '0.45rem 0.65rem' }}>
                      <span className="meta" style={{ fontSize: '0.72rem' }}>{ui.statWords}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(lang, stats.words, { maximumFractionDigits: 0 })}
                      </strong>
                    </div>
                    <div className="stat" style={{ padding: '0.45rem 0.65rem' }}>
                      <span className="meta" style={{ fontSize: '0.72rem' }}>{ui.statChars}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(lang, stats.chars, { maximumFractionDigits: 0 })}
                      </strong>
                    </div>
                    <div className="stat" style={{ padding: '0.45rem 0.65rem' }}>
                      <span className="meta" style={{ fontSize: '0.72rem' }}>{ui.statCharsNoSpaces}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(lang, stats.charsNoSpaces, { maximumFractionDigits: 0 })}
                      </strong>
                    </div>
                    <div className="stat" style={{ padding: '0.45rem 0.65rem' }}>
                      <span className="meta" style={{ fontSize: '0.72rem' }}>{ui.statLines}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(lang, stats.lines, { maximumFractionDigits: 0 })}
                      </strong>
                    </div>
                    <div className="stat" style={{ padding: '0.45rem 0.65rem' }}>
                      <span className="meta" style={{ fontSize: '0.72rem' }}>{ui.statNonEmptyLines}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(lang, stats.nonEmptyLines, { maximumFractionDigits: 0 })}
                      </strong>
                    </div>
                    <div className="stat" style={{ padding: '0.45rem 0.65rem' }}>
                      <span className="meta" style={{ fontSize: '0.72rem' }}>{ui.statReadTime}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatReadTime(lang, stats.readingSeconds, stats.readingMinutes, ui)}
                      </strong>
                    </div>
                  </div>

                  <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                    <button type="button" className="btn primary" onClick={() => handleCopySingle(note)}>
                      {isCopied ? (
                        <IconCheck size={16} aria-hidden="true" />
                      ) : (
                        <IconCopy size={16} aria-hidden="true" />
                      )}
                      {isCopied ? common.copied : ui.copyNoteAction}
                    </button>
                    <button type="button" className="btn" onClick={() => handleDownloadSingle(note, 'txt')}>
                      <IconDownload size={16} aria-hidden="true" />
                      {common.download} {ui.downloadTxtAction}
                    </button>
                    <button type="button" className="btn" onClick={() => handleDownloadSingle(note, 'md')}>
                      <IconDownload size={16} aria-hidden="true" />
                      {common.download} {ui.downloadMdAction}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={notes.length >= MAX_NOTES}
                      onClick={() => handleDuplicate(note.id)}
                    >
                      <IconSparkles size={16} aria-hidden="true" />
                      {ui.duplicateAction}
                    </button>
                    <button type="button" className="btn" onClick={() => handleToggleArchive(note)}>
                      {note.archived ? ui.restoreAction : ui.archiveAction}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => handleDeleteNote(note)}
                      style={{ color: '#e11d48' }}
                    >
                      <IconTrash size={16} aria-hidden="true" />
                      {ui.deleteAction}
                    </button>
                  </div>
                </section>
              );
            })()
          ) : (
            <section className="panel" style={{ flex: '999 1 300px', minWidth: 0 }}>
              <p className="meta" style={{ margin: 0 }}>{ui.focusEmpty}</p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
