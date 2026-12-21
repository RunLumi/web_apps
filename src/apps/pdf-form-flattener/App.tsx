import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCircleCheck,
  IconFileDownload,
  IconFileTypePdf,
  IconInfoCircle,
  IconLock,
  IconRefresh,
  IconShieldCheck,
  IconSparkles,
  IconTable,
  IconUpload,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildDefaultOutputFilename,
  buildDistributionBars,
  computeSizeDelta,
  countPendingEdits,
  DEFAULT_DEMO_FILENAME,
  FIELD_TYPE_COLORS,
  filterFields,
  formatFieldValueText,
  formatFlattenReportText,
  isFieldEdited,
  isFieldFilled,
  isLargePdfFile,
  resolveEffectiveValue,
  SAMPLE_DEMO_FIELDS,
  sanitizeOutputFilename,
  summarizeFields,
  type FieldStatusFilter,
  type FieldTypeStat,
  type FormFieldValue,
  type InspectedFormField,
  type PdfFieldType,
} from './formFlatten';
import {
  flattenPdfForm,
  generateDemoFillableFormPdf,
  inspectPdfForm,
  PdfProcessingError,
} from './pdf';

const INITIAL_INSPECTOR_LIMIT = 40;
const INITIAL_TABLE_LIMIT = 60;

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function formatFileSize(
  bytes: number,
  localeCode: string,
  units: { b: string; kb: string; mb: string },
): string {
  const fmt = new Intl.NumberFormat(localeCode, { maximumFractionDigits: 1 });
  if (bytes < 1024) return `${fmt.format(bytes)} ${units.b}`;
  if (bytes < 1024 * 1024) return `${fmt.format(bytes / 1024)} ${units.kb}`;
  return `${fmt.format(bytes / (1024 * 1024))} ${units.mb}`;
}

function isLikelyPdfFile(file: File): boolean {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  return type === 'application/pdf' || name.endsWith('.pdf');
}

function mapPdfError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof PdfProcessingError) {
    if (err.code === 'encrypted') return ui.errorEncrypted;
    if (err.code === 'corrupt') return ui.errorCorrupt;
    if (err.code === 'unsupportedChars') return ui.errorUnsupportedChars;
  }
  return ui.errorPdfFailed;
}

function getFieldTypeLabel(type: PdfFieldType, ui: Record<string, string>): string {
  switch (type) {
    case 'text':
      return ui.typeText;
    case 'checkbox':
      return ui.typeCheckbox;
    case 'dropdown':
      return ui.typeDropdown;
    case 'optionList':
      return ui.typeOptionList;
    case 'radio':
      return ui.typeRadio;
    case 'signature':
      return ui.typeSignature;
    case 'button':
      return ui.typeButton;
    case 'unknown':
    default:
      return ui.typeUnknown;
  }
}

function triggerBlobDownload(bytes: Uint8Array, filename: string, mimeType: string) {
  const safeBytes = new Uint8Array(bytes.slice());
  const blob = new Blob([safeBytes], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function FieldDistributionBarSvg({
  byType,
  total,
  activeTypeFilter,
  onSelectType,
  ui,
}: {
  byType: readonly FieldTypeStat[];
  total: number;
  activeTypeFilter: PdfFieldType | 'all';
  onSelectType: (next: PdfFieldType | 'all') => void;
  ui: Record<string, string>;
}) {
  const vbW = 640;
  const vbH = 44;
  const padX = 6;
  const barY = 8;
  const barH = 28;
  const innerW = vbW - padX * 2;
  const segments = buildDistributionBars(byType, innerW, 3);

  const ariaLabel = formatTemplate(ui.distAriaLabel, {
    total,
    types: byType.length,
  });

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${vbW} ${vbH}`}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        direction: 'ltr',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <rect
        x={0}
        y={0}
        width={vbW}
        height={vbH}
        rx={10}
        fill="#f1f5f9"
        stroke="#e2e8f0"
        strokeWidth={1}
      />
      {segments.map((seg) => {
        const isDimmed = activeTypeFilter !== 'all' && activeTypeFilter !== seg.type;
        const nextFilter: PdfFieldType | 'all' =
          activeTypeFilter === seg.type ? 'all' : seg.type;
        const segX = padX + seg.x;
        const showCount = seg.width >= 26;
        return (
          <g
            key={seg.type}
            style={{ cursor: 'pointer', opacity: isDimmed ? 0.35 : 1 }}
            onClick={() => onSelectType(nextFilter)}
          >
            <rect
              x={segX}
              y={barY}
              width={seg.width}
              height={barH}
              rx={5}
              fill={seg.color}
            />
            {showCount && (
              <text
                x={segX + seg.width / 2}
                y={barY + barH / 2 + 4.5}
                textAnchor="middle"
                fontSize={12}
                fontWeight={700}
                fill="#ffffff"
              >
                {seg.count}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function FieldInlineControl({
  field,
  effectiveValue,
  disabled,
  onChange,
  ui,
}: {
  field: InspectedFormField;
  effectiveValue: FormFieldValue;
  disabled: boolean;
  onChange: (name: string, nextValue: FormFieldValue) => void;
  ui: Record<string, string>;
}) {
  const inputId = `pdf-field-${field.name.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  const isLocked = disabled || field.readOnly;

  if (field.type === 'signature') {
    const isSigned = typeof effectiveValue === 'string' && effectiveValue.trim().length > 0;
    return (
      <p
        className="meta"
        style={{
          margin: 0,
          display: 'flex',
          alignItems: 'center',
          gap: '0.35rem',
          color: isSigned ? '#b91c1c' : undefined,
          fontWeight: isSigned ? 600 : undefined,
        }}
      >
        <IconShieldCheck size={15} aria-hidden="true" />
        <span>{isSigned ? ui.signatureSignedNote : ui.signatureEmptyNote}</span>
      </p>
    );
  }

  if (field.type === 'button') {
    return (
      <p className="meta" style={{ margin: 0 }}>
        {ui.buttonStaticNote}
      </p>
    );
  }

  if (field.type === 'unknown') {
    return (
      <p className="meta" style={{ margin: 0 }}>
        {ui.unknownFieldNote}
      </p>
    );
  }

  if (field.type === 'checkbox') {
    const checked = effectiveValue === true;
    return (
      <label
        htmlFor={inputId}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
          cursor: isLocked ? 'not-allowed' : 'pointer',
          fontWeight: 600,
        }}
      >
        <input
          id={inputId}
          type="checkbox"
          checked={checked}
          disabled={isLocked}
          onChange={(e) => onChange(field.name, e.target.checked)}
        />
        <span>{checked ? ui.checkboxCheckedLabel : ui.checkboxUncheckedLabel}</span>
      </label>
    );
  }

  if (field.type === 'radio') {
    const opts = field.options ?? [];
    const current = typeof effectiveValue === 'string' ? effectiveValue : '';
    return (
      <div
        role="radiogroup"
        aria-label={field.name}
        style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}
      >
        {opts.map((opt) => {
          const isSelected = current === opt;
          return (
            <label
              key={opt}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.3rem 0.6rem',
                borderRadius: '0.5rem',
                border: isSelected
                  ? '1.5px solid #d97706'
                  : '1px solid var(--border, rgba(148,163,184,0.4))',
                background: isSelected ? 'rgba(217, 119, 6, 0.08)' : 'transparent',
                cursor: isLocked ? 'not-allowed' : 'pointer',
                fontSize: '0.9rem',
              }}
            >
              <input
                type="radio"
                name={inputId}
                value={opt}
                checked={isSelected}
                disabled={isLocked}
                onChange={() => onChange(field.name, opt)}
              />
              <span dir="ltr">{opt}</span>
            </label>
          );
        })}
      </div>
    );
  }

  if (field.type === 'dropdown' || field.type === 'optionList') {
    const opts = field.options ?? [];
    if (field.multiSelect) {
      const selectedArr: string[] = Array.isArray(effectiveValue)
        ? effectiveValue
        : typeof effectiveValue === 'string' && effectiveValue
          ? [effectiveValue]
          : [];
      return (
        <select
          id={inputId}
          multiple
          size={Math.min(5, Math.max(2, opts.length))}
          disabled={isLocked}
          value={selectedArr}
          onChange={(e) => {
            const chosen: string[] = Array.from(e.target.selectedOptions).map((o) => o.value);
            onChange(field.name, chosen);
          }}
          style={{ width: '100%' }}
        >
          {opts.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );
    }

    const current = typeof effectiveValue === 'string' ? effectiveValue : '';
    return (
      <select
        id={inputId}
        disabled={isLocked}
        value={current}
        onChange={(e) => onChange(field.name, e.target.value)}
        style={{ width: '100%' }}
      >
        <option value="">{ui.selectEmptyOption}</option>
        {opts.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    );
  }

  // Default: PDFTextField
  const textVal = typeof effectiveValue === 'string' ? effectiveValue : '';
  if (field.multiline) {
    return (
      <textarea
        id={inputId}
        dir="ltr"
        rows={3}
        disabled={isLocked}
        maxLength={field.maxLength}
        value={textVal}
        placeholder={ui.textInputPlaceholder}
        onChange={(e) => onChange(field.name, e.target.value)}
        style={{ width: '100%', resize: 'vertical' }}
      />
    );
  }

  return (
    <input
      id={inputId}
      type="text"
      dir="ltr"
      disabled={isLocked}
      maxLength={field.maxLength}
      value={textVal}
      placeholder={ui.textInputPlaceholder}
      onChange={(e) => onChange(field.name, e.target.value)}
      style={{ width: '100%' }}
    />
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const localeCode = getLocale(lang).code;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [inspectedFields, setInspectedFields] = useState<InspectedFormField[] | null>(null);
  const [hasXfa, setHasXfa] = useState(false);
  const [hasMetadata, setHasMetadata] = useState(true);

  const [edits, setEdits] = useState<Record<string, FormFieldValue>>({});
  const [flattenAll, setFlattenAll] = useState(true);
  const [stripMetadata, setStripMetadata] = useState(false);
  const [outputFilename, setOutputFilename] = useState(
    buildDefaultOutputFilename(DEFAULT_DEMO_FILENAME),
  );

  const [lastResultSize, setLastResultSize] = useState<number | null>(null);
  const [lastFlattenedCount, setLastFlattenedCount] = useState<number | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<PdfFieldType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<FieldStatusFilter>('all');
  const [showAllInspector, setShowAllInspector] = useState(false);
  const [showAllTable, setShowAllTable] = useState(false);

  const [dragging, setDragging] = useState(false);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [warningNotice, setWarningNotice] = useState('');

  const isRealPdfLoaded = pdfBytes !== null && inspectedFields !== null;
  const activeFields: readonly InspectedFormField[] =
    inspectedFields !== null ? inspectedFields : SAMPLE_DEMO_FIELDS;

  const summary = useMemo(() => summarizeFields(activeFields, edits), [activeFields, edits]);
  const pendingEdits = useMemo(
    () => countPendingEdits(activeFields, edits),
    [activeFields, edits],
  );

  const filteredFields = useMemo(
    () => filterFields(activeFields, searchQuery, typeFilter, statusFilter, edits),
    [activeFields, searchQuery, typeFilter, statusFilter, edits],
  );

  const resolvedOutputName = useMemo(
    () => sanitizeOutputFilename(outputFilename, fileName || DEFAULT_DEMO_FILENAME),
    [outputFilename, fileName],
  );

  const reportText = useMemo(
    () =>
      formatFlattenReportText({
        sourceFilename: fileName || ui.sampleDocLabel,
        outputFilename: resolvedOutputName,
        beforeBytes: fileSize,
        afterBytes: lastResultSize,
        hasXfa,
        stripMetadata,
        flattenAll,
        flattenedFieldCount: lastFlattenedCount,
        fields: activeFields,
        edits,
        mode: lastResultSize !== null ? 'flattened' : isRealPdfLoaded ? 'loaded' : 'sample',
      }),
    [
      fileName,
      ui.sampleDocLabel,
      resolvedOutputName,
      fileSize,
      lastResultSize,
      hasXfa,
      stripMetadata,
      flattenAll,
      lastFlattenedCount,
      activeFields,
      edits,
      isRealPdfLoaded,
    ],
  );

  const sizeUnits = useMemo(
    () => ({ b: ui.unitBytes, kb: ui.unitKb, mb: ui.unitMb }),
    [ui.unitBytes, ui.unitKb, ui.unitMb],
  );

  const sizeDelta = useMemo(
    () =>
      fileSize > 0 && lastResultSize !== null
        ? computeSizeDelta(fileSize, lastResultSize)
        : null,
    [fileSize, lastResultSize],
  );

  const busy = loadingPdf || loadingDemo || exporting;
  const canExport = isRealPdfLoaded && !busy;
  const largeFile = fileSize > 0 && isLargePdfFile(fileSize);

  const visibleInspectorFields =
    showAllInspector || filteredFields.length <= INITIAL_INSPECTOR_LIMIT
      ? filteredFields
      : filteredFields.slice(0, INITIAL_INSPECTOR_LIMIT);

  const visibleTableFields =
    showAllTable || activeFields.length <= INITIAL_TABLE_LIMIT
      ? activeFields
      : activeFields.slice(0, INITIAL_TABLE_LIMIT);

  function handleFieldEdit(name: string, nextValue: FormFieldValue) {
    setEdits((prev) => ({ ...prev, [name]: nextValue }));
    setStatusMessage('');
    setWarningNotice('');
  }

  function handleResetEdits() {
    setEdits({});
    setStatusMessage('');
    setWarningNotice('');
  }

  async function loadPdfFile(file: File) {
    setPdfError('');
    setStatusMessage('');
    setWarningNotice('');

    if (!isLikelyPdfFile(file)) {
      setPdfError(ui.errorNotPdf);
      return;
    }

    setLoadingPdf(true);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const inspection = await inspectPdfForm(bytes);
      setFileName(file.name);
      setFileSize(file.size);
      setPageCount(inspection.pageCount);
      setPdfBytes(bytes);
      setInspectedFields(inspection.fields);
      setHasXfa(inspection.hasXfa);
      setHasMetadata(inspection.hasMetadata);
      setEdits({});
      setOutputFilename(buildDefaultOutputFilename(file.name));
      setLastResultSize(null);
      setLastFlattenedCount(null);
      setSearchQuery('');
      setTypeFilter('all');
      setStatusFilter('all');
      setShowAllInspector(false);
      setShowAllTable(false);
    } catch (err) {
      setFileName('');
      setFileSize(0);
      setPageCount(1);
      setPdfBytes(null);
      setInspectedFields(null);
      setHasXfa(false);
      setHasMetadata(true);
      setEdits({});
      setLastResultSize(null);
      setLastFlattenedCount(null);
      setPdfError(mapPdfError(err, ui));
    } finally {
      setLoadingPdf(false);
    }
  }

  async function handleLoadDemo() {
    if (busy) return;
    setPdfError('');
    setStatusMessage('');
    setWarningNotice('');
    setLoadingDemo(true);
    try {
      const demo = await generateDemoFillableFormPdf();
      const inspection = await inspectPdfForm(demo.bytes);
      setFileName(demo.filename);
      setFileSize(demo.bytes.byteLength);
      setPageCount(inspection.pageCount);
      setPdfBytes(demo.bytes);
      setInspectedFields(inspection.fields);
      setHasXfa(inspection.hasXfa);
      setHasMetadata(inspection.hasMetadata);
      setEdits({});
      setOutputFilename(buildDefaultOutputFilename(demo.filename));
      setLastResultSize(null);
      setLastFlattenedCount(null);
      setSearchQuery('');
      setTypeFilter('all');
      setStatusFilter('all');
      setShowAllInspector(false);
      setShowAllTable(false);
      setStatusMessage(formatTemplate(ui.demoLoadedStatus, { filename: demo.filename }));
    } catch (err) {
      setPdfError(mapPdfError(err, ui));
    } finally {
      setLoadingDemo(false);
    }
  }

  function handleClearFile() {
    setFileName('');
    setFileSize(0);
    setPageCount(1);
    setPdfBytes(null);
    setInspectedFields(null);
    setHasXfa(false);
    setHasMetadata(true);
    setEdits({});
    setOutputFilename(buildDefaultOutputFilename(DEFAULT_DEMO_FILENAME));
    setLastResultSize(null);
    setLastFlattenedCount(null);
    setSearchQuery('');
    setTypeFilter('all');
    setStatusFilter('all');
    setShowAllInspector(false);
    setShowAllTable(false);
    setPdfError('');
    setStatusMessage('');
    setWarningNotice('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleExport() {
    if (!pdfBytes || !canExport) return;
    setPdfError('');
    setStatusMessage('');
    setWarningNotice('');
    setExporting(true);
    try {
      const result = await flattenPdfForm(pdfBytes, edits, {
        flattenAll,
        stripMetadata,
      });
      setLastResultSize(result.afterBytes);
      setLastFlattenedCount(result.flattenedFieldCount);
      triggerBlobDownload(result.bytes, resolvedOutputName, 'application/pdf');

      if (result.skippedEditFields.length > 0) {
        setWarningNotice(
          formatTemplate(ui.warningSkippedEdits, {
            count: formatNumber(lang, result.skippedEditFields.length),
            fields: result.skippedEditFields.slice(0, 8).join(', '),
          }),
        );
      }

      if (summary.total === 0) {
        setStatusMessage(
          formatTemplate(ui.exportSuccessNoFields, { filename: resolvedOutputName }),
        );
      } else if (flattenAll) {
        setStatusMessage(
          formatTemplate(ui.exportSuccessFlattened, {
            filename: resolvedOutputName,
            count: formatNumber(lang, result.flattenedFieldCount),
          }),
        );
      } else {
        setStatusMessage(
          formatTemplate(ui.exportSuccessFilled, {
            filename: resolvedOutputName,
            count: formatNumber(lang, result.remainingFieldCount),
          }),
        );
      }
    } catch (err) {
      setPdfError(mapPdfError(err, ui));
    } finally {
      setExporting(false);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void loadPdfFile(file);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!dragging) setDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void loadPdfFile(file);
  }

  return (
    <div className="split" dir={dir}>
      {/* Left column: Source, Flatten Options, Size Comparison */}
      <div className="stack">
        {/* Source PDF Panel */}
        <section
          className="panel stack"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            borderStyle: 'dashed',
            borderWidth: '1.5px',
            borderColor: dragging ? '#0284c7' : undefined,
          }}
        >
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconFileTypePdf size={20} aria-hidden="true" />
              {ui.sourceSectionTitle}
            </h2>
            {isRealPdfLoaded && (
              <button type="button" className="btn" disabled={busy} onClick={handleClearFile}>
                <IconRefresh size={16} aria-hidden="true" />
                {ui.removeFile}
              </button>
            )}
          </div>

          <label htmlFor="flatten-pdf-file-input" style={{ fontWeight: 600 }}>
            {ui.uploadLabel}
          </label>
          <p className="meta" style={{ margin: 0 }}>
            {ui.dropHint}
          </p>

          <input
            ref={fileInputRef}
            id="flatten-pdf-file-input"
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
            disabled={busy}
            style={{ maxWidth: '100%' }}
          />

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={18} aria-hidden="true" />
              {loadingPdf ? ui.readingPdf : ui.chooseFile}
            </button>
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => void handleLoadDemo()}
            >
              <IconSparkles size={18} aria-hidden="true" />
              {loadingDemo ? ui.generatingDemo : ui.loadDemoBtn}
            </button>
          </div>

          {!isRealPdfLoaded && (
            <p
              className="meta"
              role="status"
              style={{
                margin: 0,
                display: 'flex',
                gap: '0.45rem',
                alignItems: 'flex-start',
                padding: '0.55rem 0.7rem',
                borderRadius: '0.5rem',
                background: 'rgba(2, 132, 199, 0.08)',
              }}
            >
              <IconInfoCircle
                size={16}
                aria-hidden="true"
                style={{ flexShrink: 0, marginTop: '0.1rem' }}
              />
              <span>{ui.sampleModeBanner}</span>
            </p>
          )}

          {isRealPdfLoaded && (
            <div
              className="stack"
              style={{
                gap: '0.35rem',
                paddingTop: '0.5rem',
                borderTop: '1px solid var(--border, rgba(148,163,184,0.3))',
              }}
            >
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong style={{ wordBreak: 'break-word' }}>
                  <span dir="ltr">{fileName}</span>
                </strong>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatFileSize(fileSize, localeCode, sizeUnits)}
                </span>
              </div>
              <div
                className="row"
                style={{ flexWrap: 'wrap', gap: '0.65rem', justifyContent: 'flex-start' }}
              >
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatTemplate(ui.fileMetaPages, { count: formatNumber(lang, pageCount) })}
                </span>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatTemplate(ui.fileMetaFields, { count: formatNumber(lang, summary.total) })}
                </span>
                <span
                  className="meta"
                  style={{
                    fontWeight: 600,
                    color: hasMetadata ? '#0369a1' : undefined,
                  }}
                >
                  {hasMetadata ? ui.metadataPresentBadge : ui.metadataEmptyBadge}
                </span>
              </div>
            </div>
          )}

          {largeFile && (
            <p
              className="meta"
              role="status"
              style={{ margin: 0, display: 'flex', gap: '0.35rem', alignItems: 'center' }}
            >
              <IconAlertTriangle size={16} aria-hidden="true" />
              <span>{ui.largeFileWarning}</span>
            </p>
          )}

          {hasXfa && (
            <div
              role="alert"
              className="stack"
              style={{
                gap: '0.2rem',
                padding: '0.6rem 0.75rem',
                borderRadius: '0.55rem',
                background: 'rgba(245, 158, 11, 0.14)',
                border: '1px solid rgba(217, 119, 6, 0.45)',
              }}
            >
              <strong
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  color: '#92400e',
                }}
              >
                <IconAlertTriangle size={16} aria-hidden="true" />
                {ui.warningXfaTitle}
              </strong>
              <p className="meta" style={{ margin: 0, color: '#78350f' }}>
                {ui.warningXfaBody}
              </p>
            </div>
          )}

          {isRealPdfLoaded && summary.total === 0 && (
            <div
              role="status"
              className="stack"
              style={{
                gap: '0.2rem',
                padding: '0.6rem 0.75rem',
                borderRadius: '0.55rem',
                background: 'rgba(100, 116, 139, 0.12)',
                border: '1px solid rgba(100, 116, 139, 0.35)',
              }}
            >
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <IconInfoCircle size={16} aria-hidden="true" />
                {ui.warningZeroFieldsTitle}
              </strong>
              <p className="meta" style={{ margin: 0 }}>
                {ui.warningZeroFieldsBody}
              </p>
            </div>
          )}

          {summary.signatureCount > 0 && (
            <div
              role="status"
              className="stack"
              style={{
                gap: '0.2rem',
                padding: '0.6rem 0.75rem',
                borderRadius: '0.55rem',
                background: 'rgba(220, 38, 38, 0.08)',
                border: '1px solid rgba(220, 38, 38, 0.3)',
              }}
            >
              <strong
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  color: '#991b1b',
                }}
              >
                <IconShieldCheck size={16} aria-hidden="true" />
                {ui.warningSignatureTitle}
              </strong>
              <p className="meta" style={{ margin: 0, color: '#7f1d1d' }}>
                {formatTemplate(ui.warningSignatureBody, {
                  count: formatNumber(lang, summary.signatureCount),
                })}
              </p>
            </div>
          )}

          {pdfError && (
            <p
              className="meta"
              role="alert"
              style={{
                margin: 0,
                display: 'flex',
                gap: '0.35rem',
                alignItems: 'flex-start',
                color: '#be123c',
                fontWeight: 600,
              }}
            >
              <IconAlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <span>{pdfError}</span>
            </p>
          )}
        </section>

        {/* Flatten & Output Options */}
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAdjustments size={20} aria-hidden="true" />
              {ui.optionsSectionTitle}
            </h2>
            {pendingEdits > 0 && (
              <span
                className="meta"
                style={{
                  fontWeight: 700,
                  color: '#0369a1',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {formatTemplate(ui.pendingEditsBadge, {
                  count: formatNumber(lang, pendingEdits),
                })}
              </span>
            )}
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.55rem',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={flattenAll}
              onChange={(e) => setFlattenAll(e.target.checked)}
              style={{ marginTop: '0.2rem' }}
            />
            <span className="stack" style={{ gap: '0.15rem' }}>
              <span style={{ fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <IconLock size={15} aria-hidden="true" />
                {ui.flattenAllLabel}
              </span>
              <span className="meta">{ui.flattenAllHint}</span>
            </span>
          </label>

          <label
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.55rem',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={stripMetadata}
              onChange={(e) => setStripMetadata(e.target.checked)}
              style={{ marginTop: '0.2rem' }}
            />
            <span className="stack" style={{ gap: '0.15rem' }}>
              <span style={{ fontWeight: 600 }}>{ui.stripMetadataLabel}</span>
              <span className="meta">{ui.stripMetadataHint}</span>
            </span>
          </label>

          <label htmlFor="flatten-output-filename" style={{ fontWeight: 600 }}>
            {ui.outputFilenameLabel}
          </label>
          <input
            id="flatten-output-filename"
            type="text"
            dir="ltr"
            value={outputFilename}
            placeholder={ui.outputFilenamePlaceholder}
            onChange={(e) => setOutputFilename(e.target.value)}
            style={{ width: '100%' }}
          />
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem', justifyContent: 'flex-start' }}>
            <span className="meta">{ui.outputFilenamePreviewLabel}</span>
            <code className="output" dir="ltr" style={{ padding: '0.15rem 0.45rem', wordBreak: 'break-all' }}>
              {resolvedOutputName}
            </code>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn primary"
              disabled={!canExport}
              onClick={() => void handleExport()}
            >
              <IconFileDownload size={18} aria-hidden="true" />
              {exporting
                ? ui.exportingBtn
                : flattenAll
                  ? ui.exportFlattenBtn
                  : ui.exportSaveBtn}
            </button>
            <button
              type="button"
              className="btn"
              disabled={pendingEdits === 0 || busy}
              onClick={handleResetEdits}
            >
              <IconRefresh size={16} aria-hidden="true" />
              {ui.resetEditsBtn}
            </button>
            <Copy text={reportText} common={common}>
              {ui.copyReportLabel}
            </Copy>
          </div>

          {!isRealPdfLoaded && (
            <p className="meta" style={{ margin: 0 }}>
              {ui.exportDemoHint}
            </p>
          )}

          {warningNotice && (
            <p
              className="meta"
              role="alert"
              style={{
                margin: 0,
                display: 'flex',
                gap: '0.35rem',
                alignItems: 'flex-start',
                color: '#b45309',
                fontWeight: 600,
              }}
            >
              <IconAlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <span>{warningNotice}</span>
            </p>
          )}

          {statusMessage && (
            <p
              className="meta"
              role="status"
              style={{
                margin: 0,
                display: 'flex',
                gap: '0.35rem',
                alignItems: 'flex-start',
                color: '#047857',
                fontWeight: 600,
              }}
            >
              <IconCircleCheck size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <span>{statusMessage}</span>
            </p>
          )}
        </section>

        {/* Before → After File Size */}
        <section className="panel stack">
          <h2 style={{ margin: 0 }}>{ui.sizeCompareTitle}</h2>
          <div className="pair">
            <div className="stat">
              <span className="meta">{ui.sizeBeforeLabel}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {fileSize > 0 ? formatFileSize(fileSize, localeCode, sizeUnits) : '—'}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.sizeAfterLabel}</span>
              <strong
                style={{
                  fontVariantNumeric: 'tabular-nums',
                  color:
                    sizeDelta?.direction === 'smaller'
                      ? '#059669'
                      : sizeDelta?.direction === 'larger'
                        ? '#d97706'
                        : undefined,
                }}
              >
                {lastResultSize !== null
                  ? formatFileSize(lastResultSize, localeCode, sizeUnits)
                  : ui.sizePendingLabel}
              </strong>
            </div>
          </div>
          {sizeDelta && (
            <p
              className="meta"
              style={{
                margin: 0,
                fontWeight: 600,
                fontVariantNumeric: 'tabular-nums',
                color:
                  sizeDelta.direction === 'smaller'
                    ? '#047857'
                    : sizeDelta.direction === 'larger'
                      ? '#b45309'
                      : undefined,
              }}
            >
              {sizeDelta.direction === 'smaller'
                ? formatTemplate(ui.sizeSmaller, {
                    pct: formatPercent(lang, Math.abs(sizeDelta.deltaFraction)),
                  })
                : sizeDelta.direction === 'larger'
                  ? formatTemplate(ui.sizeLarger, {
                      pct: formatPercent(lang, Math.abs(sizeDelta.deltaFraction)),
                    })
                  : ui.sizeSame}
            </p>
          )}
        </section>
      </div>

      {/* Right column: KPIs, Distribution Bar SVG, Interactive Field Inspector, Compact Summary */}
      <div className="stack">
        {/* KPIs */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))',
            gap: '0.6rem',
          }}
        >
          <div className="stat">
            <span className="meta">{ui.statTotal}</span>
            <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatNumber(lang, summary.total)}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statFilled}</span>
            <strong style={{ color: '#059669', fontVariantNumeric: 'tabular-nums' }}>
              {formatNumber(lang, summary.filled)}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statBlank}</span>
            <strong style={{ color: '#d97706', fontVariantNumeric: 'tabular-nums' }}>
              {formatNumber(lang, summary.blank)}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statReadOnly}</span>
            <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatNumber(lang, summary.readOnlyCount)}
            </strong>
          </div>
          <div className="stat">
            <span className="meta">{ui.statCompletion}</span>
            <strong style={{ color: '#0284c7', fontVariantNumeric: 'tabular-nums' }}>
              {formatPercent(lang, summary.filledFraction)}
            </strong>
          </div>
        </div>

        {/* Distribution Bar SVG */}
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0 }}>{ui.distTitle}</h2>
            {typeFilter !== 'all' && (
              <button
                type="button"
                className="btn"
                onClick={() => setTypeFilter('all')}
              >
                {ui.filterTypeAll}
              </button>
            )}
          </div>

          {summary.byType.length > 0 ? (
            <>
              <FieldDistributionBarSvg
                byType={summary.byType}
                total={summary.total}
                activeTypeFilter={typeFilter}
                onSelectType={setTypeFilter}
                ui={ui}
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {summary.byType.map((stat) => {
                  const isActive = typeFilter === stat.type;
                  return (
                    <button
                      key={stat.type}
                      type="button"
                      className="btn"
                      aria-pressed={isActive}
                      onClick={() =>
                        setTypeFilter((prev) => (prev === stat.type ? 'all' : stat.type))
                      }
                      style={{
                        padding: '0.28rem 0.6rem',
                        fontSize: '0.82rem',
                        fontVariantNumeric: 'tabular-nums',
                        borderColor: isActive ? stat.color : undefined,
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: '9px',
                          height: '9px',
                          borderRadius: '999px',
                          background: stat.color,
                          display: 'inline-block',
                        }}
                      />
                      <span>{getFieldTypeLabel(stat.type, ui)}</span>
                      <strong>{formatNumber(lang, stat.count)}</strong>
                      <span className="meta">({formatPercent(lang, stat.fraction)})</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="meta" style={{ margin: 0 }}>
              {ui.distEmptyNote}
            </p>
          )}
        </section>

        {/* Field Inspector & Inline Editor */}
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0 }}>{ui.inspectorTitle}</h2>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatTemplate(ui.shownCount, {
                shown: formatNumber(lang, filteredFields.length),
                total: formatNumber(lang, summary.total),
              })}
            </span>
          </div>
          <p className="meta" style={{ margin: 0 }}>
            {ui.inspectorHint}
          </p>

          {summary.total > 0 && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: '0.6rem',
              }}
            >
              <label className="stack" style={{ gap: '0.25rem', fontSize: '0.88rem', fontWeight: 600 }}>
                {ui.searchLabel}
                <input
                  type="search"
                  value={searchQuery}
                  placeholder={ui.searchPlaceholder}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ width: '100%' }}
                />
              </label>

              <label className="stack" style={{ gap: '0.25rem', fontSize: '0.88rem', fontWeight: 600 }}>
                {ui.filterTypeLabel}
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as PdfFieldType | 'all')}
                  style={{ width: '100%' }}
                >
                  <option value="all">{ui.filterTypeAll}</option>
                  {summary.byType.map((stat) => (
                    <option key={stat.type} value={stat.type}>
                      {getFieldTypeLabel(stat.type, ui)} ({formatNumber(lang, stat.count)})
                    </option>
                  ))}
                </select>
              </label>

              <label className="stack" style={{ gap: '0.25rem', fontSize: '0.88rem', fontWeight: 600 }}>
                {ui.filterStatusLabel}
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as FieldStatusFilter)}
                  style={{ width: '100%' }}
                >
                  <option value="all">{ui.filterStatusAll}</option>
                  <option value="filled">{ui.filterStatusFilled}</option>
                  <option value="blank">{ui.filterStatusBlank}</option>
                  <option value="readonly">{ui.filterStatusReadOnly}</option>
                </select>
              </label>
            </div>
          )}

          {summary.total > 0 && filteredFields.length === 0 ? (
            <p className="meta" style={{ margin: 0 }}>
              {ui.noMatchesNote}
            </p>
          ) : (
            <div className="stack" style={{ gap: '0.65rem' }}>
              {visibleInspectorFields.map((field) => {
                const effective = resolveEffectiveValue(field, edits);
                const filled = isFieldFilled(field, effective);
                const edited = isFieldEdited(field, edits);
                const color = FIELD_TYPE_COLORS[field.type];

                return (
                  <div
                    key={field.name}
                    className="stack"
                    style={{
                      gap: '0.45rem',
                      padding: '0.7rem 0.85rem',
                      borderRadius: '0.65rem',
                      border: edited
                        ? '1.5px solid #0284c7'
                        : '1px solid var(--border, rgba(148,163,184,0.35))',
                      background: edited ? 'rgba(2, 132, 199, 0.04)' : undefined,
                      minWidth: 0,
                    }}
                  >
                    <div
                      className="row"
                      style={{ flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}
                    >
                      <strong
                        dir="ltr"
                        style={{
                          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                          fontSize: '0.9rem',
                          wordBreak: 'break-all',
                        }}
                      >
                        {field.name}
                      </strong>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', alignItems: 'center' }}>
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '0.12rem 0.48rem',
                            borderRadius: '999px',
                            color: '#ffffff',
                            background: color,
                          }}
                        >
                          {getFieldTypeLabel(field.type, ui)}
                        </span>

                        {field.readOnly && (
                          <span
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              padding: '0.12rem 0.45rem',
                              borderRadius: '999px',
                              background: 'rgba(100, 116, 139, 0.16)',
                              color: '#334155',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.2rem',
                            }}
                          >
                            <IconLock size={11} aria-hidden="true" />
                            {ui.badgeReadOnly}
                          </span>
                        )}

                        {field.required && (
                          <span
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              padding: '0.12rem 0.45rem',
                              borderRadius: '999px',
                              background: 'rgba(220, 38, 38, 0.12)',
                              color: '#991b1b',
                            }}
                          >
                            {ui.badgeRequired}
                          </span>
                        )}

                        {field.multiline && (
                          <span
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              padding: '0.12rem 0.45rem',
                              borderRadius: '999px',
                              background: 'rgba(148, 163, 184, 0.16)',
                            }}
                          >
                            {ui.badgeMultiline}
                          </span>
                        )}

                        {field.multiSelect && (
                          <span
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              padding: '0.12rem 0.45rem',
                              borderRadius: '999px',
                              background: 'rgba(148, 163, 184, 0.16)',
                            }}
                          >
                            {ui.badgeMultiSelect}
                          </span>
                        )}

                        {field.widgetCount > 1 && (
                          <span
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              padding: '0.12rem 0.45rem',
                              borderRadius: '999px',
                              background: 'rgba(148, 163, 184, 0.16)',
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {formatTemplate(ui.badgeWidgets, {
                              count: formatNumber(lang, field.widgetCount),
                            })}
                          </span>
                        )}

                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '0.12rem 0.45rem',
                            borderRadius: '999px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.2rem',
                            background: edited
                              ? 'rgba(2, 132, 199, 0.14)'
                              : filled
                                ? 'rgba(16, 185, 129, 0.14)'
                                : 'rgba(245, 158, 11, 0.16)',
                            color: edited ? '#0369a1' : filled ? '#047857' : '#92400e',
                          }}
                        >
                          {filled && <IconCheck size={11} aria-hidden="true" />}
                          {edited
                            ? ui.badgeEdited
                            : filled
                              ? ui.badgeFilled
                              : ui.badgeBlank}
                        </span>
                      </div>
                    </div>

                    <FieldInlineControl
                      field={field}
                      effectiveValue={effective}
                      disabled={busy}
                      onChange={handleFieldEdit}
                      ui={ui}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {filteredFields.length > INITIAL_INSPECTOR_LIMIT && (
            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => setShowAllInspector((prev) => !prev)}
              >
                {showAllInspector
                  ? ui.showFewerFieldsBtn
                  : formatTemplate(ui.showAllFieldsBtn, {
                      total: formatNumber(lang, filteredFields.length),
                    })}
              </button>
            </div>
          )}
        </section>

        {/* Compact Summary Table */}
        {summary.total > 0 && (
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconTable size={20} aria-hidden="true" />
              {ui.tableToggleTitle}
            </h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colFieldName}</th>
                    <th>{ui.colFieldType}</th>
                    <th>{ui.colFieldStatus}</th>
                    <th>{ui.colFieldValue}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleTableFields.map((field) => {
                    const effective = resolveEffectiveValue(field, edits);
                    const display = formatFieldValueText(effective);
                    return (
                      <tr key={field.name}>
                        <td>
                          <span dir="ltr">{field.name}</span>
                        </td>
                        <td>{getFieldTypeLabel(field.type, ui)}</td>
                        <td>{field.readOnly ? ui.statusLocked : ui.statusEditable}</td>
                        <td style={{ wordBreak: 'break-word' }}>
                          {display.trim().length > 0 ? (
                            <span dir="ltr">{display}</span>
                          ) : (
                            ui.valueEmptyDash
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {activeFields.length > INITIAL_TABLE_LIMIT && (
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowAllTable((prev) => !prev)}
                >
                  {showAllTable
                    ? ui.showFewerFieldsBtn
                    : formatTemplate(ui.showAllFieldsBtn, {
                        total: formatNumber(lang, activeFields.length),
                      })}
                </button>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
