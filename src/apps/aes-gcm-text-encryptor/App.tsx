import { useEffect, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconClipboard,
  IconEye,
  IconEyeOff,
  IconInfoCircle,
  IconLink,
  IconLock,
  IconLockOpen,
  IconRefresh,
  IconShieldCheck,
  IconShieldLock,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  ALGORITHM_NAME,
  CryptoToolError,
  DEFAULT_ITERATION_ID,
  DEMO_ENVELOPE_BASE64URL,
  DEMO_PASSPHRASE,
  DEMO_PLAINTEXT,
  ITERATION_PRESETS,
  KDF_NAME,
  OVERHEAD_BYTES,
  buildShareHash,
  decryptText,
  encryptText,
  estimateEnvelopeBytes,
  estimatePassphraseEntropy,
  extractHashPayload,
  generatePassphrase,
  generateRandomKey,
  parseEnvelopeInput,
  toJsonEnvelope,
  type CrackTier,
  type CryptoErrorCode,
  type EncryptResult,
  type IterationId,
  type ParsedEnvelope,
  type StrengthTier,
} from './crypto';

type Mode = 'encrypt' | 'decrypt';
type CipherFormat = 'base64url' | 'json';

const TIER_COLORS: Record<StrengthTier, string> = {
  weak: 'var(--risk, #c62828)',
  fair: '#ca8a04',
  strong: 'var(--green, #15803d)',
  'very-strong': '#047857',
};

function getTierLabel(tier: StrengthTier, ui: Record<string, string>): string {
  switch (tier) {
    case 'weak':
      return ui.tierWeak;
    case 'fair':
      return ui.tierFair;
    case 'strong':
      return ui.tierStrong;
    case 'very-strong':
      return ui.tierVeryStrong;
  }
}

function getCrackLabel(tier: CrackTier, ui: Record<string, string>): string {
  switch (tier) {
    case 'instant':
      return ui.crackInstant;
    case 'hours':
      return ui.crackHours;
    case 'years':
      return ui.crackYears;
    case 'centuries':
      return ui.crackCenturies;
    case 'cosmic':
      return ui.crackCosmic;
  }
}

function getIterationLabel(iterId: IterationId, ui: Record<string, string>): string {
  switch (iterId) {
    case 1:
      return ui.iter100k;
    case 2:
      return ui.iter250k;
    case 3:
      return ui.iter600k;
  }
}

function getErrorMessage(code: CryptoErrorCode | 'confirm-mismatch' | 'unknown', ui: Record<string, string>): string {
  switch (code) {
    case 'empty-plaintext':
      return ui.errEmptyPlaintext;
    case 'plaintext-too-large':
      return ui.errPlaintextTooLarge;
    case 'empty-passphrase':
      return ui.errEmptyPassphrase;
    case 'passphrase-too-long':
      return ui.errPassphraseTooLong;
    case 'confirm-mismatch':
      return ui.errConfirmMismatch;
    case 'empty-payload':
      return ui.errEmptyPayload;
    case 'payload-too-large':
      return ui.errPayloadTooLarge;
    case 'invalid-base64url':
      return ui.errInvalidBase64url;
    case 'invalid-json':
      return ui.errInvalidJson;
    case 'invalid-envelope':
    case 'invalid-salt':
    case 'invalid-iv':
      return ui.errInvalidEnvelope;
    case 'invalid-magic':
      return ui.errInvalidMagic;
    case 'unsupported-version':
      return ui.errUnsupportedVersion;
    case 'unsupported-iterations':
      return ui.errUnsupportedIterations;
    case 'auth-failed':
      return ui.errAuthFailed;
    case 'crypto-unavailable':
      return ui.errCryptoUnavailable;
    default:
      return ui.errGeneric;
  }
}

function buildDemoEncryptResult(): EncryptResult | null {
  try {
    const envelope = parseEnvelopeInput(DEMO_ENVELOPE_BASE64URL);
    const json = toJsonEnvelope(envelope);
    return {
      envelope,
      base64url: envelope.base64url,
      hashFragment: buildShareHash(envelope.base64url),
      json,
      jsonText: JSON.stringify(json, null, 2),
      plaintextBytes: Math.max(0, envelope.ciphertextBytes),
      overheadBytes: OVERHEAD_BYTES,
    };
  } catch {
    return null;
  }
}

function EnvelopeInspector({
  lang,
  envelope,
  ui,
}: {
  lang: AppProps['lang'];
  envelope: ParsedEnvelope;
  ui: Record<string, string>;
}) {
  return (
    <div className="stack" style={{ gap: '0.45rem', minWidth: 0 }}>
      <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
        <IconAdjustments size={18} aria-hidden />
        {ui.inspectHeading}
      </h3>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>{ui.inspectColField}</th>
              <th>{ui.inspectColValue}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{ui.inspectVersion}</td>
              <td dir="ltr">
                <code className="output" dir="ltr">
                  LUMI v{envelope.version}
                </code>
              </td>
            </tr>
            <tr>
              <td>{ui.inspectAlgorithm}</td>
              <td dir="ltr">{ALGORITHM_NAME}</td>
            </tr>
            <tr>
              <td>{ui.inspectKdf}</td>
              <td dir="ltr">{KDF_NAME}</td>
            </tr>
            <tr>
              <td>{ui.inspectIterations}</td>
              <td dir="ltr">
                <strong>{formatNumber(lang, envelope.iterations)}</strong>
              </td>
            </tr>
            <tr>
              <td>{ui.inspectSalt}</td>
              <td dir="ltr">
                <code className="output" dir="ltr" style={{ wordBreak: 'break-all' }}>
                  {envelope.saltHex}
                </code>
              </td>
            </tr>
            <tr>
              <td>{ui.inspectIv}</td>
              <td dir="ltr">
                <code className="output" dir="ltr" style={{ wordBreak: 'break-all' }}>
                  {envelope.ivHex}
                </code>
              </td>
            </tr>
            <tr>
              <td>{ui.inspectTag}</td>
              <td>{ui.tagValue}</td>
            </tr>
            <tr>
              <td>{ui.inspectCiphertext}</td>
              <td>
                {formatNumber(lang, envelope.ciphertextBytes)} {ui.bytesUnit}
              </td>
            </tr>
            <tr>
              <td>{ui.inspectOverhead}</td>
              <td>
                {formatNumber(lang, envelope.headerBytes + envelope.tagBytes)} {ui.bytesUnit} (
                {formatPercent(lang, (envelope.headerBytes + envelope.tagBytes) / Math.max(1, envelope.totalBytes))})
              </td>
            </tr>
            <tr>
              <td>{ui.inspectTotal}</td>
              <td>
                <strong>
                  {formatNumber(lang, envelope.totalBytes)} {ui.bytesUnit}
                </strong>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const initialDemo = useMemo(() => buildDemoEncryptResult(), []);

  const [mode, setMode] = useState<Mode>('encrypt');
  const [hashDetected, setHashDetected] = useState(false);

  // Encrypt state (pre-filled honest demo so users can inspect right away)
  const [plaintext, setPlaintext] = useState(DEMO_PLAINTEXT);
  const [encryptPassphrase, setEncryptPassphrase] = useState(DEMO_PASSPHRASE);
  const [confirmPassphrase, setConfirmPassphrase] = useState(DEMO_PASSPHRASE);
  const [requireConfirm, setRequireConfirm] = useState(false);
  const [iterId, setIterId] = useState<IterationId>(DEFAULT_ITERATION_ID);
  const [showEncryptPass, setShowEncryptPass] = useState(false);
  const [cipherFormat, setCipherFormat] = useState<CipherFormat>('base64url');
  const [encryptResult, setEncryptResult] = useState<EncryptResult | null>(initialDemo);
  const [isDemoOutput, setIsDemoOutput] = useState(Boolean(initialDemo));
  const [encryptError, setEncryptError] = useState<string | null>(null);
  const [isEncrypting, setIsEncrypting] = useState(false);

  // Decrypt state
  const [decryptInput, setDecryptInput] = useState('');
  const [decryptPassphrase, setDecryptPassphrase] = useState('');
  const [showDecryptPass, setShowDecryptPass] = useState(false);
  const [decryptOutput, setDecryptOutput] = useState<string | null>(null);
  const [decryptEnvelope, setDecryptEnvelope] = useState<ParsedEnvelope | null>(null);
  const [decryptError, setDecryptError] = useState<string | null>(null);
  const [clipboardNotice, setClipboardNotice] = useState<string | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);

  // Auto-detect #enc=... fragment on load (never leaves browser!)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const payload = extractHashPayload(window.location.hash);
    if (payload) {
      setMode('decrypt');
      setDecryptInput(payload);
      setHashDetected(true);
      setDecryptError(null);
      setDecryptOutput(null);
      setDecryptEnvelope(null);
    }
  }, []);

  // Live size estimate for Encrypt mode
  const sizeEstimate = useMemo(() => estimateEnvelopeBytes(plaintext), [plaintext]);

  // Live entropy estimate for Encrypt passphrase
  const strength = useMemo(
    () => estimatePassphraseEntropy(encryptPassphrase),
    [encryptPassphrase],
  );

  // Live envelope inspection preview when pasting into Decrypt mode
  const parsedDecryptPreview = useMemo(() => {
    const trimmed = decryptInput.trim();
    if (!trimmed) return null;
    try {
      return parseEnvelopeInput(trimmed);
    } catch {
      return null;
    }
  }, [decryptInput]);

  const activeEncryptText =
    encryptResult && cipherFormat === 'json'
      ? encryptResult.jsonText
      : (encryptResult?.base64url ?? '');

  async function handleEncrypt() {
    setEncryptError(null);
    if (requireConfirm && encryptPassphrase !== confirmPassphrase) {
      setEncryptError(getErrorMessage('confirm-mismatch', ui));
      return;
    }
    setIsEncrypting(true);
    try {
      const result = await encryptText(plaintext, encryptPassphrase, { iterId });
      setEncryptResult(result);
      setIsDemoOutput(false);
    } catch (err) {
      if (err instanceof CryptoToolError) {
        setEncryptError(getErrorMessage(err.code, ui));
      } else {
        setEncryptError(getErrorMessage('unknown', ui));
      }
    } finally {
      setIsEncrypting(false);
    }
  }

  async function handleDecrypt() {
    setDecryptError(null);
    setDecryptOutput(null);
    setDecryptEnvelope(null);
    setIsDecrypting(true);
    try {
      const result = await decryptText(decryptInput, decryptPassphrase);
      setDecryptOutput(result.plaintext);
      setDecryptEnvelope(result.envelope);
    } catch (err) {
      if (err instanceof CryptoToolError) {
        setDecryptError(getErrorMessage(err.code, ui));
      } else {
        setDecryptError(getErrorMessage('unknown', ui));
      }
    } finally {
      setIsDecrypting(false);
    }
  }

  function handleGenerateKey() {
    try {
      const generated = generateRandomKey(24);
      setEncryptPassphrase(generated);
      setConfirmPassphrase(generated);
      setShowEncryptPass(true);
      setEncryptError(null);
    } catch (err) {
      if (err instanceof CryptoToolError) {
        setEncryptError(getErrorMessage(err.code, ui));
      }
    }
  }

  function handleGenerateWords() {
    try {
      const generated = generatePassphrase(7);
      setEncryptPassphrase(generated);
      setConfirmPassphrase(generated);
      setShowEncryptPass(true);
      setEncryptError(null);
    } catch (err) {
      if (err instanceof CryptoToolError) {
        setEncryptError(getErrorMessage(err.code, ui));
      }
    }
  }

  function handleLoadDemo() {
    setPlaintext(DEMO_PLAINTEXT);
    setEncryptPassphrase(DEMO_PASSPHRASE);
    setConfirmPassphrase(DEMO_PASSPHRASE);
    setIterId(DEFAULT_ITERATION_ID);
    setEncryptResult(initialDemo);
    setIsDemoOutput(Boolean(initialDemo));
    setEncryptError(null);
  }

  function handleClearEncrypt() {
    setPlaintext('');
    setEncryptPassphrase('');
    setConfirmPassphrase('');
    setEncryptResult(null);
    setIsDemoOutput(false);
    setEncryptError(null);
  }

  function handleClearDecrypt() {
    setDecryptInput('');
    setDecryptPassphrase('');
    setDecryptOutput(null);
    setDecryptEnvelope(null);
    setDecryptError(null);
    setClipboardNotice(null);
    setHashDetected(false);
  }

  async function handlePastePayload() {
    setClipboardNotice(null);
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setDecryptInput(text);
        setDecryptError(null);
      }
    } catch {
      setClipboardNotice(ui.clipboardFailed);
    }
  }

  function handleSwitchToDecryptWithOutput() {
    if (!encryptResult) return;
    setDecryptInput(encryptResult.base64url);
    setDecryptPassphrase(isDemoOutput ? DEMO_PASSPHRASE : '');
    setDecryptOutput(null);
    setDecryptEnvelope(null);
    setDecryptError(null);
    setHashDetected(false);
    setMode('decrypt');
  }

  const strengthColor = TIER_COLORS[strength.tier];

  return (
    <div className="stack">
      {/* Privacy & zero-knowledge banner */}
      <div
        className="panel row"
        role="note"
        style={{
          gap: '0.65rem',
          alignItems: 'flex-start',
          borderInlineStart: '4px solid var(--green, #15803d)',
        }}
      >
        <IconShieldLock size={20} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyBanner}
        </p>
      </div>

      {/* Auto-detected #enc= URL fragment notice */}
      {hashDetected && (
        <div
          className="panel row"
          role="status"
          style={{
            gap: '0.65rem',
            alignItems: 'flex-start',
            borderInlineStart: '4px solid var(--accent, #2563eb)',
          }}
        >
          <IconLink size={20} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
          <p className="meta" style={{ margin: 0 }}>
            {ui.hashDetectedBanner}
          </p>
        </div>
      )}

      {/* Mode switcher */}
      <div
        className="actions"
        role="group"
        aria-label={ui.modeLabel}
        style={{ flexWrap: 'wrap', gap: '0.5rem' }}
      >
        <button
          type="button"
          className={mode === 'encrypt' ? 'btn primary' : 'btn'}
          aria-pressed={mode === 'encrypt'}
          onClick={() => setMode('encrypt')}
        >
          <IconLock size={18} aria-hidden />
          {ui.modeEncrypt}
        </button>
        <button
          type="button"
          className={mode === 'decrypt' ? 'btn primary' : 'btn'}
          aria-pressed={mode === 'decrypt'}
          onClick={() => setMode('decrypt')}
        >
          <IconLockOpen size={18} aria-hidden />
          {ui.modeDecrypt}
        </button>
      </div>

      {mode === 'encrypt' ? (
        <div className="split">
          {/* Encrypt Inputs */}
          <div className="stack" style={{ minWidth: 0 }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2>{ui.encryptInputHeading}</h2>
              <div className="actions" style={{ gap: '0.4rem' }}>
                <button type="button" className="btn" onClick={handleLoadDemo}>
                  <IconRefresh size={16} aria-hidden />
                  {ui.loadDemo}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!plaintext && !encryptPassphrase && !encryptResult}
                  onClick={handleClearEncrypt}
                >
                  <IconTrash size={16} aria-hidden />
                  {ui.clear}
                </button>
              </div>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <label htmlFor="aes-plaintext">{ui.plaintextLabel}</label>
              <textarea
                id="aes-plaintext"
                rows={5}
                placeholder={ui.plaintextPlaceholder}
                value={plaintext}
                onChange={(e) => {
                  setPlaintext(e.target.value);
                  setEncryptError(null);
                }}
              />
              <p className="meta" style={{ margin: 0 }}>
                {ui.plaintextSizeNote
                  .replace('{plain}', formatNumber(lang, sizeEstimate.plaintextBytes))
                  .replace('{overhead}', formatNumber(lang, sizeEstimate.overheadBytes))
                  .replace('{total}', formatNumber(lang, sizeEstimate.totalBytes))
                  .replace('{b64}', formatNumber(lang, sizeEstimate.base64urlLength))}
              </p>
            </div>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <div className="row" style={{ gap: '0.5rem' }}>
                <label htmlFor="aes-encrypt-pass">{ui.passphraseLabel}</label>
                <button
                  type="button"
                  className="plain"
                  aria-pressed={showEncryptPass}
                  onClick={() => setShowEncryptPass((prev) => !prev)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                >
                  {showEncryptPass ? (
                    <IconEyeOff size={16} aria-hidden />
                  ) : (
                    <IconEye size={16} aria-hidden />
                  )}
                  {showEncryptPass ? ui.hidePassphrase : ui.showPassphrase}
                </button>
              </div>
              <input
                id="aes-encrypt-pass"
                type={showEncryptPass ? 'text' : 'password'}
                dir="ltr"
                autoComplete="new-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder={ui.passphrasePlaceholder}
                value={encryptPassphrase}
                onChange={(e) => {
                  setEncryptPassphrase(e.target.value);
                  setEncryptError(null);
                }}
              />

              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <button type="button" className="btn" onClick={handleGenerateKey}>
                  <IconRefresh size={16} aria-hidden />
                  {ui.generateKeyBtn}
                </button>
                <button type="button" className="btn" onClick={handleGenerateWords}>
                  <IconRefresh size={16} aria-hidden />
                  {ui.generateWordsBtn}
                </button>
              </div>

              {/* Entropy meter */}
              <div className="stack" style={{ gap: '0.25rem' }}>
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                  <span className="meta">
                    {ui.entropyLabel}:{' '}
                    <strong>
                      {ui.entropyBits.replace(
                        '{bits}',
                        formatNumber(lang, strength.effectiveBits, { maximumFractionDigits: 1 }),
                      )}
                    </strong>
                  </span>
                  <span className="meta" style={{ color: encryptPassphrase ? strengthColor : undefined }}>
                    {encryptPassphrase ? (
                      <>
                        <strong>{getTierLabel(strength.tier, ui)}</strong> ·{' '}
                        {getCrackLabel(strength.crackTier, ui)}
                      </>
                    ) : (
                      '—'
                    )}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={ui.entropyLabel}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={strength.scorePercent}
                  style={{
                    height: '8px',
                    borderRadius: '999px',
                    background: 'rgba(127, 127, 127, 0.22)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${strength.scorePercent}%`,
                      height: '100%',
                      background: strengthColor,
                      transition: 'width 160ms ease, background-color 160ms ease',
                    }}
                  />
                </div>
              </div>
            </div>

            <label
              className="row"
              style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}
            >
              <input
                type="checkbox"
                checked={requireConfirm}
                onChange={(e) => {
                  setRequireConfirm(e.target.checked);
                  setEncryptError(null);
                }}
              />
              <span className="meta">{ui.requireConfirmLabel}</span>
            </label>

            {requireConfirm && (
              <div className="stack" style={{ gap: '0.35rem' }}>
                <label htmlFor="aes-confirm-pass">{ui.confirmPassphraseLabel}</label>
                <input
                  id="aes-confirm-pass"
                  type={showEncryptPass ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="new-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder={ui.confirmPassphrasePlaceholder}
                  value={confirmPassphrase}
                  onChange={(e) => {
                    setConfirmPassphrase(e.target.value);
                    setEncryptError(null);
                  }}
                />
              </div>
            )}

            <div className="stack" style={{ gap: '0.35rem' }}>
              <label htmlFor="aes-iter-select">{ui.iterationsLabel}</label>
              <select
                id="aes-iter-select"
                value={iterId}
                onChange={(e) => setIterId(Number(e.target.value) as IterationId)}
              >
                {ITERATION_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {getIterationLabel(preset.id, ui)}
                  </option>
                ))}
              </select>
              <p className="meta" style={{ margin: 0 }}>
                {ui.iterNote}
              </p>
            </div>

            <div
              className="row"
              role="note"
              style={{
                justifyContent: 'flex-start',
                alignItems: 'flex-start',
                gap: '0.45rem',
                color: '#b45309',
              }}
            >
              <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <p className="meta" style={{ margin: 0, color: 'inherit' }}>
                {ui.lostPassphraseWarning}
              </p>
            </div>

            {encryptError && (
              <p role="alert" style={{ margin: 0, color: 'var(--risk, #c62828)' }}>
                {encryptError}
              </p>
            )}

            <button
              type="button"
              className="btn primary"
              disabled={isEncrypting}
              onClick={handleEncrypt}
            >
              <IconLock size={18} aria-hidden />
              {isEncrypting ? ui.encryptingBtn : ui.encryptBtn}
            </button>
          </div>

          {/* Encrypt Output */}
          <div className="panel stack" aria-live="polite" style={{ minWidth: 0 }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2>{ui.outputEncryptHeading}</h2>
              {isDemoOutput && encryptResult && (
                <span
                  className="meta"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    fontWeight: 600,
                  }}
                >
                  <IconInfoCircle size={15} aria-hidden />
                  {ui.demoBadge}
                </span>
              )}
            </div>

            {!encryptResult ? (
              <p className="meta">{ui.emptyEncryptOutput}</p>
            ) : (
              <>
                <p
                  className="meta"
                  style={{
                    margin: 0,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.4rem',
                    color: isDemoOutput ? undefined : 'var(--green, #15803d)',
                  }}
                >
                  {isDemoOutput ? (
                    <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                  ) : (
                    <IconCheck size={16} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                  )}
                  <span>{isDemoOutput ? ui.demoPreviewNote : ui.encryptedSuccess}</span>
                </p>

                <div className="pair">
                  <div className="stat">
                    <span className="meta">{ui.inspectTotal}</span>
                    <strong>
                      {formatNumber(lang, encryptResult.envelope.totalBytes)} {ui.bytesUnit}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.inspectIterations}</span>
                    <strong dir="ltr">{formatNumber(lang, encryptResult.envelope.iterations)}</strong>
                  </div>
                </div>

                {/* Format switch */}
                <div
                  className="actions"
                  role="group"
                  aria-label={ui.cipherFormatLabel}
                  style={{ flexWrap: 'wrap', gap: '0.4rem' }}
                >
                  <button
                    type="button"
                    className={cipherFormat === 'base64url' ? 'btn primary' : 'btn'}
                    aria-pressed={cipherFormat === 'base64url'}
                    onClick={() => setCipherFormat('base64url')}
                  >
                    {ui.formatBase64}
                  </button>
                  <button
                    type="button"
                    className={cipherFormat === 'json' ? 'btn primary' : 'btn'}
                    aria-pressed={cipherFormat === 'json'}
                    onClick={() => setCipherFormat('json')}
                  >
                    {ui.formatJson}
                  </button>
                </div>

                <pre
                  className="output"
                  dir="ltr"
                  style={{
                    margin: 0,
                    padding: '0.75rem',
                    borderRadius: '0.5rem',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-all',
                    maxHeight: '14rem',
                    overflowY: 'auto',
                  }}
                >
                  {activeEncryptText}
                </pre>

                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                  <Copy text={activeEncryptText} common={common}>
                    {ui.copyCiphertext}
                  </Copy>
                  <Copy text={encryptResult.hashFragment} common={common} link>
                    {ui.copyShareLink}
                  </Copy>
                  <Download
                    common={common}
                    text={encryptResult.base64url}
                    name="encrypted-note.enc.txt"
                    type="text/plain"
                  />
                  <Download
                    common={common}
                    text={encryptResult.jsonText}
                    name="encrypted-note.json"
                    type="application/json"
                  />
                  <button type="button" className="btn" onClick={handleSwitchToDecryptWithOutput}>
                    <IconLockOpen size={17} aria-hidden />
                    {ui.switchToDecryptBtn}
                  </button>
                </div>

                <p className="meta" style={{ margin: 0 }}>
                  {ui.shareLinkNote}
                </p>

                <EnvelopeInspector lang={lang} envelope={encryptResult.envelope} ui={ui} />
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="split">
          {/* Decrypt Inputs */}
          <div className="stack" style={{ minWidth: 0 }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2>{ui.decryptInputHeading}</h2>
              <div className="actions" style={{ gap: '0.4rem' }}>
                <button type="button" className="btn" onClick={handlePastePayload}>
                  <IconClipboard size={16} aria-hidden />
                  {ui.pasteFromClipboard}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!decryptInput && !decryptPassphrase && decryptOutput === null}
                  onClick={handleClearDecrypt}
                >
                  <IconTrash size={16} aria-hidden />
                  {ui.clear}
                </button>
              </div>
            </div>

            {clipboardNotice && (
              <p className="meta" role="status" style={{ margin: 0 }}>
                {clipboardNotice}
              </p>
            )}

            <div className="stack" style={{ gap: '0.35rem' }}>
              <label htmlFor="aes-payload">{ui.payloadLabel}</label>
              <textarea
                id="aes-payload"
                dir="ltr"
                rows={5}
                spellCheck={false}
                placeholder={ui.payloadPlaceholder}
                value={decryptInput}
                onChange={(e) => {
                  setDecryptInput(e.target.value);
                  setDecryptError(null);
                  setDecryptOutput(null);
                }}
              />
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <div className="row" style={{ gap: '0.5rem' }}>
                <label htmlFor="aes-decrypt-pass">{ui.passphraseLabel}</label>
                <button
                  type="button"
                  className="plain"
                  aria-pressed={showDecryptPass}
                  onClick={() => setShowDecryptPass((prev) => !prev)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                >
                  {showDecryptPass ? (
                    <IconEyeOff size={16} aria-hidden />
                  ) : (
                    <IconEye size={16} aria-hidden />
                  )}
                  {showDecryptPass ? ui.hidePassphrase : ui.showPassphrase}
                </button>
              </div>
              <input
                id="aes-decrypt-pass"
                type={showDecryptPass ? 'text' : 'password'}
                dir="ltr"
                autoComplete="current-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder={ui.passphrasePlaceholder}
                value={decryptPassphrase}
                onChange={(e) => {
                  setDecryptPassphrase(e.target.value);
                  setDecryptError(null);
                }}
              />
            </div>

            {decryptError && (
              <p role="alert" style={{ margin: 0, color: 'var(--risk, #c62828)' }}>
                {decryptError}
              </p>
            )}

            <button
              type="button"
              className="btn primary"
              disabled={isDecrypting}
              onClick={handleDecrypt}
            >
              <IconLockOpen size={18} aria-hidden />
              {isDecrypting ? ui.decryptingBtn : ui.decryptBtn}
            </button>
          </div>

          {/* Decrypt Output */}
          <div className="panel stack" aria-live="polite" style={{ minWidth: 0 }}>
            <h2>{ui.outputDecryptHeading}</h2>

            {decryptOutput !== null ? (
              <>
                <p
                  className="meta"
                  style={{
                    margin: 0,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    color: 'var(--green, #15803d)',
                    fontWeight: 600,
                  }}
                >
                  <IconShieldCheck size={18} aria-hidden />
                  {ui.decryptedSuccess}
                </p>

                <div className="stack" style={{ gap: '0.35rem' }}>
                  <span className="meta">{ui.decryptedPlaintextLabel}</span>
                  <pre
                    className="output"
                    style={{
                      margin: 0,
                      padding: '0.75rem',
                      borderRadius: '0.5rem',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}
                  >
                    {decryptOutput}
                  </pre>
                </div>

                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                  <Copy text={decryptOutput} common={common}>
                    {ui.copyPlaintext}
                  </Copy>
                </div>

                {decryptEnvelope && (
                  <EnvelopeInspector lang={lang} envelope={decryptEnvelope} ui={ui} />
                )}
              </>
            ) : parsedDecryptPreview ? (
              <EnvelopeInspector lang={lang} envelope={parsedDecryptPreview} ui={ui} />
            ) : (
              <p className="meta">{ui.emptyDecryptOutput}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
