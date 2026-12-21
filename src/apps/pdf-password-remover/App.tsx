import {
  useCallback,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconEye,
  IconEyeOff,
  IconFileTypePdf,
  IconFileUpload,
  IconInfoCircle,
  IconLock,
  IconLockOpen,
  IconShieldCheck,
  IconSparkles,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DPI_OPTIONS,
  DEFAULT_SAMPLE_PASSWORD,
  MAX_PDF_BYTES,
  PERMISSION_FLAGS,
  countRestrictedPermissions,
  inspectPdfEncryption,
  type DpiOption,
  type PdfEncryptionInfo,
  type PermissionFlagKey,
  type UnlockReport,
} from './unlockPdf';
import {
  PdfUnlockError,
  generateSampleEncryptedPdfBytes,
  unlockPdfToCleanBytes,
} from './pdfOps';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function mapUnlockError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof PdfUnlockError) {
    switch (err.code) {
      case 'empty':
        return ui.errorEmpty;
      case 'tooLarge':
        return ui.errorTooLarge;
      case 'notPdf':
        return ui.errorNotPdf;
      case 'needsPassword':
        return ui.errorNeedsPassword;
      case 'wrongPassword':
        return ui.errorWrongPassword;
      case 'tooManyPages':
        return ui.errorTooManyPages;
      case 'canvas':
        return ui.errorCanvas;
      case 'export':
        return ui.errorExport;
      case 'corrupt':
        return ui.errorCorrupt;
    }
  }
  return ui.errorCorrupt;
}

function getPermissionLabel(key: PermissionFlagKey, ui: Record<string, string>): string {
  switch (key) {
    case 'canPrint':
      return ui.permPrint;
    case 'canModify':
      return ui.permModify;
    case 'canCopy':
      return ui.permCopy;
    case 'canAnnotate':
      return ui.permAnnotate;
    case 'canFillForms':
      return ui.permFillForms;
    case 'canExtractAccessible':
      return ui.permExtractAccessible;
    case 'canAssemble':
      return ui.permAssemble;
    case 'canPrintHighRes':
      return ui.permPrintHighRes;
  }
}

function getDpiMeta(dpi: DpiOption, ui: Record<string, string>): { label: string; hint: string } {
  if (dpi === 150) return { label: ui.dpi150Label, hint: ui.dpi150Hint };
  if (dpi === 200) return { label: ui.dpi200Label, hint: ui.dpi200Hint };
  return { label: ui.dpi300Label, hint: ui.dpi300Hint };
}

function getAlgorithmDisplay(info: PdfEncryptionInfo, ui: Record<string, string>): string {
  if (!info.isEncrypted || info.algorithm === 'none') return ui.valueNone;
  if (info.algorithm === 'unknown') return ui.valueUnknown;
  return info.algorithmLabel;
}

function triggerPdfDownload(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export default function App({ lang, ui }: AppProps) {
  const dir = getLocale(lang).dir;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pdfBytesRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const unlockedBytesRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  const [filename, setFilename] = useState<string>('');
  const [fileSize, setFileSize] = useState<number>(0);
  const [encInfo, setEncInfo] = useState<PdfEncryptionInfo | null>(null);
  const [isSample, setIsSample] = useState<boolean>(false);

  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [dpi, setDpi] = useState<DpiOption>(200);

  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [busyMode, setBusyMode] = useState<'idle' | 'sample' | 'unlocking'>('idle');
  const [progress, setProgress] = useState<{ done: number; total: number; label: string } | null>(
    null,
  );
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');

  const [report, setReport] = useState<UnlockReport | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');

  const isBusy = busyMode !== 'idle';
  const hasFile = Boolean(encInfo && fileSize > 0);
  const restrictedCount = encInfo ? countRestrictedPermissions(encInfo.permissions) : 0;

  const loadPdfBytes = useCallback(
    (
      bytes: Uint8Array<ArrayBuffer>,
      docName: string,
      fromSample: boolean,
    ) => {
      const info = inspectPdfEncryption(bytes);
      pdfBytesRef.current = new Uint8Array(bytes);
      unlockedBytesRef.current = null;
      setFilename(docName);
      setFileSize(bytes.byteLength);
      setEncInfo(info);
      setIsSample(fromSample);
      setPassword('');
      setReport(null);
      setPreviewDataUrl('');
      setErrorMsg('');

      if (fromSample) {
        setStatusMsg(formatTemplate(ui.statusSampleLoaded, { password: DEFAULT_SAMPLE_PASSWORD }));
      } else if (info.isEncrypted) {
        setStatusMsg(ui.statusLoadedEncrypted);
      } else {
        setStatusMsg(ui.statusLoadedUnencrypted);
      }
    },
    [ui],
  );

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setErrorMsg('');
      if (file.size === 0) {
        setErrorMsg(ui.errorEmpty);
        return;
      }
      if (file.size > MAX_PDF_BYTES) {
        setErrorMsg(ui.errorTooLarge);
        return;
      }
      const lower = file.name.toLowerCase();
      if (file.type && file.type !== 'application/pdf' && !lower.endsWith('.pdf')) {
        setErrorMsg(ui.errorNotPdf);
        return;
      }
      try {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const probeLen = Math.min(bytes.byteLength, 1024);
        let header = '';
        for (let i = 0; i < probeLen; i += 1) {
          header += String.fromCharCode(bytes[i]);
        }
        if (!header.includes('%PDF-')) {
          setErrorMsg(ui.errorNotPdf);
          return;
        }
        loadPdfBytes(bytes, file.name, false);
      } catch {
        setErrorMsg(ui.errorCorrupt);
      }
    },
    [loadPdfBytes, ui],
  );

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    void handleFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  const handleLoadSample = async () => {
    setErrorMsg('');
    setStatusMsg('');
    setBusyMode('sample');
    setProgress({ done: 0, total: 1, label: ui.loadingSample });
    try {
      const sample = await generateSampleEncryptedPdfBytes(DEFAULT_SAMPLE_PASSWORD);
      loadPdfBytes(sample.bytes, sample.filename, true);
    } catch (err) {
      setErrorMsg(mapUnlockError(err, ui));
    } finally {
      setBusyMode('idle');
      setProgress(null);
    }
  };

  const handleClear = () => {
    pdfBytesRef.current = null;
    unlockedBytesRef.current = null;
    setFilename('');
    setFileSize(0);
    setEncInfo(null);
    setIsSample(false);
    setPassword('');
    setShowPassword(false);
    setReport(null);
    setPreviewDataUrl('');
    setErrorMsg('');
    setStatusMsg('');
  };

  const handleUnlock = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    const sourceBytes = pdfBytesRef.current;
    if (!sourceBytes || !hasFile || isBusy) return;

    setErrorMsg('');
    setStatusMsg('');
    setReport(null);
    setPreviewDataUrl('');
    unlockedBytesRef.current = null;
    setBusyMode('unlocking');
    setProgress({ done: 0, total: 1, label: ui.progressVerifying });

    try {
      const result = await unlockPdfToCleanBytes({
        bytes: sourceBytes,
        filename,
        password,
        dpi,
        onProgress: (done, total, pageNumber) => {
          setProgress({
            done,
            total,
            label: formatTemplate(ui.progressRendering, { done, total, page: pageNumber }),
          });
        },
      });

      unlockedBytesRef.current = result.bytes;
      setReport(result.report);
      setPreviewDataUrl(result.previewDataUrl);
      setStatusMsg(
        formatTemplate(ui.statusUnlocked, {
          pages: formatNumber(lang, result.pageCount),
          filename: result.report.outputFilename,
        }),
      );
    } catch (err) {
      setErrorMsg(mapUnlockError(err, ui));
    } finally {
      setBusyMode('idle');
      setProgress(null);
    }
  };

  const handleDownload = () => {
    if (!unlockedBytesRef.current || !report) return;
    triggerPdfDownload(unlockedBytesRef.current, report.outputFilename);
  };

  const handleFillDemoPassword = () => {
    setPassword(DEFAULT_SAMPLE_PASSWORD);
    setErrorMsg('');
  };

  const revText =
    encInfo && (encInfo.version !== null || encInfo.revision !== null)
      ? formatTemplate(ui.versionRevisionFormat, {
          v: encInfo.version !== null ? encInfo.version : '—',
          r: encInfo.revision !== null ? encInfo.revision : '—',
        })
      : ui.valueNone;

  const keyLenText =
    encInfo && encInfo.keyLengthBits !== null
      ? formatTemplate(ui.keyStrengthFormat, { bits: formatNumber(lang, encInfo.keyLengthBits) })
      : ui.valueNone;

  return (
    <div className="stack" dir={dir}>
      {/* Authorized-Use & Local-Only Notice */}
      <div
        className="panel"
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '12px',
          background: 'var(--soft)',
          borderColor: 'var(--strong)',
        }}
      >
        <IconShieldCheck size={20} aria-hidden style={{ color: 'var(--blue)', flexShrink: 0, marginTop: '2px' }} />
        <div style={{ fontSize: '13.5px', lineHeight: 1.5, color: 'var(--navy)' }}>
          <strong>{ui.authorizedTitle}</strong>{' '}
          <span style={{ color: 'var(--slate)' }}>{ui.authorizedBody}</span>
        </div>
      </div>

      {/* Dropzone & Sample Encrypted PDF Bar */}
      <div
        className="panel"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        style={{
          borderStyle: 'dashed',
          borderWidth: 2,
          borderColor: isDragging ? 'var(--blue)' : 'var(--strong)',
          background: isDragging ? 'var(--soft)' : undefined,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <IconFileTypePdf size={32} aria-hidden style={{ color: 'var(--blue)', flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, color: 'var(--navy)', overflowWrap: 'anywhere' }}>
                {filename || ui.dropTitle}
              </div>
              <div className="meta">
                {hasFile
                  ? formatTemplate(ui.fileSummary, {
                      size: formatBytes(lang, fileSize),
                      status: encInfo?.isEncrypted ? ui.statusEncrypted : ui.statusUnencrypted,
                    })
                  : formatTemplate(ui.dropHint, { password: DEFAULT_SAMPLE_PASSWORD })}
              </div>
            </div>
          </div>

          <div className="actions" style={{ margin: 0 }}>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleInputChange}
              style={{ display: 'none' }}
              aria-label={ui.choosePdf}
            />
            <button
              type="button"
              className="file-btn"
              disabled={isBusy}
              onClick={() => fileInputRef.current?.click()}
            >
              <IconFileUpload size={18} aria-hidden />
              {ui.choosePdf}
            </button>
            <button
              type="button"
              className="btn"
              disabled={isBusy}
              onClick={handleLoadSample}
            >
              <IconSparkles size={18} aria-hidden />
              {ui.loadSample}
            </button>
            {hasFile && (
              <button
                type="button"
                className="btn"
                disabled={isBusy}
                onClick={handleClear}
                aria-label={ui.clearFile}
              >
                <IconTrash size={18} aria-hidden />
                {ui.clearFile}
              </button>
            )}
          </div>
        </div>

        {progress && (
          <div style={{ marginTop: '14px' }} role="status" aria-live="polite">
            <div className="row" style={{ marginBottom: '6px', fontSize: '13px' }}>
              <span>{progress.label}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {progress.total > 0
                  ? formatPercent(lang, progress.done / progress.total)
                  : formatPercent(lang, 0)}
              </strong>
            </div>
            <progress
              value={progress.done}
              max={Math.max(1, progress.total)}
              style={{ width: '100%', height: '8px', accentColor: 'var(--blue)' }}
            />
          </div>
        )}
      </div>

      {/* Error Alert */}
      {errorMsg && (
        <div
          role="alert"
          className="panel"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            borderColor: 'var(--risk)',
            color: 'var(--risk)',
            background: '#fff5f5',
          }}
        >
          <IconAlertTriangle size={20} aria-hidden style={{ flexShrink: 0 }} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Status Line */}
      {statusMsg && !errorMsg && (
        <div
          role="status"
          aria-live="polite"
          className="meta"
          style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--navy)' }}
        >
          <IconCheck size={16} aria-hidden style={{ color: 'var(--blue)', flexShrink: 0 }} />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="split">
        {/* Left: Password & Rebuild Controls */}
        <form className="panel stack" onSubmit={handleUnlock} noValidate>
          <div className="row" style={{ alignItems: 'center' }}>
            <div className="field-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
              <IconLockOpen size={18} aria-hidden />
              {ui.controlsHeading}
            </div>
            {isSample && (
              <button
                type="button"
                className="btn"
                style={{ fontSize: '12px', padding: '4px 10px' }}
                disabled={isBusy}
                onClick={handleFillDemoPassword}
              >
                {formatTemplate(ui.useDemoPassword, { password: DEFAULT_SAMPLE_PASSWORD })}
              </button>
            )}
          </div>

          <label className="stack" style={{ gap: '6px' }}>
            <span className="field-title" style={{ fontSize: '13.5px', margin: 0 }}>
              {ui.passwordLabel}
            </span>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'stretch' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={ui.passwordPlaceholder}
                autoComplete="off"
                spellCheck={false}
                disabled={isBusy}
                dir="ltr"
                style={{ flex: 1, minWidth: 0 }}
              />
              <button
                type="button"
                className="btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? ui.hidePassword : ui.showPassword}
                aria-pressed={showPassword}
                style={{ flexShrink: 0, paddingInline: '12px' }}
              >
                {showPassword ? <IconEyeOff size={18} aria-hidden /> : <IconEye size={18} aria-hidden />}
              </button>
            </div>
            <span className="meta">{ui.passwordHint}</span>
          </label>

          {/* DPI Selector */}
          <div className="stack" style={{ gap: '8px' }}>
            <span className="field-title" style={{ fontSize: '13.5px', margin: 0 }}>
              {ui.dpiHeading}
            </span>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: '8px',
              }}
            >
              {DPI_OPTIONS.map((option) => {
                const meta = getDpiMeta(option, ui);
                const active = dpi === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={active}
                    disabled={isBusy}
                    onClick={() => setDpi(option)}
                    style={{
                      padding: '10px 8px',
                      borderRadius: '8px',
                      border: active ? '2px solid var(--blue)' : '1px solid var(--border)',
                      background: active ? 'var(--soft)' : '#ffffff',
                      cursor: isBusy ? 'not-allowed' : 'pointer',
                      textAlign: 'center',
                      display: 'grid',
                      gap: '2px',
                      minWidth: 0,
                    }}
                  >
                    <strong style={{ fontSize: '13.5px', color: active ? 'var(--blue)' : 'var(--navy)' }}>
                      {meta.label}
                    </strong>
                    <span style={{ fontSize: '11.5px', color: 'var(--slate)' }}>{meta.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="btn primary"
            disabled={!hasFile || isBusy}
            style={{ width: '100%', justifyContent: 'center' }}
          >
            <IconLockOpen size={18} aria-hidden />
            {busyMode === 'unlocking' ? ui.unlockingBtn : ui.unlockBtn}
          </button>

          {/* Transparency Note: Rasterized Rebuild vs Vector */}
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              padding: '10px 12px',
              borderRadius: '8px',
              border: '1px solid var(--border)',
              background: '#f8fafc',
              fontSize: '12.5px',
              lineHeight: 1.45,
              color: 'var(--slate)',
            }}
          >
            <IconInfoCircle size={16} aria-hidden style={{ color: 'var(--blue)', flexShrink: 0, marginTop: '2px' }} />
            <span>{ui.transparencyNote}</span>
          </div>
        </form>

        {/* Right: PDF Encryption Dictionary Inspector */}
        <div className="panel stack">
          <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div className="field-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
              <IconLock size={18} aria-hidden />
              {ui.inspectorHeading}
            </div>
            {encInfo && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '12px',
                  fontWeight: 600,
                  padding: '3px 10px',
                  borderRadius: '999px',
                  background: encInfo.isEncrypted ? '#fef2f2' : '#ecfdf5',
                  color: encInfo.isEncrypted ? 'var(--risk)' : '#047857',
                  border: encInfo.isEncrypted ? '1px solid #fecaca' : '1px solid #a7f3d0',
                }}
              >
                {encInfo.isEncrypted ? <IconLock size={13} aria-hidden /> : <IconLockOpen size={13} aria-hidden />}
                {encInfo.isEncrypted ? ui.statusEncrypted : ui.statusUnencrypted}
              </span>
            )}
          </div>

          {!encInfo ? (
            <div
              className="meta"
              style={{
                padding: '28px 16px',
                textAlign: 'center',
                borderRadius: '8px',
                border: '1px dashed var(--border)',
              }}
            >
              {ui.inspectorEmpty}
            </div>
          ) : (
            <div className="stack" style={{ gap: '14px' }}>
              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.statAlgorithm}</span>
                  <strong dir="ltr">{getAlgorithmDisplay(encInfo, ui)}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statKeyStrength}</span>
                  <strong dir="ltr">{keyLenText}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statRevision}</span>
                  <strong dir="ltr">{revText}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statHandler}</span>
                  <strong dir="ltr">{encInfo.filter ? `/${encInfo.filter}` : ui.valueNone}</strong>
                </div>
              </div>

              <div className="row" style={{ flexWrap: 'wrap', gap: '8px', fontSize: '12.5px' }}>
                <span className="meta">
                  {ui.labelEncryptMetadata}:{' '}
                  <strong style={{ color: 'var(--navy)' }}>
                    {encInfo.encryptMetadata === null
                      ? ui.valueNone
                      : encInfo.encryptMetadata
                        ? ui.valueYes
                        : ui.valueNo}
                  </strong>
                </span>
                <span className="meta">
                  {ui.labelFileId}:{' '}
                  <strong style={{ color: 'var(--navy)' }}>
                    {encInfo.hasFileId ? ui.valueYes : ui.valueNo}
                  </strong>
                </span>
                {encInfo.permissions && (
                  <span className="meta">
                    {ui.labelRawMask}:{' '}
                    <code className="output" dir="ltr" style={{ padding: '1px 6px', fontSize: '12px' }}>
                      {encInfo.permissions.rawMask}
                    </code>
                  </span>
                )}
              </div>

              {/* 8-Flag Permissions Matrix */}
              <div className="stack" style={{ gap: '8px' }}>
                <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                  <span style={{ fontWeight: 600, fontSize: '13.5px', color: 'var(--navy)' }}>
                    {ui.permissionsHeading}
                  </span>
                  {encInfo.permissions && (
                    <span className="meta">
                      {formatTemplate(ui.restrictedSummary, {
                        restricted: formatNumber(lang, restrictedCount),
                        total: formatNumber(lang, PERMISSION_FLAGS.length),
                      })}
                    </span>
                  )}
                </div>

                {encInfo.permissions ? (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                      gap: '8px',
                    }}
                  >
                    {PERMISSION_FLAGS.map((flag) => {
                      const allowed = encInfo.permissions![flag.key];
                      return (
                        <div
                          key={flag.key}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                            padding: '8px 10px',
                            borderRadius: '8px',
                            border: allowed ? '1px solid #a7f3d0' : '1px solid #fecaca',
                            background: allowed ? '#f0fdf4' : '#fef2f2',
                            fontSize: '12.5px',
                            minWidth: 0,
                          }}
                        >
                          <span style={{ color: 'var(--navy)', overflowWrap: 'anywhere' }}>
                            {getPermissionLabel(flag.key, ui)}
                          </span>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              flexShrink: 0,
                              color: allowed ? '#047857' : 'var(--risk)',
                            }}
                            aria-label={allowed ? ui.permAllowed : ui.permRestricted}
                            title={allowed ? ui.permAllowed : ui.permRestricted}
                          >
                            {allowed ? <IconCheck size={16} aria-hidden /> : <IconX size={16} aria-hidden />}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="meta">
                    {encInfo.isEncrypted ? ui.permissionsUnavailable : ui.permissionsAllOpen}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Unlocked Result Card: Comparison + First-Page Preview + Download */}
      {report && (
        <div className="panel stack">
          <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <IconShieldCheck size={24} aria-hidden style={{ color: '#047857', flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '16px', color: 'var(--navy)' }}>
                  {ui.resultHeading}
                </div>
                <div className="meta" style={{ overflowWrap: 'anywhere' }}>
                  <code className="output" dir="ltr" style={{ padding: '1px 6px', fontSize: '12px' }}>
                    {report.outputFilename}
                  </code>
                  {' · '}
                  {formatBytes(lang, report.outputSizeBytes)}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn primary"
              onClick={handleDownload}
              disabled={!unlockedBytesRef.current}
            >
              <IconDownload size={18} aria-hidden />
              {ui.downloadBtn}
            </button>
          </div>

          <div className="split" style={{ alignItems: 'start' }}>
            {/* Before vs After Table */}
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colProperty}</th>
                    <th>{ui.colBefore}</th>
                    <th>{ui.colAfter}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{ui.rowStatus}</td>
                    <td>{report.before.isEncrypted ? ui.statusEncrypted : ui.statusUnencrypted}</td>
                    <td>
                      <strong style={{ color: '#047857' }}>
                        {report.after.isEncrypted ? ui.statusEncrypted : ui.statusUnencrypted}
                      </strong>
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowAlgorithm}</td>
                    <td dir="ltr">{getAlgorithmDisplay(report.before, ui)}</td>
                    <td dir="ltr">{getAlgorithmDisplay(report.after, ui)}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowEncryptDict}</td>
                    <td>{report.before.isEncrypted ? ui.valuePresent : ui.valueRemoved}</td>
                    <td>
                      <strong style={{ color: '#047857' }}>
                        {report.after.isEncrypted ? ui.valuePresent : ui.valueRemoved}
                      </strong>
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowRestricted}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatTemplate(ui.restrictedFraction, {
                        n: formatNumber(lang, report.permissionsRestored),
                        total: formatNumber(lang, PERMISSION_FLAGS.length),
                      })}
                    </td>
                    <td style={{ fontVariantNumeric: 'tabular-nums', color: '#047857', fontWeight: 600 }}>
                      {formatTemplate(ui.restrictedFraction, {
                        n: formatNumber(lang, 0),
                        total: formatNumber(lang, PERMISSION_FLAGS.length),
                      })}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowPages}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, report.pageCount)}
                    </td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, report.pageCount)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowFileSize}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatBytes(lang, report.inputSizeBytes)}
                    </td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatBytes(lang, report.outputSizeBytes)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowDpi}</td>
                    <td>—</td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatTemplate(ui.dpiValueFormat, { dpi: formatNumber(lang, report.dpi) })}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* First-Page Thumbnail Preview */}
            {previewDataUrl && (
              <div className="stack" style={{ gap: '8px' }}>
                <span className="meta" style={{ fontWeight: 600, color: 'var(--navy)' }}>
                  {ui.previewHeading}
                </span>
                <div
                  style={{
                    borderRadius: '8px',
                    border: '1px solid var(--border)',
                    background: '#f8fafc',
                    padding: '10px',
                    display: 'flex',
                    justifyContent: 'center',
                  }}
                >
                  <img
                    src={previewDataUrl}
                    alt={ui.previewAlt}
                    style={{
                      maxWidth: '100%',
                      height: 'auto',
                      borderRadius: '4px',
                      boxShadow: '0 2px 8px rgba(15, 23, 42, 0.08)',
                      display: 'block',
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
