import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconDownload,
  IconEdit,
  IconEraser,
  IconFileTypePdf,
  IconShieldCheck,
  IconShieldExclamation,
  IconSparkles,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  auditPrivacyRisks,
  buildJsonExport,
  buildMetadataDiff,
  buildTargetMetadata,
  createEmptyMetadata,
  DEFAULT_STRIP_OPTIONS,
  EDITABLE_FIELD_ORDER,
  formatSignedInteger,
  isLargePdfFile,
  MAX_EDIT_FIELD_LENGTH,
  sanitizeJsonFilename,
  sanitizeOutputFilename,
  validateEditedMetadata,
  type DiffStatus,
  type EditableMetadataKey,
  type MetadataFieldKey,
  type MetadataMode,
  type PdfMetadataFields,
  type PdfMetadataSnapshot,
  type PrivacyRiskFlag,
  type PrivacyRiskLevel,
  type RiskCategory,
  type RiskSeverity,
  type StripOptions,
} from './metadata';
import {
  applyPdfMetadataChanges,
  generateSamplePdfWithMetadata,
  PdfProcessingError,
  readPdfMetadata,
  SAMPLE_PDF_FILENAME,
} from './pdf';

interface VerifiedOutput {
  bytes: Uint8Array;
  snapshot: PdfMetadataSnapshot;
}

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
  const absBytes = Math.abs(bytes);
  const fmt = new Intl.NumberFormat(localeCode, { maximumFractionDigits: 1 });
  const sign = bytes < 0 ? '-' : '';
  if (absBytes < 1024) return `${sign}${fmt.format(absBytes)} ${units.b}`;
  if (absBytes < 1024 * 1024) return `${sign}${fmt.format(absBytes / 1024)} ${units.kb}`;
  return `${sign}${fmt.format(absBytes / (1024 * 1024))} ${units.mb}`;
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
  }
  return ui.errorPdfFailed;
}

function fieldLabel(
  field: MetadataFieldKey | 'xmp' | 'customInfo',
  ui: Record<string, string>,
): string {
  switch (field) {
    case 'title':
      return ui.fieldTitle;
    case 'author':
      return ui.fieldAuthor;
    case 'subject':
      return ui.fieldSubject;
    case 'keywords':
      return ui.fieldKeywords;
    case 'creator':
      return ui.fieldCreator;
    case 'producer':
      return ui.fieldProducer;
    case 'creationDate':
      return ui.fieldCreationDate;
    case 'modificationDate':
      return ui.fieldModificationDate;
    case 'xmp':
      return ui.fieldXmp;
    case 'customInfo':
      return ui.fieldCustomInfo;
  }
}

function riskLevelLabel(level: PrivacyRiskLevel, ui: Record<string, string>): string {
  switch (level) {
    case 'clean':
      return ui.riskClean;
    case 'low':
      return ui.riskLow;
    case 'medium':
      return ui.riskMedium;
    case 'high':
      return ui.riskHigh;
  }
}

function riskSeverityLabel(severity: RiskSeverity, ui: Record<string, string>): string {
  switch (severity) {
    case 'high':
      return ui.severityHigh;
    case 'medium':
      return ui.severityMedium;
    case 'low':
      return ui.severityLow;
  }
}

function riskCategoryText(category: RiskCategory, ui: Record<string, string>): string {
  switch (category) {
    case 'author':
      return ui.flagAuthor;
    case 'email':
      return ui.flagEmail;
    case 'softwarePath':
      return ui.flagSoftwarePath;
    case 'softwareVersion':
      return ui.flagSoftwareVersion;
    case 'softwareInfo':
      return ui.flagSoftwareInfo;
    case 'timestamp':
      return ui.flagTimestamp;
    case 'xmpStream':
      return ui.flagXmpStream;
    case 'customInfo':
      return ui.flagCustomInfo;
    case 'keywords':
      return ui.flagKeywords;
    case 'documentInfo':
      return ui.flagDocumentInfo;
  }
}

function diffStatusLabel(status: DiffStatus, ui: Record<string, string>): string {
  switch (status) {
    case 'removed':
      return ui.statusRemoved;
    case 'modified':
      return ui.statusModified;
    case 'added':
      return ui.statusAdded;
    case 'unchanged':
      return ui.statusUnchanged;
  }
}

function severityColor(severity: RiskSeverity | PrivacyRiskLevel): string {
  switch (severity) {
    case 'high':
      return '#b91c1c';
    case 'medium':
      return '#b45309';
    case 'low':
      return '#1d4ed8';
    case 'clean':
      return '#15803d';
  }
}

function diffStatusColor(status: DiffStatus): string {
  switch (status) {
    case 'removed':
      return '#15803d';
    case 'modified':
      return '#b45309';
    case 'added':
      return '#1d4ed8';
    case 'unchanged':
      return 'inherit';
  }
}

function triggerPdfDownload(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes.slice()], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

export default function App({ lang, ui, common }: AppProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fileName, setFileName] = useState('');
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [snapshot, setSnapshot] = useState<PdfMetadataSnapshot | null>(null);
  const [mode, setMode] = useState<MetadataMode>('strip');
  const [edited, setEdited] = useState<PdfMetadataFields>(createEmptyMetadata);
  const [stripOptions, setStripOptions] = useState<StripOptions>({ ...DEFAULT_STRIP_OPTIONS });
  const [verified, setVerified] = useState<VerifiedOutput | null>(null);

  const [loadingPdf, setLoadingPdf] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [validationError, setValidationError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const localeCode = getLocale(lang).code;
  const sizeUnits = useMemo(
    () => ({ b: ui.unitBytes, kb: ui.unitKb, mb: ui.unitMb }),
    [ui.unitBytes, ui.unitKb, ui.unitMb],
  );

  const xmpBeforePresent = Boolean(snapshot && (snapshot.hasCatalogXmp || snapshot.xmpScan.found));

  const auditBefore = useMemo(() => {
    if (!snapshot) return null;
    return auditPrivacyRisks(snapshot.fields, xmpBeforePresent, snapshot.customKeys);
  }, [snapshot, xmpBeforePresent]);

  const plannedAfterFields = useMemo(() => {
    if (!snapshot) return createEmptyMetadata();
    return buildTargetMetadata(snapshot.fields, mode, edited, stripOptions);
  }, [snapshot, mode, edited, stripOptions]);

  const plannedXmpAfter = useMemo(() => {
    if (!snapshot) return false;
    return stripOptions.removeXmp ? false : xmpBeforePresent;
  }, [snapshot, stripOptions.removeXmp, xmpBeforePresent]);

  const plannedCustomAfter = useMemo(() => {
    if (!snapshot) return [] as string[];
    return stripOptions.removeCustomInfo ? ([] as string[]) : snapshot.customKeys;
  }, [snapshot, stripOptions.removeCustomInfo]);

  const effectiveAfterFields = verified ? verified.snapshot.fields : plannedAfterFields;
  const effectiveXmpAfter = verified
    ? verified.snapshot.hasCatalogXmp || verified.snapshot.xmpScan.found
    : plannedXmpAfter;
  const effectiveCustomAfter = verified ? verified.snapshot.customKeys : plannedCustomAfter;
  const effectiveSizeAfter = verified ? verified.snapshot.fileSize : snapshot?.fileSize ?? 0;

  const auditAfter = useMemo(() => {
    if (!snapshot) return null;
    return auditPrivacyRisks(effectiveAfterFields, effectiveXmpAfter, effectiveCustomAfter);
  }, [snapshot, effectiveAfterFields, effectiveXmpAfter, effectiveCustomAfter]);

  const diffSummary = useMemo(() => {
    if (!snapshot) return null;
    return buildMetadataDiff(
      snapshot.fields,
      effectiveAfterFields,
      xmpBeforePresent,
      effectiveXmpAfter,
      snapshot.customKeys,
      effectiveCustomAfter,
      snapshot.fileSize,
      effectiveSizeAfter,
    );
  }, [
    snapshot,
    effectiveAfterFields,
    xmpBeforePresent,
    effectiveXmpAfter,
    effectiveCustomAfter,
    effectiveSizeAfter,
  ]);

  const outputFilename = useMemo(
    () => (fileName ? sanitizeOutputFilename(fileName, mode) : ''),
    [fileName, mode],
  );

  const jsonFilename = useMemo(
    () => (fileName ? sanitizeJsonFilename(fileName) : 'metadata-report.json'),
    [fileName],
  );

  const jsonReport = useMemo(() => {
    if (!snapshot || !auditBefore || !auditAfter || !diffSummary) return '';
    return buildJsonExport({
      fileName,
      exportedAt: new Date().toISOString(),
      pageCount: snapshot.pageCount,
      fileSizeBeforeBytes: snapshot.fileSize,
      fileSizeAfterBytes: effectiveSizeAfter,
      mode,
      before: snapshot.fields,
      after: effectiveAfterFields,
      customKeysBefore: snapshot.customKeys,
      customKeysAfter: effectiveCustomAfter,
      xmpDetectedBefore: xmpBeforePresent,
      xmpDetectedAfter: effectiveXmpAfter,
      auditBefore,
      auditAfter,
      diff: diffSummary,
    });
  }, [
    snapshot,
    auditBefore,
    auditAfter,
    diffSummary,
    fileName,
    effectiveSizeAfter,
    mode,
    effectiveAfterFields,
    effectiveCustomAfter,
    xmpBeforePresent,
    effectiveXmpAfter,
  ]);

  const largeFile = Boolean(snapshot && isLargePdfFile(snapshot.fileSize));

  async function loadPdfBytes(name: string, bytes: Uint8Array) {
    const info = await readPdfMetadata(bytes);
    setFileName(name);
    setPdfBytes(bytes);
    setSnapshot(info);
    setEdited({ ...info.fields });
    setStripOptions({ ...DEFAULT_STRIP_OPTIONS });
    setMode('strip');
    setVerified(null);
    setValidationError('');
    setSuccessMessage('');
  }

  async function handleFileLoad(file: File) {
    setPdfError('');
    setValidationError('');
    setSuccessMessage('');

    if (!isLikelyPdfFile(file)) {
      setPdfError(ui.errorNotPdf);
      return;
    }

    setLoadingPdf(true);
    try {
      const buffer = await file.arrayBuffer();
      await loadPdfBytes(file.name, new Uint8Array(buffer));
    } catch (err) {
      setFileName('');
      setPdfBytes(null);
      setSnapshot(null);
      setVerified(null);
      setPdfError(mapPdfError(err, ui));
    } finally {
      setLoadingPdf(false);
    }
  }

  async function handleLoadSample() {
    setPdfError('');
    setValidationError('');
    setSuccessMessage('');
    setLoadingSample(true);
    try {
      const sampleBytes = await generateSamplePdfWithMetadata();
      await loadPdfBytes(SAMPLE_PDF_FILENAME, sampleBytes);
    } catch (err) {
      setPdfError(mapPdfError(err, ui));
    } finally {
      setLoadingSample(false);
    }
  }

  function handleClearFile() {
    setFileName('');
    setPdfBytes(null);
    setSnapshot(null);
    setEdited(createEmptyMetadata());
    setStripOptions({ ...DEFAULT_STRIP_OPTIONS });
    setVerified(null);
    setPdfError('');
    setValidationError('');
    setSuccessMessage('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      void handleFileLoad(file);
    }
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
    if (file) {
      void handleFileLoad(file);
    }
  }

  function handleModeChange(nextMode: MetadataMode) {
    setMode(nextMode);
    setVerified(null);
    setValidationError('');
    setSuccessMessage('');
  }

  function handleOptionToggle(key: keyof StripOptions) {
    setStripOptions((prev) => ({ ...prev, [key]: !prev[key] }));
    setVerified(null);
    setSuccessMessage('');
  }

  function handleFieldChange(key: EditableMetadataKey, value: string) {
    setEdited((prev) => ({ ...prev, [key]: value }));
    setVerified(null);
    setValidationError('');
    setSuccessMessage('');
  }

  async function processOutput(): Promise<VerifiedOutput | null> {
    if (!pdfBytes || !snapshot || !auditBefore) return null;

    setPdfError('');
    setValidationError('');
    setSuccessMessage('');

    let fieldsToApply = edited;
    if (mode === 'edit') {
      const check = validateEditedMetadata(edited);
      if (!check.ok) {
        const label = fieldLabel(check.field, ui);
        setValidationError(
          check.reason === 'tooLong'
            ? formatTemplate(ui.errorFieldTooLong, { field: label, max: MAX_EDIT_FIELD_LENGTH })
            : formatTemplate(ui.errorFieldControlChars, { field: label }),
        );
        return null;
      }
      fieldsToApply = check.fields;
    }

    setProcessing(true);
    try {
      const outBytes = await applyPdfMetadataChanges(pdfBytes, mode, fieldsToApply, stripOptions);
      const outSnapshot = await readPdfMetadata(outBytes);
      const nextVerified: VerifiedOutput = { bytes: outBytes, snapshot: outSnapshot };
      setVerified(nextVerified);

      const nextXmp = outSnapshot.hasCatalogXmp || outSnapshot.xmpScan.found;
      const nextAudit = auditPrivacyRisks(outSnapshot.fields, nextXmp, outSnapshot.customKeys);
      const nextDiff = buildMetadataDiff(
        snapshot.fields,
        outSnapshot.fields,
        xmpBeforePresent,
        nextXmp,
        snapshot.customKeys,
        outSnapshot.customKeys,
        snapshot.fileSize,
        outSnapshot.fileSize,
      );

      setSuccessMessage(
        formatTemplate(ui.savedSuccess, {
          filename: outputFilename,
          beforeScore: auditBefore.score,
          afterScore: nextAudit.score,
          changed: nextDiff.totalChanged,
        }),
      );
      return nextVerified;
    } catch (err) {
      setPdfError(mapPdfError(err, ui));
      return null;
    } finally {
      setProcessing(false);
    }
  }

  async function handleDownload() {
    if (verified) {
      triggerPdfDownload(verified.bytes, outputFilename);
      return;
    }
    const result = await processOutput();
    if (result) {
      triggerPdfDownload(result.bytes, outputFilename);
    }
  }

  const busy = loadingPdf || loadingSample || processing;

  const formattedDelta = useMemo(() => {
    if (!verified || !diffSummary) return ui.statSizeDeltaPending;
    const rawDelta = diffSummary.sizeDeltaBytes;
    const pct = `${formatSignedInteger(diffSummary.sizeDeltaPercent)}%`;
    return `${rawDelta > 0 ? '+' : ''}${formatFileSize(rawDelta, localeCode, sizeUnits)} (${pct})`;
  }, [verified, diffSummary, ui.statSizeDeltaPending, localeCode, sizeUnits]);

  const inputIdPrefix = 'pdf-meta';

  return (
    <div className="split">
      <div className="stack">
        <div
          className="panel stack"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            borderStyle: 'dashed',
            borderWidth: '1.5px',
            borderColor: dragging ? 'var(--accent, currentColor)' : undefined,
          }}
        >
          <label htmlFor={`${inputIdPrefix}-file`} style={{ fontWeight: 600 }}>
            {ui.uploadLabel}
          </label>
          <p className="meta" style={{ margin: 0 }}>
            {ui.dropHint}
          </p>

          <input
            ref={fileInputRef}
            id={`${inputIdPrefix}-file`}
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
            disabled={busy}
            style={{ maxWidth: '100%' }}
          />

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={18} aria-hidden />
              {loadingPdf ? ui.readingPdf : ui.chooseFile}
            </button>

            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => void handleLoadSample()}
            >
              <IconSparkles size={18} aria-hidden />
              {loadingSample ? ui.loadingSample : ui.loadSample}
            </button>

            {pdfBytes && (
              <button type="button" className="btn" disabled={busy} onClick={handleClearFile}>
                <IconTrash size={18} aria-hidden />
                {ui.removeFile}
              </button>
            )}
          </div>

          {fileName && snapshot && (
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  fontWeight: 600,
                  wordBreak: 'break-word',
                }}
              >
                <IconFileTypePdf size={18} aria-hidden />
                <span dir="ltr">{fileName}</span>
              </span>
              <span className="meta">
                {formatFileSize(snapshot.fileSize, localeCode, sizeUnits)} ·{' '}
                {formatTemplate(ui.fileSummaryPages, { count: snapshot.pageCount })}
              </span>
            </div>
          )}

          {largeFile && (
            <p className="meta" role="status" style={{ margin: 0 }}>
              {ui.largeFileWarning}
            </p>
          )}
        </div>

        {snapshot && (
          <div className="panel stack">
            <strong style={{ fontSize: '0.95rem' }}>{ui.modeSectionTitle}</strong>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              <button
                type="button"
                className={mode === 'strip' ? 'btn primary' : 'btn'}
                aria-pressed={mode === 'strip'}
                disabled={busy}
                onClick={() => handleModeChange('strip')}
              >
                <IconEraser size={18} aria-hidden />
                {ui.modeStrip}
              </button>
              <button
                type="button"
                className={mode === 'edit' ? 'btn primary' : 'btn'}
                aria-pressed={mode === 'edit'}
                disabled={busy}
                onClick={() => handleModeChange('edit')}
              >
                <IconEdit size={18} aria-hidden />
                {ui.modeEdit}
              </button>
            </div>

            <p className="meta" style={{ margin: 0 }}>
              {mode === 'strip' ? ui.modeStripHint : ui.modeEditHint}
            </p>

            {mode === 'edit' && (
              <div className="stack" style={{ gap: '0.65rem' }}>
                {EDITABLE_FIELD_ORDER.map((key) => {
                  const id = `${inputIdPrefix}-${key}`;
                  return (
                    <label key={key} htmlFor={id}>
                      {fieldLabel(key, ui)}
                      <input
                        id={id}
                        type="text"
                        value={edited[key]}
                        maxLength={MAX_EDIT_FIELD_LENGTH + 20}
                        placeholder={key === 'keywords' ? ui.fieldKeywordsPlaceholder : undefined}
                        onChange={(e) => handleFieldChange(key, e.target.value)}
                        disabled={busy}
                      />
                    </label>
                  );
                })}
              </div>
            )}

            <div className="stack" style={{ gap: '0.45rem' }}>
              <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={stripOptions.removeXmp}
                  disabled={busy}
                  onChange={() => handleOptionToggle('removeXmp')}
                />
                <span>{ui.optionRemoveXmp}</span>
              </label>

              <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={stripOptions.removeTimestamps}
                  disabled={busy}
                  onChange={() => handleOptionToggle('removeTimestamps')}
                />
                <span>{ui.optionRemoveTimestamps}</span>
              </label>

              <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={stripOptions.removeCustomInfo}
                  disabled={busy}
                  onChange={() => handleOptionToggle('removeCustomInfo')}
                />
                <span>{ui.optionRemoveCustom}</span>
              </label>
            </div>

            {validationError && (
              <p role="alert" style={{ margin: 0, color: '#b91c1c' }}>
                {validationError}
              </p>
            )}

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => void processOutput()}
              >
                {processing ? ui.applyingChanges : ui.applyPreviewButton}
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={busy}
                onClick={() => void handleDownload()}
              >
                <IconDownload size={18} aria-hidden />
                {mode === 'strip' ? ui.downloadCleanedButton : ui.downloadEditedButton}
              </button>
            </div>

            <div className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.outputFilenameLabel}</span>
              <code className="output" dir="ltr" style={{ wordBreak: 'break-word' }}>
                {outputFilename}
              </code>
            </div>

            <p className="meta" style={{ margin: 0 }}>
              {ui.honestScopeNote}
            </p>
          </div>
        )}
      </div>

      <div className="panel stack" aria-live="polite">
        <h2>{ui.resultsTitle}</h2>

        {pdfError && (
          <p role="alert" style={{ margin: 0, color: '#b91c1c' }}>
            {pdfError}
          </p>
        )}

        {!snapshot || !auditBefore || !auditAfter || !diffSummary ? (
          <p className="meta">{ui.emptyState}</p>
        ) : (
          <>
            <div className="pair">
              <div className="stat">
                <span>{ui.auditScoreLabel}</span>
                <strong
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    color: severityColor(auditBefore.level),
                  }}
                >
                  {auditBefore.level === 'clean' ? (
                    <IconShieldCheck size={20} aria-hidden />
                  ) : (
                    <IconShieldExclamation size={20} aria-hidden />
                  )}
                  <span dir="ltr">
                    {formatTemplate(ui.auditScoreValue, { score: auditBefore.score })}
                  </span>
                </strong>
                <span className="meta" style={{ margin: 0 }}>
                  {riskLevelLabel(auditBefore.level, ui)} ·{' '}
                  {formatTemplate(ui.auditBeforeAfter, {
                    before: auditBefore.score,
                    after: auditAfter.score,
                  })}
                </span>
              </div>

              <div className="stat">
                <span>{ui.statSizeDelta}</span>
                <strong dir="ltr">{formattedDelta}</strong>
                <span className="meta" style={{ margin: 0 }}>
                  {ui.statXmpStatus}:{' '}
                  {xmpBeforePresent ? ui.xmpDetected : ui.xmpNotDetected}
                </span>
              </div>
            </div>

            <div className="pair">
              <div className="stat">
                <span>{ui.statPopulatedFields}</span>
                <strong>{auditBefore.populatedFieldCount}</strong>
              </div>
              <div className="stat">
                <span>{ui.statRiskFlags}</span>
                <strong>{auditBefore.flags.length}</strong>
              </div>
              <div className="stat">
                <span>{ui.statChangedEntries}</span>
                <strong>{diffSummary.totalChanged}</strong>
              </div>
            </div>

            {successMessage && (
              <p className="meta" role="status" style={{ margin: 0 }}>
                {successMessage}
              </p>
            )}

            <div className="stack" style={{ gap: '0.45rem' }}>
              <strong style={{ fontSize: '0.95rem' }}>{ui.flagsTitle}</strong>
              {auditBefore.flags.length === 0 ? (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.noFlags}
                </p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colField}</th>
                        <th>{ui.colStatus}</th>
                        <th>{ui.flagsTitle}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditBefore.flags.map((flag: PrivacyRiskFlag) => (
                        <tr key={flag.id}>
                          <td>
                            <strong>{fieldLabel(flag.field, ui)}</strong>
                          </td>
                          <td>
                            <span
                              style={{
                                fontWeight: 600,
                                color: severityColor(flag.severity),
                              }}
                            >
                              {riskSeverityLabel(flag.severity, ui)} (+{flag.points})
                            </span>
                          </td>
                          <td>{riskCategoryText(flag.category, ui)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {xmpBeforePresent && (
              <div className="panel stack" style={{ gap: '0.45rem' }}>
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <strong style={{ fontSize: '0.92rem' }}>{ui.xmpTitle}</strong>
                  <span className="meta">
                    {formatTemplate(ui.xmpStreamsCount, {
                      count: Math.max(1, snapshot.xmpScan.streamCount),
                    })}
                  </span>
                </div>

                {snapshot.xmpScan.tagsFound.length > 0 && (
                  <div className="stack" style={{ gap: '0.2rem' }}>
                    <span className="meta">{ui.xmpTagsLabel}</span>
                    <code className="output" dir="ltr" style={{ wordBreak: 'break-word' }}>
                      {snapshot.xmpScan.tagsFound.join(', ')}
                    </code>
                  </div>
                )}

                {snapshot.xmpScan.snippet && (
                  <div className="stack" style={{ gap: '0.2rem' }}>
                    <span className="meta">{ui.xmpSnippetLabel}</span>
                    <pre
                      dir="ltr"
                      style={{
                        margin: 0,
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                        fontSize: '0.82rem',
                      }}
                    >
                      {snapshot.xmpScan.snippet}
                    </pre>
                  </div>
                )}

                {!snapshot.hasCatalogXmp && snapshot.xmpScan.found && (
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.xmpFallbackNote}
                  </p>
                )}
              </div>
            )}

            <div className="stack" style={{ gap: '0.45rem' }}>
              <strong style={{ fontSize: '0.95rem' }}>{ui.diffTitle}</strong>
              <p className="meta" style={{ margin: 0 }}>
                {verified
                  ? formatTemplate(ui.diffModeVerified, {
                      beforeSize: formatFileSize(snapshot.fileSize, localeCode, sizeUnits),
                      afterSize: formatFileSize(verified.snapshot.fileSize, localeCode, sizeUnits),
                    })
                  : ui.diffModePreview}
              </p>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colField}</th>
                      <th>{ui.colBefore}</th>
                      <th>{ui.colAfter}</th>
                      <th>{ui.colStatus}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diffSummary.entries.map((entry) => {
                      const beforeDisplay =
                        entry.field === 'xmp' && entry.before
                          ? ui.xmpPresentValue
                          : entry.before || ui.valueEmpty;
                      const afterDisplay =
                        entry.field === 'xmp' && entry.after
                          ? ui.xmpPresentValue
                          : entry.after || ui.valueEmpty;
                      return (
                        <tr key={entry.field}>
                          <td>
                            <strong>{fieldLabel(entry.field, ui)}</strong>
                          </td>
                          <td style={{ wordBreak: 'break-word', maxWidth: '14rem' }}>
                            <span dir="auto">{beforeDisplay}</span>
                          </td>
                          <td style={{ wordBreak: 'break-word', maxWidth: '14rem' }}>
                            <span dir="auto">{afterDisplay}</span>
                          </td>
                          <td>
                            <span
                              style={{
                                fontWeight: entry.status === 'unchanged' ? 400 : 600,
                                color: diffStatusColor(entry.status),
                              }}
                            >
                              {diffStatusLabel(entry.status, ui)}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <strong style={{ fontSize: '0.95rem' }}>{ui.exportTitle}</strong>
              <p className="meta" style={{ margin: 0 }}>
                {ui.exportHint}
              </p>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <Copy text={jsonReport} common={common} />
                <Download
                  common={common}
                  text={jsonReport}
                  name={jsonFilename}
                  type="application/json"
                />
              </div>
            </div>
          </>
        )}

        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyNote}
        </p>
      </div>
    </div>
  );
}
