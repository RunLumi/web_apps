import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconEye,
  IconEyeOff,
  IconFileTypePdf,
  IconInfoCircle,
  IconKey,
  IconLock,
  IconLockOpen,
  IconRefresh,
  IconShieldCheck,
  IconShieldLock,
  IconSparkles,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  detectPermissionPreset,
  encodePermissions,
  estimatePasswordStrength,
  generateStrongPassword,
  isLargePdfFile,
  MAX_PASSWORD_LENGTH,
  PERMISSION_KEYS,
  PERMISSION_PRESETS,
  sanitizeEncryptedFilename,
  verifyPdfPassword,
  type PasswordWarning,
  type PermissionPresetId,
  type PdfPermissions,
  type StrengthGrade,
} from './encryptPdf';
import {
  encryptPdfDocument,
  generateSamplePdfBytes,
  inspectPdfBytes,
  PdfOpsError,
  SAMPLE_PDF_FILENAME,
  type EncryptAndVerifyResult,
  type PdfBasicInfo,
} from './pdfOps';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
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

function mapOpsError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof PdfOpsError) {
    if (err.code === 'already_encrypted') return ui.errorAlreadyEncrypted;
    if (err.code === 'corrupt') return ui.errorCorruptPdf;
  }
  return ui.errorProcessing;
}

function gradeLabel(grade: StrengthGrade, ui: Record<string, string>): string {
  switch (grade) {
    case 'empty':
      return ui.gradeEmpty;
    case 'weak':
      return ui.gradeWeak;
    case 'fair':
      return ui.gradeFair;
    case 'strong':
      return ui.gradeStrong;
    case 'excellent':
      return ui.gradeExcellent;
  }
}

function gradeColor(grade: StrengthGrade): string {
  switch (grade) {
    case 'empty':
      return 'var(--muted, #64748b)';
    case 'weak':
      return '#b91c1c';
    case 'fair':
      return '#b45309';
    case 'strong':
      return '#1d4ed8';
    case 'excellent':
      return '#15803d';
  }
}

function warningText(warning: PasswordWarning, ui: Record<string, string>): string {
  switch (warning) {
    case 'tooShort':
      return ui.warnTooShort;
    case 'commonPassword':
      return ui.warnCommonPassword;
    case 'repeatedChars':
      return ui.warnRepeatedChars;
    case 'sequentialChars':
      return ui.warnSequentialChars;
    case 'singleClass':
      return ui.warnSingleClass;
    case 'nonLatin1':
      return ui.warnNonLatin1;
  }
}

function permissionLabel(key: keyof PdfPermissions, ui: Record<string, string>): string {
  switch (key) {
    case 'printLowRes':
      return ui.permPrintLowRes;
    case 'printHighRes':
      return ui.permPrintHighRes;
    case 'copyText':
      return ui.permCopyText;
    case 'accessibility':
      return ui.permAccessibility;
    case 'annotate':
      return ui.permAnnotate;
    case 'fillForms':
      return ui.permFillForms;
    case 'assemble':
      return ui.permAssemble;
    case 'modifyContent':
      return ui.permModifyContent;
  }
}

function presetLabel(preset: PermissionPresetId, ui: Record<string, string>): string {
  switch (preset) {
    case 'viewOnly':
      return ui.presetViewOnly;
    case 'viewPrint':
      return ui.presetViewPrint;
    case 'viewPrintForms':
      return ui.presetViewPrintForms;
    case 'fullAccess':
      return ui.presetFullAccess;
    case 'custom':
      return ui.presetCustom;
  }
}

function createCryptoStrongPassword(length = 16): string {
  const randomValues = new Uint32Array(length * 2);
  globalThis.crypto.getRandomValues(randomValues);
  return generateStrongPassword(length, randomValues);
}

function triggerPdfDownload(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

export default function App({ lang, ui, common }: AppProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const locale = getLocale(lang);
  const localeCode = locale.code;
  const dir = locale.dir;

  const [fileName, setFileName] = useState('');
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfInfo, setPdfInfo] = useState<PdfBasicInfo | null>(null);

  const [userPassword, setUserPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [showUserPw, setShowUserPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [showOwnerPw, setShowOwnerPw] = useState(false);

  const [permissions, setPermissions] = useState<PdfPermissions>({
    ...PERMISSION_PRESETS.viewPrint,
  });

  const [result, setResult] = useState<EncryptAndVerifyResult | null>(null);
  const [manualPassword, setManualPassword] = useState('');
  const [manualCheckStatus, setManualCheckStatus] = useState<
    'idle' | 'user' | 'owner' | 'invalid'
  >('idle');

  const [loadingPdf, setLoadingPdf] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [encrypting, setEncrypting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState('');
  const [formError, setFormError] = useState('');

  const sizeUnits = useMemo(
    () => ({ b: ui.unitBytes, kb: ui.unitKb, mb: ui.unitMb }),
    [ui.unitBytes, ui.unitKb, ui.unitMb],
  );

  const strength = useMemo(() => estimatePasswordStrength(userPassword), [userPassword]);
  const activePreset = useMemo(() => detectPermissionPreset(permissions), [permissions]);
  const permissionsInt = useMemo(() => encodePermissions(permissions), [permissions]);
  const outputFilename = useMemo(
    () => (fileName ? sanitizeEncryptedFilename(fileName) : 'document-protected.pdf'),
    [fileName],
  );
  const largeFile = Boolean(pdfInfo && isLargePdfFile(pdfInfo.fileSize));

  const confirmState: 'empty' | 'match' | 'mismatch' =
    confirmPassword.length === 0
      ? 'empty'
      : userPassword === confirmPassword
        ? 'match'
        : 'mismatch';

  function resetResult() {
    setResult(null);
    setManualCheckStatus('idle');
    setFormError('');
  }

  async function loadBytes(name: string, bytes: Uint8Array) {
    const info = await inspectPdfBytes(bytes);
    setFileName(name);
    setPdfBytes(bytes);
    setPdfInfo(info);
    setFileError('');
    resetResult();
  }

  async function handleFileLoad(file: File) {
    setFileError('');
    setFormError('');
    if (!isLikelyPdfFile(file)) {
      setFileError(ui.errorNotPdf);
      return;
    }
    setLoadingPdf(true);
    try {
      const buffer = await file.arrayBuffer();
      await loadBytes(file.name, new Uint8Array(buffer));
    } catch (err) {
      setFileName('');
      setPdfBytes(null);
      setPdfInfo(null);
      setResult(null);
      setFileError(mapOpsError(err, ui));
    } finally {
      setLoadingPdf(false);
    }
  }

  async function handleLoadSample() {
    setFileError('');
    setFormError('');
    setLoadingSample(true);
    try {
      const sample = await generateSamplePdfBytes();
      await loadBytes(SAMPLE_PDF_FILENAME, sample);
    } catch (err) {
      setFileError(mapOpsError(err, ui));
    } finally {
      setLoadingSample(false);
    }
  }

  function handleClearFile() {
    setFileName('');
    setPdfBytes(null);
    setPdfInfo(null);
    setFileError('');
    setManualPassword('');
    resetResult();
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

  function handleGenerateUserPassword() {
    const generated = createCryptoStrongPassword(16);
    setUserPassword(generated);
    setConfirmPassword(generated);
    setShowUserPw(true);
    setShowConfirmPw(true);
    resetResult();
  }

  function handleGenerateOwnerPassword() {
    const generated = createCryptoStrongPassword(18);
    setOwnerPassword(generated);
    setShowOwnerPw(true);
    resetResult();
  }

  function handlePresetSelect(preset: Exclude<PermissionPresetId, 'custom'>) {
    setPermissions({ ...PERMISSION_PRESETS[preset] });
    resetResult();
  }

  function handlePermissionToggle(key: keyof PdfPermissions) {
    setPermissions((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (key === 'printHighRes' && next.printHighRes) {
        next.printLowRes = true;
      }
      if (key === 'printLowRes' && !next.printLowRes) {
        next.printHighRes = false;
      }
      return next;
    });
    resetResult();
  }

  async function handleEncrypt() {
    setFormError('');
    setFileError('');

    if (!pdfBytes) {
      setFormError(ui.errorNoFile);
      return;
    }
    if (userPassword.length === 0) {
      setFormError(ui.errorPasswordEmpty);
      return;
    }
    if (userPassword.length > MAX_PASSWORD_LENGTH || ownerPassword.length > MAX_PASSWORD_LENGTH) {
      setFormError(ui.errorPasswordTooLong);
      return;
    }
    if (userPassword !== confirmPassword) {
      setFormError(ui.errorPasswordMismatch);
      return;
    }

    setEncrypting(true);
    try {
      const out = await encryptPdfDocument(pdfBytes, userPassword, ownerPassword, permissions);
      setResult(out);
      setManualCheckStatus('idle');
    } catch (err) {
      setFormError(mapOpsError(err, ui));
    } finally {
      setEncrypting(false);
    }
  }

  function handleManualVerify() {
    if (!result) return;
    const check = verifyPdfPassword(result.encrypted.bytes, manualPassword);
    if (!check.valid) {
      setManualCheckStatus('invalid');
    } else if (check.role === 'owner') {
      setManualCheckStatus('owner');
    } else {
      setManualCheckStatus('user');
    }
  }

  const busy = loadingPdf || loadingSample || encrypting;
  const idPrefix = 'pdf-enc';

  return (
    <div className="split" dir={dir}>
      <div className="stack" style={{ minWidth: 0 }}>
        {/* Dropzone & Sample Panel */}
        <div
          className="panel stack"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            borderStyle: 'dashed',
            borderWidth: '1.5px',
            borderColor: dragging ? 'var(--accent, currentColor)' : undefined,
            minWidth: 0,
          }}
        >
          <label htmlFor={`${idPrefix}-file`} style={{ fontWeight: 600 }}>
            {ui.uploadLabel}
          </label>
          <p className="meta" style={{ margin: 0 }}>
            {ui.dropHint}
          </p>

          <input
            ref={fileInputRef}
            id={`${idPrefix}-file`}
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

          {fileName && pdfInfo && (
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  fontWeight: 600,
                  wordBreak: 'break-word',
                  minWidth: 0,
                }}
              >
                <IconFileTypePdf size={18} aria-hidden />
                <span dir="ltr">{fileName}</span>
              </span>
              <span className="meta">
                {formatFileSize(pdfInfo.fileSize, localeCode, sizeUnits)} ·{' '}
                {formatTemplate(ui.fileSummaryPages, { count: pdfInfo.pageCount })}
              </span>
            </div>
          )}

          {largeFile && (
            <p className="meta" role="status" style={{ margin: 0 }}>
              {ui.largeFileWarning}
            </p>
          )}

          {fileError && (
            <p role="alert" style={{ margin: 0, color: '#b91c1c' }}>
              {fileError}
            </p>
          )}
        </div>

        {/* Passwords & Strength Panel */}
        <div className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <IconKey size={18} aria-hidden />
              {ui.passwordsSectionTitle}
            </strong>
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={handleGenerateUserPassword}
            >
              <IconRefresh size={16} aria-hidden />
              {ui.generatePassword}
            </button>
          </div>

          {/* User Password */}
          <div className="stack" style={{ gap: '0.3rem' }}>
            <label htmlFor={`${idPrefix}-user-pw`}>{ui.userPasswordLabel}</label>
            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
              <input
                id={`${idPrefix}-user-pw`}
                type={showUserPw ? 'text' : 'password'}
                dir="ltr"
                value={userPassword}
                maxLength={MAX_PASSWORD_LENGTH}
                placeholder={ui.userPasswordPlaceholder}
                autoComplete="new-password"
                disabled={busy}
                style={{ flex: 1, minWidth: 0 }}
                onChange={(e) => {
                  setUserPassword(e.target.value);
                  resetResult();
                }}
              />
              <button
                type="button"
                className="btn"
                aria-label={showUserPw ? ui.hidePassword : ui.showPassword}
                aria-pressed={showUserPw}
                onClick={() => setShowUserPw((prev) => !prev)}
              >
                {showUserPw ? <IconEyeOff size={18} aria-hidden /> : <IconEye size={18} aria-hidden />}
              </button>
            </div>
          </div>

          {/* Strength Meter */}
          <div className="stack" style={{ gap: '0.35rem' }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.88rem' }}>
              <span>
                {ui.strengthLabel}:{' '}
                <strong style={{ color: gradeColor(strength.grade) }}>
                  {gradeLabel(strength.grade, ui)}
                </strong>
              </span>
              {strength.grade !== 'empty' && (
                <span className="meta" style={{ margin: 0 }} dir="ltr">
                  {formatTemplate(ui.strengthEntropy, { bits: strength.entropyBits })}
                </span>
              )}
            </div>

            <div
              role="progressbar"
              aria-label={ui.strengthLabel}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={strength.score}
              style={{
                width: '100%',
                height: '8px',
                borderRadius: '999px',
                background: 'rgba(148, 163, 184, 0.28)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${strength.score}%`,
                  height: '100%',
                  borderRadius: '999px',
                  background: gradeColor(strength.grade),
                  transition: 'width 0.2s ease, background-color 0.2s ease',
                }}
              />
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.4rem',
                fontSize: '0.8rem',
              }}
            >
              {(
                [
                  [strength.classes.lower, ui.classLower],
                  [strength.classes.upper, ui.classUpper],
                  [strength.classes.digit, ui.classDigit],
                  [strength.classes.symbol, ui.classSymbol],
                ] as [boolean, string][]
              ).map(([active, label]) => (
                <span
                  key={label}
                  style={{
                    padding: '0.15rem 0.5rem',
                    borderRadius: '999px',
                    border: '1px solid currentColor',
                    color: active ? '#15803d' : 'var(--muted, #64748b)',
                    opacity: active ? 1 : 0.65,
                    fontWeight: active ? 600 : 400,
                  }}
                >
                  {label}
                </span>
              ))}
            </div>

            {strength.warnings.length > 0 && (
              <ul
                style={{
                  margin: 0,
                  paddingInlineStart: '1.2rem',
                  fontSize: '0.82rem',
                  color: '#b45309',
                  display: 'grid',
                  gap: '0.15rem',
                }}
              >
                {strength.warnings.map((w) => (
                  <li key={w}>{warningText(w, ui)}</li>
                ))}
              </ul>
            )}
          </div>

          {/* Confirm Password */}
          <div className="stack" style={{ gap: '0.3rem' }}>
            <label htmlFor={`${idPrefix}-confirm-pw`}>{ui.confirmPasswordLabel}</label>
            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
              <input
                id={`${idPrefix}-confirm-pw`}
                type={showConfirmPw ? 'text' : 'password'}
                dir="ltr"
                value={confirmPassword}
                maxLength={MAX_PASSWORD_LENGTH}
                placeholder={ui.confirmPasswordPlaceholder}
                autoComplete="new-password"
                disabled={busy}
                style={{ flex: 1, minWidth: 0 }}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  resetResult();
                }}
              />
              <button
                type="button"
                className="btn"
                aria-label={showConfirmPw ? ui.hidePassword : ui.showPassword}
                aria-pressed={showConfirmPw}
                onClick={() => setShowConfirmPw((prev) => !prev)}
              >
                {showConfirmPw ? (
                  <IconEyeOff size={18} aria-hidden />
                ) : (
                  <IconEye size={18} aria-hidden />
                )}
              </button>
            </div>
            {confirmState !== 'empty' && (
              <span
                style={{
                  fontSize: '0.82rem',
                  color: confirmState === 'match' ? '#15803d' : '#b91c1c',
                  fontWeight: 600,
                }}
              >
                {confirmState === 'match' ? ui.passwordMatchOk : ui.passwordMatchMismatch}
              </span>
            )}
          </div>

          {/* Owner Password (Optional) */}
          <div className="stack" style={{ gap: '0.3rem' }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              <label htmlFor={`${idPrefix}-owner-pw`} style={{ margin: 0 }}>
                {ui.ownerPasswordLabel}
              </label>
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={handleGenerateOwnerPassword}
              >
                <IconRefresh size={15} aria-hidden />
                {ui.generatePasswordForOwner}
              </button>
            </div>
            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
              <input
                id={`${idPrefix}-owner-pw`}
                type={showOwnerPw ? 'text' : 'password'}
                dir="ltr"
                value={ownerPassword}
                maxLength={MAX_PASSWORD_LENGTH}
                placeholder={ui.ownerPasswordPlaceholder}
                autoComplete="new-password"
                disabled={busy}
                style={{ flex: 1, minWidth: 0 }}
                onChange={(e) => {
                  setOwnerPassword(e.target.value);
                  resetResult();
                }}
              />
              <button
                type="button"
                className="btn"
                aria-label={showOwnerPw ? ui.hidePassword : ui.showPassword}
                aria-pressed={showOwnerPw}
                onClick={() => setShowOwnerPw((prev) => !prev)}
              >
                {showOwnerPw ? <IconEyeOff size={18} aria-hidden /> : <IconEye size={18} aria-hidden />}
              </button>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.ownerPasswordHint}
            </p>
          </div>
        </div>

        {/* Permissions Matrix Panel */}
        <div className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <IconShieldLock size={18} aria-hidden />
              {ui.permissionsSectionTitle}
            </strong>
            <span className="meta" style={{ margin: 0 }}>
              {ui.presetLabel}: <strong>{presetLabel(activePreset, ui)}</strong>
            </span>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            {(['viewOnly', 'viewPrint', 'viewPrintForms', 'fullAccess'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                className={activePreset === preset ? 'btn primary' : 'btn'}
                aria-pressed={activePreset === preset}
                disabled={busy}
                onClick={() => handlePresetSelect(preset)}
              >
                {presetLabel(preset, ui)}
              </button>
            ))}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '0.45rem 0.8rem',
            }}
          >
            {PERMISSION_KEYS.map((key) => (
              <label
                key={key}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: '0.5rem',
                  cursor: 'pointer',
                  fontSize: '0.92rem',
                }}
              >
                <input
                  type="checkbox"
                  checked={permissions[key]}
                  disabled={busy}
                  onChange={() => handlePermissionToggle(key)}
                />
                <span>{permissionLabel(key, ui)}</span>
              </label>
            ))}
          </div>

          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.85rem' }}>
            <span className="meta" style={{ margin: 0 }}>
              {ui.permBitmaskLabel}
            </span>
            <code className="output" dir="ltr" style={{ padding: '0.15rem 0.5rem' }}>
              /P {permissionsInt} (0x{(permissionsInt >>> 0).toString(16).toUpperCase()})
            </code>
          </div>

          <div
            className="stack"
            style={{
              gap: '0.25rem',
              padding: '0.65rem 0.8rem',
              borderRadius: '0.5rem',
              border: '1px solid rgba(148, 163, 184, 0.35)',
              fontSize: '0.85rem',
            }}
          >
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <IconInfoCircle size={16} aria-hidden />
              {ui.specNoteTitle}
            </strong>
            <p className="meta" style={{ margin: 0 }}>
              {ui.specNoteBody}
            </p>
          </div>

          {formError && (
            <p role="alert" style={{ margin: 0, color: '#b91c1c' }}>
              {formError}
            </p>
          )}

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => void handleEncrypt()}
            >
              <IconLock size={18} aria-hidden />
              {encrypting ? ui.encryptingButton : ui.encryptButton}
            </button>

            {result && (
              <button
                type="button"
                className="btn"
                onClick={() => triggerPdfDownload(result.encrypted.bytes, outputFilename)}
              >
                <IconDownload size={18} aria-hidden />
                {ui.downloadButton}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results & Verification Panel */}
      <div className="panel stack" aria-live="polite" style={{ minWidth: 0 }}>
        <h2 style={{ margin: 0 }}>{ui.resultsTitle}</h2>

        {!result ? (
          <p className="meta">{ui.emptyState}</p>
        ) : (
          <>
            {/* Self-Verification Badge */}
            <div
              role="status"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.55rem',
                padding: '0.75rem 0.9rem',
                borderRadius: '0.5rem',
                border: `1.5px solid ${result.selfVerified ? '#15803d' : '#b91c1c'}`,
                color: result.selfVerified ? '#15803d' : '#b91c1c',
                fontWeight: 600,
              }}
            >
              {result.selfVerified ? (
                <IconShieldCheck size={22} aria-hidden />
              ) : (
                <IconAlertTriangle size={22} aria-hidden />
              )}
              <span>
                {!result.selfVerified
                  ? ui.verifiedBadgeFail
                  : result.ownerCheck
                    ? ui.verifiedBadgeOwnerOk
                    : ui.verifiedBadgeOk}
              </span>
            </div>

            {/* Key Metrics */}
            <div className="pair">
              <div className="stat">
                <span>{ui.statSpecLabel}</span>
                <strong dir="ltr">{ui.statSpecValue}</strong>
                <span className="meta" style={{ margin: 0 }} dir="ltr">
                  PDF {result.encrypted.pdfVersion} · /P {result.encrypted.permissionsInt}
                </span>
              </div>

              <div className="stat">
                <span>{ui.statObjectsLabel}</span>
                <strong dir="ltr">{result.encrypted.objectCount}</strong>
                <span className="meta" style={{ margin: 0 }}>
                  {formatTemplate(ui.statObjectsMeta, {
                    strings: result.encrypted.encryptedStringsCount,
                    streams: result.encrypted.encryptedStreamsCount,
                  })}
                </span>
              </div>
            </div>

            <div className="pair">
              <div className="stat">
                <span>{ui.statSizeLabel}</span>
                <strong dir="ltr">
                  {formatFileSize(result.encrypted.sizeAfter, localeCode, sizeUnits)}
                </strong>
                <span className="meta" style={{ margin: 0 }}>
                  {formatTemplate(ui.statSizeMeta, {
                    before: formatFileSize(result.encrypted.sizeBefore, localeCode, sizeUnits),
                    after: formatFileSize(result.encrypted.sizeAfter, localeCode, sizeUnits),
                  })}
                </span>
              </div>

              <div className="stat">
                <span>{ui.statIdLabel}</span>
                <strong
                  dir="ltr"
                  style={{ fontSize: '0.88rem', wordBreak: 'break-all', fontFamily: 'monospace' }}
                >
                  {result.encrypted.fileIdHex}
                </strong>
              </div>
            </div>

            {/* Automated Password Check Table */}
            <div className="table-scroll">
              <table>
                <tbody>
                  <tr>
                    <td>{ui.checkUserLabel}</td>
                    <td style={{ fontWeight: 600, color: result.userCheck.valid ? '#15803d' : '#b91c1c' }}>
                      {result.userCheck.valid ? ui.checkPassed : ui.checkRejected}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.checkOwnerLabel}</td>
                    <td
                      style={{
                        fontWeight: 600,
                        color: !result.ownerCheck
                          ? 'inherit'
                          : result.ownerCheck.valid
                            ? '#15803d'
                            : '#b91c1c',
                      }}
                    >
                      {!result.ownerCheck
                        ? ui.checkNotSet
                        : result.ownerCheck.valid
                          ? ui.checkPassed
                          : ui.checkRejected}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.checkWrongLabel}</td>
                    <td style={{ fontWeight: 600, color: !result.wrongCheck.valid ? '#15803d' : '#b91c1c' }}>
                      {!result.wrongCheck.valid ? ui.checkRejected : ui.checkPassed}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Download Action */}
            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta" style={{ margin: 0 }}>
                {ui.outputFilenameLabel}
              </span>
              <code className="output" dir="ltr" style={{ wordBreak: 'break-word' }}>
                {outputFilename}
              </code>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => triggerPdfDownload(result.encrypted.bytes, outputFilename)}
                >
                  <IconDownload size={18} aria-hidden />
                  {ui.downloadButton}
                </button>
              </div>
            </div>

            {/* /Encrypt Dictionary Preview */}
            <div className="stack" style={{ gap: '0.35rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong>{ui.encryptDictTitle}</strong>
                <Copy text={result.encrypted.encryptDictPreview} common={common} />
              </div>
              <pre
                dir="ltr"
                style={{
                  margin: 0,
                  padding: '0.75rem',
                  borderRadius: '0.45rem',
                  overflowX: 'auto',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-all',
                  fontSize: '0.82rem',
                }}
              >
                {`${result.encrypted.encryptObjNum} 0 obj\n${result.encrypted.encryptDictPreview}\nendobj`}
              </pre>
            </div>

            {/* Interactive Manual Password Tester */}
            <div
              className="stack"
              style={{
                gap: '0.45rem',
                paddingTop: '0.5rem',
                borderTop: '1px solid rgba(148, 163, 184, 0.3)',
              }}
            >
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <IconLockOpen size={18} aria-hidden />
                {ui.manualVerifyTitle}
              </strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                <input
                  type="text"
                  dir="ltr"
                  value={manualPassword}
                  placeholder={ui.manualVerifyPlaceholder}
                  style={{ flex: '1 1 180px', minWidth: 0 }}
                  onChange={(e) => {
                    setManualPassword(e.target.value);
                    setManualCheckStatus('idle');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleManualVerify();
                  }}
                />
                <button type="button" className="btn" onClick={handleManualVerify}>
                  <IconCheck size={17} aria-hidden />
                  {ui.manualVerifyButton}
                </button>
              </div>
              {manualCheckStatus !== 'idle' && (
                <p
                  role="status"
                  style={{
                    margin: 0,
                    fontWeight: 600,
                    fontSize: '0.9rem',
                    color: manualCheckStatus === 'invalid' ? '#b91c1c' : '#15803d',
                  }}
                >
                  {manualCheckStatus === 'user'
                    ? ui.manualVerifyUser
                    : manualCheckStatus === 'owner'
                      ? ui.manualVerifyOwner
                      : ui.manualVerifyInvalid}
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
