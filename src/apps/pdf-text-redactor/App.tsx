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
  IconAlertTriangle,
  IconArrowBackUp,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconCode,
  IconDownload,
  IconEraser,
  IconEye,
  IconEyeOff,
  IconFileDownload,
  IconFileText,
  IconFileTypePdf,
  IconInfoCircle,
  IconLock,
  IconRefresh,
  IconRestore,
  IconRotateClockwise2,
  IconSearch,
  IconShieldCheck,
  IconShieldLock,
  IconSparkles,
  IconTable,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  RedactorPdfError,
  exportRedactedPdf,
  generateSampleConfidentialPdf,
  loadPdfForRedaction,
  type ExportRedactedResult,
  type LoadedPdfDocument,
} from './pdfOps';
import {
  DEFAULT_DETECTION_OPTIONS,
  DEFAULT_DPI,
  DEFAULT_STYLE_ID,
  DPI_OPTIONS,
  MAX_CUSTOM_PATTERN_LEN,
  MAX_PDF_BYTES,
  MAX_REDACTION_PAGES,
  REDACTION_CATEGORIES,
  REDACTION_STYLE_IDS,
  REDACTION_STYLE_PRESETS,
  buildAuditReport,
  canRedo,
  canUndo,
  clamp,
  createBoxFromPoints,
  createHistory,
  findSensitiveMatches,
  formatAuditCsv,
  formatAuditJson,
  formatAuditMarkdown,
  mergeMatchesIntoBoxes,
  normalizeRect,
  pushHistory,
  redoHistory,
  sanitizeReportBasename,
  undoHistory,
  type DpiOption,
  type HistoryState,
  type NormalizedPoint,
  type NormalizedRect,
  type RedactionBox,
  type RedactionCategory,
  type RedactionStyleId,
  type SensitiveDetectionOptions,
} from './redactPdf';

type ResizeHandle = 'nw' | 'ne' | 'sw' | 'se';
type AuditTab = 'summary' | 'json' | 'csv' | 'md';

type InteractionState =
  | {
      kind: 'draw';
      pointerId: number;
      start: NormalizedPoint;
      current: NormalizedPoint;
    }
  | {
      kind: 'resize';
      pointerId: number;
      boxId: string;
      handle: ResizeHandle;
      origin: NormalizedRect;
      draft: NormalizedRect;
    };

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [key, val] of Object.entries(vars)) {
    out = out.replaceAll(`{${key}}`, String(val));
  }
  return out;
}

function downloadBytes(bytes: Uint8Array, filename: string, mime: string): void {
  const copy = new Uint8Array(bytes);
  const blob = new Blob([copy], { type: mime });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}

function downloadText(text: string, filename: string, mime: string): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const manualSeqRef = useRef(0);

  const [sourceBytes, setSourceBytes] = useState<Uint8Array | null>(null);
  const [sourceName, setSourceName] = useState<string>('');
  const [doc, setDoc] = useState<LoadedPdfDocument | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);

  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadProgress, setLoadProgress] = useState<{ current: number; total: number } | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(
    null,
  );

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [detectStatus, setDetectStatus] = useState<string | null>(null);
  const [regexError, setRegexError] = useState<'tooLong' | 'invalidRegex' | null>(null);

  const [detectOpts, setDetectOpts] = useState<SensitiveDetectionOptions>(DEFAULT_DETECTION_OPTIONS);
  const [activeStyle, setActiveStyle] = useState<RedactionStyleId>(DEFAULT_STYLE_ID);
  const [dpi, setDpi] = useState<DpiOption>(DEFAULT_DPI);

  const [history, setHistory] = useState<HistoryState<RedactionBox[]>>(() =>
    createHistory<RedactionBox[]>([]),
  );
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null);
  const [interaction, setInteraction] = useState<InteractionState | null>(null);

  const [exportResult, setExportResult] = useState<ExportRedactedResult | null>(null);
  const [auditTab, setAuditTab] = useState<AuditTab>('summary');

  const boxes = history.present;

  const categoryLabel = useCallback(
    (category: RedactionCategory): string => {
      switch (category) {
        case 'email':
          return ui.catEmail;
        case 'phone':
          return ui.catPhone;
        case 'ssn':
          return ui.catSsn;
        case 'card':
          return ui.catCard;
        case 'iban':
          return ui.catIban;
        case 'token':
          return ui.catToken;
        case 'ipv4':
          return ui.catIpv4;
        case 'dob':
          return ui.catDob;
        case 'custom':
          return ui.catCustom;
        case 'manual':
          return ui.catManual;
      }
    },
    [ui],
  );

  const styleLabel = useCallback(
    (style: RedactionStyleId): string => {
      switch (style) {
        case 'black':
          return ui.styleBlack;
        case 'white':
          return ui.styleWhite;
        case 'slate':
          return ui.styleSlate;
        case 'labeled':
          return ui.styleLabeled;
      }
    },
    [ui],
  );

  const translateError = useCallback(
    (err: unknown): string => {
      if (err instanceof RedactorPdfError) {
        switch (err.code) {
          case 'empty':
            return ui.errEmpty;
          case 'tooLarge':
            return ui.errTooLarge;
          case 'encrypted':
            return ui.errEncrypted;
          case 'corrupt':
            return ui.errCorrupt;
          case 'renderFailed':
            return ui.errRenderFailed;
          case 'exportFailed':
            return ui.errExportFailed;
          default:
            return ui.errGeneric;
        }
      }
      return ui.errGeneric;
    },
    [ui],
  );

  const commitBoxes = useCallback((next: RedactionBox[]) => {
    setHistory((prev) => pushHistory(prev, next));
    setExportResult(null);
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((prev) => (canUndo(prev) ? undoHistory(prev) : prev));
    setExportResult(null);
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => (canRedo(prev) ? redoHistory(prev) : prev));
    setExportResult(null);
  }, []);

  const handleDeleteBox = useCallback(
    (id: string) => {
      const next = boxes.filter((b) => b.id !== id);
      if (next.length === boxes.length) return;
      commitBoxes(next);
      if (selectedBoxId === id) setSelectedBoxId(null);
    },
    [boxes, commitBoxes, selectedBoxId],
  );

  const handleToggleBox = useCallback(
    (id: string) => {
      const next = boxes.map((b) => (b.id === id ? { ...b, enabled: !b.enabled } : b));
      commitBoxes(next);
    },
    [boxes, commitBoxes],
  );

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (inInput) return;

      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'z') {
        if (ev.shiftKey) {
          ev.preventDefault();
          handleRedo();
        } else {
          ev.preventDefault();
          handleUndo();
        }
        return;
      }
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'y') {
        ev.preventDefault();
        handleRedo();
        return;
      }
      if ((ev.key === 'Delete' || ev.key === 'Backspace') && selectedBoxId) {
        ev.preventDefault();
        handleDeleteBox(selectedBoxId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDeleteBox, handleRedo, handleUndo, selectedBoxId]);

  const loadBytes = useCallback(
    async (bytes: Uint8Array, filename: string, isSample = false) => {
      setErrorMsg(null);
      setNoticeMsg(null);
      setDetectStatus(null);
      setRegexError(null);
      setExportResult(null);
      setSelectedBoxId(null);
      setInteraction(null);

      if (bytes.byteLength === 0) {
        setErrorMsg(ui.errEmpty);
        return;
      }
      if (bytes.byteLength > MAX_PDF_BYTES) {
        setErrorMsg(ui.errTooLarge);
        return;
      }

      setIsLoading(true);
      setLoadProgress({ current: 0, total: 1 });
      try {
        const loaded = await loadPdfForRedaction(bytes, 120, (current, total) => {
          setLoadProgress({ current, total });
        });
        setSourceBytes(new Uint8Array(bytes));
        setSourceName(filename);
        setDoc(loaded);
        setCurrentPage(1);
        setHistory(createHistory<RedactionBox[]>([]));
        if (isSample) {
          setNoticeMsg(ui.sampleLoadedNotice);
        }
      } catch (err) {
        setErrorMsg(translateError(err));
      } finally {
        setIsLoading(false);
        setLoadProgress(null);
      }
    },
    [translateError, ui.errEmpty, ui.errTooLarge, ui.sampleLoadedNotice],
  );

  const handleFileSelected = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (file.type && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        setErrorMsg(ui.errInvalidType);
        return;
      }
      if (file.size === 0) {
        setErrorMsg(ui.errEmpty);
        return;
      }
      if (file.size > MAX_PDF_BYTES) {
        setErrorMsg(ui.errTooLarge);
        return;
      }
      const buf = new Uint8Array(await file.arrayBuffer());
      await loadBytes(buf, file.name, false);
    },
    [loadBytes, ui.errEmpty, ui.errInvalidType, ui.errTooLarge],
  );

  const handleInputChange = (ev: ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    void handleFileSelected(file);
    ev.target.value = '';
  };

  const handleDrop = (ev: DragEvent<HTMLDivElement>) => {
    ev.preventDefault();
    setIsDraggingFile(false);
    const file = ev.dataTransfer.files?.[0];
    void handleFileSelected(file);
  };

  const handleLoadSample = async () => {
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const sample = await generateSampleConfidentialPdf();
      await loadBytes(sample.bytes, sample.filename, true);
    } catch (err) {
      setErrorMsg(translateError(err));
      setIsLoading(false);
    }
  };

  const handleRunAutoDetect = () => {
    if (!doc) return;
    setDetectStatus(null);
    setRegexError(null);
    setErrorMsg(null);

    const result = findSensitiveMatches(doc.allTextRuns, detectOpts);
    if (result.regexError) {
      setRegexError(result.regexError);
      return;
    }
    if (result.matches.length === 0) {
      setDetectStatus(ui.autoDetectNone);
      return;
    }

    const merged = mergeMatchesIntoBoxes(boxes, result.matches, activeStyle);
    if (merged.addedCount === 0) {
      setDetectStatus(
        formatTemplate(ui.autoDetectDuplicates, { matched: result.matches.length }),
      );
      return;
    }

    commitBoxes(merged.boxes);
    setDetectStatus(
      formatTemplate(ui.autoDetectAdded, {
        added: merged.addedCount,
        matched: result.matches.length,
      }),
    );
  };

  const handleApplyStyleAll = () => {
    if (boxes.length === 0) return;
    const next = boxes.map((b) => ({ ...b, style: activeStyle }));
    commitBoxes(next);
  };

  const handleClearPage = () => {
    const next = boxes.filter((b) => b.pageNumber !== currentPage);
    if (next.length === boxes.length) return;
    commitBoxes(next);
    setSelectedBoxId(null);
  };

  const handleClearAll = () => {
    if (boxes.length === 0) return;
    commitBoxes([]);
    setSelectedBoxId(null);
  };

  const getNormalizedPoint = (clientX: number, clientY: number): NormalizedPoint | null => {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: clamp((clientX - rect.left) / rect.width, 0, 1),
      y: clamp((clientY - rect.top) / rect.height, 0, 1),
    };
  };

  const handleStagePointerDown = (ev: ReactPointerEvent<HTMLDivElement>) => {
    if (ev.button !== 0 || !doc) return;
    const point = getNormalizedPoint(ev.clientX, ev.clientY);
    if (!point) return;

    ev.currentTarget.setPointerCapture(ev.pointerId);
    setSelectedBoxId(null);
    setInteraction({
      kind: 'draw',
      pointerId: ev.pointerId,
      start: point,
      current: point,
    });
  };

  const handleResizePointerDown = (
    ev: ReactPointerEvent<HTMLButtonElement>,
    box: RedactionBox,
    handle: ResizeHandle,
  ) => {
    ev.stopPropagation();
    ev.preventDefault();
    if (ev.button !== 0) return;
    const stage = stageRef.current;
    if (!stage) return;
    stage.setPointerCapture(ev.pointerId);
    setSelectedBoxId(box.id);
    setInteraction({
      kind: 'resize',
      pointerId: ev.pointerId,
      boxId: box.id,
      handle,
      origin: { x: box.x, y: box.y, width: box.width, height: box.height },
      draft: { x: box.x, y: box.y, width: box.width, height: box.height },
    });
  };

  const handleStagePointerMove = (ev: ReactPointerEvent<HTMLDivElement>) => {
    if (!interaction || interaction.pointerId !== ev.pointerId) return;
    const point = getNormalizedPoint(ev.clientX, ev.clientY);
    if (!point) return;

    if (interaction.kind === 'draw') {
      setInteraction({ ...interaction, current: point });
      return;
    }

    const { origin, handle } = interaction;
    let x1 = origin.x;
    let y1 = origin.y;
    let x2 = origin.x + origin.width;
    let y2 = origin.y + origin.height;

    if (handle === 'nw' || handle === 'sw') x1 = point.x;
    if (handle === 'ne' || handle === 'se') x2 = point.x;
    if (handle === 'nw' || handle === 'ne') y1 = point.y;
    if (handle === 'sw' || handle === 'se') y2 = point.y;

    const nextRect = createBoxFromPoints({ x: x1, y: y1 }, { x: x2, y: y2 }, 0.008);
    if (nextRect) {
      setInteraction({ ...interaction, draft: nextRect });
    }
  };

  const handleStagePointerUp = (ev: ReactPointerEvent<HTMLDivElement>) => {
    if (!interaction || interaction.pointerId !== ev.pointerId) return;
    try {
      ev.currentTarget.releasePointerCapture(ev.pointerId);
    } catch {
      // Ignore if pointer capture already released.
    }

    if (interaction.kind === 'draw') {
      const rect = createBoxFromPoints(interaction.start, interaction.current);
      if (rect) {
        manualSeqRef.current += 1;
        const newBox: RedactionBox = {
          id: `manual-${currentPage}-${manualSeqRef.current}`,
          pageNumber: currentPage,
          category: 'manual',
          style: activeStyle,
          enabled: true,
          source: 'manual',
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
        };
        commitBoxes([...boxes, newBox]);
        setSelectedBoxId(newBox.id);
      }
    } else {
      const finalized = normalizeRect(interaction.draft, 0.008);
      if (finalized) {
        const next = boxes.map((b) =>
          b.id === interaction.boxId
            ? {
                ...b,
                x: finalized.x,
                y: finalized.y,
                width: finalized.width,
                height: finalized.height,
              }
            : b,
        );
        commitBoxes(next);
      }
    }

    setInteraction(null);
  };

  const handleExport = async () => {
    if (!sourceBytes || !doc) return;
    setErrorMsg(null);
    setIsExporting(true);
    setExportProgress({ current: 0, total: doc.renderedCount });
    try {
      const result = await exportRedactedPdf(
        sourceBytes,
        boxes,
        dpi,
        ui.redactedStampText,
        (current, total) => setExportProgress({ current, total }),
      );
      setExportResult(result);
      const base = sanitizeReportBasename(sourceName);
      downloadBytes(result.bytes, `${base}-redacted.pdf`, 'application/pdf');
    } catch (err) {
      setErrorMsg(translateError(err));
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
  };

  const activePage = useMemo(
    () => doc?.pages.find((p) => p.pageNumber === currentPage) ?? null,
    [currentPage, doc],
  );

  const pageBoxes = useMemo(
    () => boxes.filter((b) => b.pageNumber === currentPage),
    [boxes, currentPage],
  );

  const enabledBoxCount = useMemo(() => boxes.filter((b) => b.enabled).length, [boxes]);

  const auditReport = useMemo(
    () =>
      buildAuditReport(
        {
          sourceFile: sourceName || 'document.pdf',
          totalPages: doc?.renderedCount ?? 0,
          dpi,
        },
        boxes,
      ),
    [boxes, doc, dpi, sourceName],
  );

  const auditJson = useMemo(() => formatAuditJson(auditReport), [auditReport]);
  const auditCsv = useMemo(() => formatAuditCsv(auditReport), [auditReport]);
  const auditMd = useMemo(() => formatAuditMarkdown(auditReport), [auditReport]);

  const activeAuditText = useMemo(() => {
    if (auditTab === 'json') return auditJson;
    if (auditTab === 'csv') return auditCsv;
    if (auditTab === 'md') return auditMd;
    return auditMd;
  }, [auditCsv, auditJson, auditMd, auditTab]);

  const draftDrawRect =
    interaction?.kind === 'draw'
      ? createBoxFromPoints(interaction.start, interaction.current, 0)
      : null;

  const baseFilename = sanitizeReportBasename(sourceName);

  const coverageFraction = useMemo(() => {
    if (!doc || doc.renderedCount === 0) return 0;
    let total = 0;
    for (const b of boxes) {
      if (b.enabled) total += b.width * b.height;
    }
    return clamp(total / doc.renderedCount, 0, 1);
  }, [boxes, doc]);

  return (
    <div className="stack" dir={dir}>
      {/* Prominent True Rasterized Redaction Privacy Banner */}
      <section
        className="panel"
        style={{
          borderInlineStart: '4px solid #dc2626',
          background: 'rgba(220, 38, 38, 0.06)',
        }}
      >
        <div className="row" style={{ alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'nowrap' }}>
          <IconShieldLock
            size={24}
            aria-hidden
            style={{ color: '#dc2626', flexShrink: 0, marginTop: '0.15rem' }}
          />
          <div className="stack" style={{ gap: '0.25rem' }}>
            <strong>{ui.privacyBannerTitle}</strong>
            <span className="meta">{ui.privacyBannerBody}</span>
          </div>
        </div>
      </section>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={handleInputChange}
        hidden
      />

      {/* Upload / Dropzone or Loaded File Bar */}
      {!doc ? (
        <section
          className="panel"
          onDragOver={(ev) => {
            ev.preventDefault();
            setIsDraggingFile(true);
          }}
          onDragLeave={() => setIsDraggingFile(false)}
          onDrop={handleDrop}
          style={{
            textAlign: 'center',
            padding: '2rem 1.25rem',
            borderStyle: 'dashed',
            borderWidth: '2px',
            borderColor: isDraggingFile ? '#dc2626' : undefined,
          }}
        >
          <div className="stack" style={{ alignItems: 'center', gap: '0.85rem' }}>
            <IconFileTypePdf size={40} aria-hidden />
            <div className="stack" style={{ gap: '0.3rem', maxWidth: '38rem' }}>
              <strong>{ui.uploadTitle}</strong>
              <span className="meta">{ui.uploadHint}</span>
              <span className="meta">{ui.emptyStateHint}</span>
            </div>
            <div className="actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                disabled={isLoading}
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={18} aria-hidden />
                {ui.choosePdf}
              </button>
              <button
                type="button"
                className="btn"
                disabled={isLoading}
                onClick={() => void handleLoadSample()}
              >
                <IconSparkles size={18} aria-hidden />
                {ui.loadSample}
              </button>
            </div>
            {isLoading && (
              <p className="meta" role="status" aria-live="polite">
                {loadProgress && loadProgress.total > 0
                  ? formatTemplate(ui.loadingPageProgress, {
                      current: loadProgress.current,
                      total: loadProgress.total,
                    })
                  : ui.loadingFile}
              </p>
            )}
          </div>
        </section>
      ) : (
        <section className="panel">
          <div
            className="row"
            style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}
          >
            <div className="row" style={{ gap: '0.6rem', minWidth: 0 }}>
              <IconFileText size={20} aria-hidden style={{ flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontWeight: 600,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    maxWidth: '22rem',
                  }}
                >
                  {sourceName}
                </div>
                <div className="meta">
                  {formatTemplate(ui.fileMeta, {
                    pages: formatNumber(lang, doc.renderedCount),
                    size: formatBytes(lang, sourceBytes?.byteLength ?? 0),
                  })}
                </div>
              </div>
            </div>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                disabled={isLoading || isExporting}
                onClick={() => fileInputRef.current?.click()}
              >
                <IconRefresh size={16} aria-hidden />
                {ui.changeFile}
              </button>
              <button
                type="button"
                className="btn"
                disabled={isLoading || isExporting}
                onClick={() => void handleLoadSample()}
              >
                <IconSparkles size={16} aria-hidden />
                {ui.loadSample}
              </button>
            </div>
          </div>
          {doc.truncated && (
            <p className="meta" role="status" style={{ marginTop: '0.5rem' }}>
              <IconAlertTriangle size={15} aria-hidden style={{ verticalAlign: 'middle' }} />{' '}
              {formatTemplate(ui.truncatedWarning, {
                max: MAX_REDACTION_PAGES,
                total: doc.pageCount,
              })}
            </p>
          )}
        </section>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="panel"
          style={{
            borderInlineStart: '4px solid #dc2626',
            color: '#b91c1c',
            background: 'rgba(220, 38, 38, 0.08)',
          }}
        >
          <div className="row" style={{ gap: '0.5rem', flexWrap: 'nowrap' }}>
            <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0 }} />
            <span>{errorMsg}</span>
          </div>
        </div>
      )}

      {noticeMsg && (
        <div role="status" aria-live="polite" className="panel">
          <div className="row" style={{ justifyContent: 'space-between', gap: '0.5rem' }}>
            <span className="row" style={{ gap: '0.5rem' }}>
              <IconInfoCircle size={18} aria-hidden style={{ flexShrink: 0 }} />
              <span className="meta">{noticeMsg}</span>
            </span>
            <button
              type="button"
              className="btn"
              aria-label={ui.clearAll}
              onClick={() => setNoticeMsg(null)}
              style={{ padding: '0.25rem 0.5rem' }}
            >
              <IconX size={15} aria-hidden />
            </button>
          </div>
        </div>
      )}

      {/* Main Redaction Workspace */}
      {doc && activePage && (
        <div className="split" style={{ alignItems: 'start' }}>
          {/* LEFT: Interactive Page Stage & Page Navigator */}
          <div className="stack">
            <section className="panel stack" style={{ gap: '0.75rem' }}>
              {/* Page Nav & Undo/Redo Toolbar */}
              <div
                className="row"
                style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
              >
                <div className="actions" style={{ gap: '0.35rem' }}>
                  <button
                    type="button"
                    className="btn"
                    disabled={currentPage <= 1}
                    onClick={() => {
                      setCurrentPage((p) => Math.max(1, p - 1));
                      setSelectedBoxId(null);
                    }}
                  >
                    <IconChevronLeft size={16} aria-hidden />
                    {ui.prevPage}
                  </button>
                  <span
                    className="meta"
                    style={{ padding: '0 0.4rem', fontWeight: 600, whiteSpace: 'nowrap' }}
                  >
                    {formatTemplate(ui.pageIndicator, {
                      current: formatNumber(lang, currentPage),
                      total: formatNumber(lang, doc.renderedCount),
                    })}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    disabled={currentPage >= doc.renderedCount}
                    onClick={() => {
                      setCurrentPage((p) => Math.min(doc.renderedCount, p + 1));
                      setSelectedBoxId(null);
                    }}
                  >
                    {ui.nextPage}
                    <IconChevronRight size={16} aria-hidden />
                  </button>
                </div>

                <div className="actions" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn"
                    disabled={!canUndo(history)}
                    onClick={handleUndo}
                    title={ui.undo}
                  >
                    <IconArrowBackUp size={16} aria-hidden />
                    {ui.undo}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={!canRedo(history)}
                    onClick={handleRedo}
                    title={ui.redo}
                  >
                    <IconRotateClockwise2 size={16} aria-hidden />
                    {ui.redo}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={pageBoxes.length === 0}
                    onClick={handleClearPage}
                  >
                    <IconEraser size={16} aria-hidden />
                    {ui.clearPage}
                  </button>
                </div>
              </div>

              <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <span className="meta">{ui.canvasHint}</span>
                <span className="meta">
                  {formatTemplate(ui.pageBoxCount, {
                    count: formatNumber(lang, pageBoxes.length),
                  })}
                </span>
              </div>

              {/* Interactive Canvas Overlay Stage */}
              <div
                style={{
                  width: '100%',
                  overflow: 'hidden',
                  borderRadius: '8px',
                  border: '1px solid rgba(100, 116, 139, 0.35)',
                  background: '#e2e8f0',
                }}
              >
                <div
                  ref={stageRef}
                  onPointerDown={handleStagePointerDown}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerUp}
                  onPointerCancel={handleStagePointerUp}
                  style={{
                    position: 'relative',
                    width: '100%',
                    touchAction: 'none',
                    cursor: 'crosshair',
                    userSelect: 'none',
                    lineHeight: 0,
                  }}
                >
                  <img
                    src={activePage.previewDataUrl}
                    alt={formatTemplate(ui.pageIndicator, {
                      current: currentPage,
                      total: doc.renderedCount,
                    })}
                    draggable={false}
                    style={{
                      width: '100%',
                      height: 'auto',
                      display: 'block',
                      pointerEvents: 'none',
                    }}
                  />

                  {/* Existing Redaction Boxes */}
                  {pageBoxes.map((box) => {
                    const preset = REDACTION_STYLE_PRESETS[box.style] ?? REDACTION_STYLE_PRESETS.black;
                    const isSelected = selectedBoxId === box.id;
                    const liveRect =
                      interaction?.kind === 'resize' && interaction.boxId === box.id
                        ? interaction.draft
                        : box;

                    return (
                      <div
                        key={box.id}
                        role="button"
                        tabIndex={0}
                        aria-label={`${categoryLabel(box.category)} (${formatNumber(lang, Math.round(liveRect.x * 100))}%, ${formatNumber(lang, Math.round(liveRect.y * 100))}%)`}
                        onPointerDown={(ev) => {
                          ev.stopPropagation();
                          setSelectedBoxId(box.id);
                        }}
                        onKeyDown={(ev) => {
                          if (ev.key === 'Enter' || ev.key === ' ') {
                            ev.preventDefault();
                            setSelectedBoxId(box.id);
                          }
                        }}
                        style={{
                          position: 'absolute',
                          left: `${liveRect.x * 100}%`,
                          top: `${liveRect.y * 100}%`,
                          width: `${liveRect.width * 100}%`,
                          height: `${liveRect.height * 100}%`,
                          background: box.enabled ? preset.hex : 'rgba(100, 116, 139, 0.16)',
                          opacity: box.enabled ? 1 : 0.72,
                          border: isSelected
                            ? '2px solid #2563eb'
                            : box.enabled
                              ? `1px dashed ${preset.borderHex}`
                              : '1.5px dashed #64748b',
                          boxSizing: 'border-box',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          overflow: 'visible',
                          cursor: 'pointer',
                        }}
                      >
                        {box.enabled && preset.drawLabel && (
                          <span
                            style={{
                              color: preset.labelHex,
                              fontSize: 'clamp(7px, 1.3vw, 11px)',
                              fontWeight: 700,
                              letterSpacing: '0.06em',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'clip',
                              pointerEvents: 'none',
                              lineHeight: 1,
                              padding: '0 2px',
                            }}
                          >
                            {ui.redactedStampText}
                          </span>
                        )}

                        {isSelected &&
                          (['nw', 'ne', 'sw', 'se'] as const).map((handle) => {
                            const top = handle.startsWith('n') ? '-5px' : undefined;
                            const bottom = handle.startsWith('s') ? '-5px' : undefined;
                            const left = handle.endsWith('w') ? '-5px' : undefined;
                            const right = handle.endsWith('e') ? '-5px' : undefined;
                            const cursor =
                              handle === 'nw' || handle === 'se' ? 'nwse-resize' : 'nesw-resize';
                            return (
                              <button
                                key={handle}
                                type="button"
                                aria-label={handle}
                                onPointerDown={(ev) => handleResizePointerDown(ev, box, handle)}
                                style={{
                                  position: 'absolute',
                                  top,
                                  bottom,
                                  left,
                                  right,
                                  width: '12px',
                                  height: '12px',
                                  padding: 0,
                                  borderRadius: '2px',
                                  border: '1.5px solid #2563eb',
                                  background: '#ffffff',
                                  cursor,
                                  touchAction: 'none',
                                }}
                              />
                            );
                          })}
                      </div>
                    );
                  })}

                  {/* Live Drag Preview Box */}
                  {draftDrawRect && (
                    <div
                      style={{
                        position: 'absolute',
                        left: `${draftDrawRect.x * 100}%`,
                        top: `${draftDrawRect.y * 100}%`,
                        width: `${draftDrawRect.width * 100}%`,
                        height: `${draftDrawRect.height * 100}%`,
                        background: 'rgba(220, 38, 38, 0.25)',
                        border: '2px dashed #dc2626',
                        boxSizing: 'border-box',
                        pointerEvents: 'none',
                      }}
                    />
                  )}
                </div>
              </div>

              <span className="meta">
                {selectedBoxId ? ui.boxSelectedHint : ui.previewOriginalHint}
              </span>
            </section>

            {/* Box List Panel */}
            <section className="panel stack" style={{ gap: '0.65rem' }}>
              <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <strong>
                  {formatTemplate(ui.boxesListTitle, { count: formatNumber(lang, boxes.length) })}
                </strong>
                <button
                  type="button"
                  className="btn"
                  disabled={boxes.length === 0}
                  onClick={handleClearAll}
                >
                  <IconRestore size={15} aria-hidden />
                  {ui.clearAll}
                </button>
              </div>

              {boxes.length === 0 ? (
                <p className="meta">{ui.boxesEmpty}</p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>{ui.auditCategoryCol}</th>
                        <th>{ui.styleTitle}</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {boxes.map((box, idx) => {
                        const preset = REDACTION_STYLE_PRESETS[box.style] ?? REDACTION_STYLE_PRESETS.black;
                        const isSelected = box.id === selectedBoxId;
                        return (
                          <tr
                            key={box.id}
                            onClick={() => {
                              setCurrentPage(box.pageNumber);
                              setSelectedBoxId(box.id);
                            }}
                            style={{
                              cursor: 'pointer',
                              opacity: box.enabled ? 1 : 0.55,
                              background: isSelected ? 'rgba(37, 99, 235, 0.08)' : undefined,
                            }}
                          >
                            <td>{formatNumber(lang, idx + 1)}</td>
                            <td>
                              <div className="stack" style={{ gap: '0.1rem' }}>
                                <span>
                                  <strong>{categoryLabel(box.category)}</strong>{' '}
                                  <span className="meta">
                                    (P{formatNumber(lang, box.pageNumber)} ·{' '}
                                    {box.source === 'auto' ? ui.boxSourceAuto : ui.boxSourceManual})
                                  </span>
                                </span>
                                <span className="meta" dir="ltr">
                                  {formatTemplate(ui.boxCoords, {
                                    x: formatNumber(lang, Math.round(box.x * 1000) / 10),
                                    y: formatNumber(lang, Math.round(box.y * 1000) / 10),
                                    w: formatNumber(lang, Math.round(box.width * 1000) / 10),
                                    h: formatNumber(lang, Math.round(box.height * 1000) / 10),
                                  })}
                                </span>
                              </div>
                            </td>
                            <td>
                              <span className="row" style={{ gap: '0.35rem', flexWrap: 'nowrap' }}>
                                <span
                                  aria-hidden
                                  style={{
                                    width: '12px',
                                    height: '12px',
                                    borderRadius: '3px',
                                    background: preset.hex,
                                    border: '1px solid #94a3b8',
                                    display: 'inline-block',
                                    flexShrink: 0,
                                  }}
                                />
                                <span className="meta">{styleLabel(box.style)}</span>
                              </span>
                            </td>
                            <td>
                              <div
                                className="actions"
                                style={{ gap: '0.25rem', justifyContent: 'flex-end', flexWrap: 'nowrap' }}
                                onClick={(ev) => ev.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  className="btn"
                                  aria-label={
                                    box.enabled ? ui.boxToggleDisable : ui.boxToggleEnable
                                  }
                                  title={box.enabled ? ui.boxToggleDisable : ui.boxToggleEnable}
                                  onClick={() => handleToggleBox(box.id)}
                                  style={{ padding: '0.3rem 0.45rem' }}
                                >
                                  {box.enabled ? (
                                    <IconEye size={15} aria-hidden />
                                  ) : (
                                    <IconEyeOff size={15} aria-hidden />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  className="btn"
                                  aria-label={ui.boxDelete}
                                  title={ui.boxDelete}
                                  onClick={() => handleDeleteBox(box.id)}
                                  style={{ padding: '0.3rem 0.45rem' }}
                                >
                                  <IconTrash size={15} aria-hidden />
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
            </section>
          </div>

          {/* RIGHT: Auto-Detect, Style, Export & Audit Controls */}
          <div className="stack">
            {/* Auto-Detect Sensitive Data */}
            <section className="panel stack" style={{ gap: '0.75rem' }}>
              <div className="stack" style={{ gap: '0.2rem' }}>
                <strong className="row" style={{ gap: '0.4rem' }}>
                  <IconSearch size={18} aria-hidden />
                  {ui.autoDetectTitle}
                </strong>
                <span className="meta">{ui.autoDetectHint}</span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                  gap: '0.45rem 0.75rem',
                }}
              >
                {(
                  [
                    ['email', ui.catEmail],
                    ['phone', ui.catPhone],
                    ['ssn', ui.catSsn],
                    ['card', ui.catCard],
                    ['iban', ui.catIban],
                    ['token', ui.catToken],
                    ['ipv4', ui.catIpv4],
                    ['dob', ui.catDob],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="row"
                    style={{ gap: '0.45rem', cursor: 'pointer', flexWrap: 'nowrap' }}
                  >
                    <input
                      type="checkbox"
                      checked={detectOpts[key]}
                      onChange={(ev) =>
                        setDetectOpts((prev) => ({ ...prev, [key]: ev.target.checked }))
                      }
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              <label className="stack" style={{ gap: '0.25rem' }}>
                <span>{ui.customSearchLabel}</span>
                <input
                  type="text"
                  maxLength={MAX_CUSTOM_PATTERN_LEN + 20}
                  value={detectOpts.customQuery}
                  placeholder={ui.customSearchPlaceholder}
                  onChange={(ev) => {
                    setDetectOpts((prev) => ({ ...prev, customQuery: ev.target.value }));
                    if (regexError) setRegexError(null);
                  }}
                />
              </label>

              <div className="row" style={{ gap: '1rem', flexWrap: 'wrap' }}>
                <label className="row" style={{ gap: '0.4rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={detectOpts.customIsRegex}
                    onChange={(ev) =>
                      setDetectOpts((prev) => ({ ...prev, customIsRegex: ev.target.checked }))
                    }
                  />
                  <span className="meta">{ui.customRegexToggle}</span>
                </label>
                <label className="row" style={{ gap: '0.4rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={detectOpts.customCaseSensitive}
                    onChange={(ev) =>
                      setDetectOpts((prev) => ({ ...prev, customCaseSensitive: ev.target.checked }))
                    }
                  />
                  <span className="meta">{ui.customCaseToggle}</span>
                </label>
              </div>

              {regexError && (
                <div role="alert" className="meta" style={{ color: '#b91c1c', fontWeight: 600 }}>
                  {regexError === 'tooLong' ? ui.regexErrorTooLong : ui.regexErrorInvalid}
                </div>
              )}

              <button type="button" className="btn primary" onClick={handleRunAutoDetect}>
                <IconSparkles size={17} aria-hidden />
                {ui.runAutoDetect}
              </button>

              {detectStatus && (
                <div role="status" aria-live="polite" className="meta" style={{ fontWeight: 600 }}>
                  {detectStatus}
                </div>
              )}
            </section>

            {/* Style & DPI Settings */}
            <section className="panel stack" style={{ gap: '0.75rem' }}>
              <strong>{ui.styleTitle}</strong>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
                  gap: '0.45rem',
                }}
              >
                {REDACTION_STYLE_IDS.map((styleId) => {
                  const preset = REDACTION_STYLE_PRESETS[styleId];
                  const active = activeStyle === styleId;
                  return (
                    <button
                      key={styleId}
                      type="button"
                      className={active ? 'btn primary' : 'btn'}
                      onClick={() => setActiveStyle(styleId)}
                      style={{ justifyContent: 'flex-start', gap: '0.45rem' }}
                    >
                      <span
                        aria-hidden
                        style={{
                          width: '14px',
                          height: '14px',
                          borderRadius: '3px',
                          background: preset.hex,
                          border: '1px solid #94a3b8',
                          display: 'inline-block',
                          flexShrink: 0,
                        }}
                      />
                      <span>{styleLabel(styleId)}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                className="btn"
                disabled={boxes.length === 0}
                onClick={handleApplyStyleAll}
              >
                {ui.applyStyleAll}
              </button>

              <label className="stack" style={{ gap: '0.25rem' }}>
                <span>{ui.dpiLabel}</span>
                <select
                  value={dpi}
                  onChange={(ev) => {
                    const v = Number(ev.target.value) as DpiOption;
                    if ((DPI_OPTIONS as readonly number[]).includes(v)) {
                      setDpi(v);
                      setExportResult(null);
                    }
                  }}
                >
                  <option value={144}>{ui.dpi144}</option>
                  <option value={200}>{ui.dpi200}</option>
                  <option value={240}>{ui.dpi240}</option>
                </select>
                <span className="meta">{ui.dpiHint}</span>
              </label>
            </section>

            {/* Export Burn-In Redacted PDF */}
            <section className="panel stack" style={{ gap: '0.75rem' }}>
              <strong className="row" style={{ gap: '0.4rem' }}>
                <IconLock size={18} aria-hidden />
                {ui.exportTitle}
              </strong>

              {enabledBoxCount === 0 && (
                <p className="meta">{ui.exportWarningZero}</p>
              )}

              <button
                type="button"
                className="btn primary"
                disabled={isExporting || isLoading}
                onClick={() => void handleExport()}
              >
                <IconFileDownload size={18} aria-hidden />
                {isExporting && exportProgress
                  ? formatTemplate(ui.exportingProgress, {
                      current: exportProgress.current,
                      total: exportProgress.total,
                    })
                  : ui.exportButton}
              </button>

              {exportResult && (
                <div
                  className="stack"
                  style={{
                    gap: '0.6rem',
                    padding: '0.75rem',
                    borderRadius: '8px',
                    border: exportResult.verifiedClean
                      ? '1px solid rgba(22, 163, 74, 0.45)'
                      : '1px solid rgba(217, 119, 6, 0.45)',
                    background: exportResult.verifiedClean
                      ? 'rgba(22, 163, 74, 0.08)'
                      : 'rgba(217, 119, 6, 0.08)',
                  }}
                  role="status"
                  aria-live="polite"
                >
                  <div className="row" style={{ gap: '0.4rem', flexWrap: 'nowrap' }}>
                    {exportResult.verifiedClean ? (
                      <IconShieldCheck size={19} aria-hidden style={{ color: '#15803d', flexShrink: 0 }} />
                    ) : (
                      <IconAlertTriangle size={19} aria-hidden style={{ color: '#b45309', flexShrink: 0 }} />
                    )}
                    <strong>{ui.exportSuccessTitle}</strong>
                  </div>
                  <span className="meta">
                    {formatTemplate(ui.exportSuccessBody, {
                      boxes: formatNumber(lang, exportResult.boxesBurned),
                      pages: formatNumber(lang, exportResult.redactedPages),
                      total: formatNumber(lang, exportResult.pageCount),
                      pixels: formatNumber(lang, exportResult.pixelsErased),
                    })}
                  </span>
                  <span className="meta">
                    <IconCheck size={14} aria-hidden style={{ verticalAlign: 'middle' }} />{' '}
                    {exportResult.verifiedClean ? ui.exportVerifyPass : ui.exportVerifyWarn}
                  </span>

                  <div className="pair">
                    <div className="stat">
                      <span className="meta">{ui.statBeforeSize}</span>
                      <strong>{formatBytes(lang, exportResult.beforeBytes)}</strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.statAfterSize}</span>
                      <strong>{formatBytes(lang, exportResult.afterBytes)}</strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.statRedactedBoxes}</span>
                      <strong>{formatNumber(lang, exportResult.boxesBurned)}</strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.statRedactedPages}</span>
                      <strong>
                        {formatNumber(lang, exportResult.redactedPages)} /{' '}
                        {formatNumber(lang, exportResult.pageCount)}
                      </strong>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      downloadBytes(
                        exportResult.bytes,
                        `${baseFilename}-redacted.pdf`,
                        'application/pdf',
                      )
                    }
                  >
                    <IconDownload size={16} aria-hidden />
                    {ui.exportRedownload}
                  </button>
                </div>
              )}
            </section>

            {/* Non-Leaking Audit Summary */}
            <section className="panel stack" style={{ gap: '0.75rem' }}>
              <div className="stack" style={{ gap: '0.2rem' }}>
                <strong className="row" style={{ gap: '0.4rem' }}>
                  <IconTable size={18} aria-hidden />
                  {ui.auditTitle}
                </strong>
                <span className="meta">{ui.auditHint}</span>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.auditTotalActive}</span>
                  <strong>
                    {formatNumber(lang, auditReport.enabledBoxes)}{' '}
                    <span className="meta">({formatPercent(lang, coverageFraction)})</span>
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.auditTotalSkipped}</span>
                  <strong>{formatNumber(lang, auditReport.disabledBoxes)}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.auditMetadataStatus}</span>
                  <strong>{ui.auditMetadataStripped}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.auditTextLayerStatus}</span>
                  <strong>{ui.auditTextLayerRemoved}</strong>
                </div>
              </div>

              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
                <button
                  type="button"
                  className={auditTab === 'summary' ? 'btn primary' : 'btn'}
                  onClick={() => setAuditTab('summary')}
                >
                  <IconTable size={15} aria-hidden />
                  {ui.auditTabSummary}
                </button>
                <button
                  type="button"
                  className={auditTab === 'json' ? 'btn primary' : 'btn'}
                  onClick={() => setAuditTab('json')}
                >
                  <IconCode size={15} aria-hidden />
                  {ui.auditTabJson}
                </button>
                <button
                  type="button"
                  className={auditTab === 'csv' ? 'btn primary' : 'btn'}
                  onClick={() => setAuditTab('csv')}
                >
                  <IconFileText size={15} aria-hidden />
                  {ui.auditTabCsv}
                </button>
                <button
                  type="button"
                  className={auditTab === 'md' ? 'btn primary' : 'btn'}
                  onClick={() => setAuditTab('md')}
                >
                  <IconFileText size={15} aria-hidden />
                  {ui.auditTabMarkdown}
                </button>
              </div>

              {auditTab === 'summary' ? (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.auditCategoryCol}</th>
                        <th style={{ textAlign: 'end' }}>{ui.auditCountCol}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {REDACTION_CATEGORIES.filter((cat) => auditReport.countsByCategory[cat] > 0).map(
                        (cat) => (
                          <tr key={cat}>
                            <td>{categoryLabel(cat)}</td>
                            <td style={{ textAlign: 'end' }}>
                              <strong>{formatNumber(lang, auditReport.countsByCategory[cat])}</strong>
                            </td>
                          </tr>
                        ),
                      )}
                      {auditReport.enabledBoxes === 0 && (
                        <tr>
                          <td colSpan={2} className="meta">
                            {ui.boxesEmpty}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <pre
                  className="output"
                  dir="ltr"
                  style={{
                    maxHeight: '220px',
                    overflow: 'auto',
                    whiteSpace: 'pre',
                    fontSize: '0.78rem',
                  }}
                >
                  {activeAuditText}
                </pre>
              )}

              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <Copy text={activeAuditText} common={common} />
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    downloadText(auditJson, `${baseFilename}-redaction-audit.json`, 'application/json')
                  }
                >
                  <IconDownload size={15} aria-hidden />
                  {ui.downloadAuditJson}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    downloadText(auditCsv, `${baseFilename}-redaction-audit.csv`, 'text/csv')
                  }
                >
                  <IconDownload size={15} aria-hidden />
                  {ui.downloadAuditCsv}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    downloadText(auditMd, `${baseFilename}-redaction-audit.md`, 'text/markdown')
                  }
                >
                  <IconDownload size={15} aria-hidden />
                  {ui.downloadAuditMd}
                </button>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
