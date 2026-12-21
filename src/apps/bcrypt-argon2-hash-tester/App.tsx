import { useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCircleCheck,
  IconClock,
  IconEye,
  IconEyeOff,
  IconInfoCircle,
  IconLock,
  IconLockOpen,
  IconRefresh,
  IconShieldCheck,
  IconShieldExclamation,
  IconShieldLock,
  IconSparkles,
  IconX,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ARGON2_HASH_LEN_MAX,
  ARGON2_HASH_LEN_MIN,
  ARGON2_ITER_MAX,
  ARGON2_ITER_MIN,
  ARGON2_MEM_MAX_KIB,
  ARGON2_MEM_MIN_KIB,
  ARGON2_PAR_MAX,
  ARGON2_PAR_MIN,
  ARGON2_PRESETS,
  ARGON2_SALT_DEFAULT_BYTES,
  ARGON2_SALT_LEN_MAX,
  ARGON2_SALT_LEN_MIN,
  BCRYPT_COST_DEFAULT,
  BCRYPT_COST_MAX,
  BCRYPT_COST_MIN,
  BCRYPT_MAX_BYTES,
  BCRYPT_SALT_BYTES,
  BCRYPT_WARN_COST,
  applyBcryptVersionPrefix,
  bytesToHex,
  decodeSaltHex,
  estimateArgon2MemoryMiB,
  estimateBcryptRounds,
  findMatchingArgon2Preset,
  generateRandomBytes,
  generateSamplePassword,
  inspectHash,
  utf8ByteLength,
  validateArgon2Options,
  validateBcryptOptions,
  type Argon2Params,
  type Argon2PresetId,
  type Argon2Variant,
  type BcryptVersion,
  type ComplianceGrade,
  type ComplianceReasonCode,
  type HashFamily,
  type InspectedHash,
  type SegmentKind,
  type ValidationErrorCode,
} from './hashInspector';

type Mode = 'generate' | 'verify';
type HashWasmModule = typeof import('hash-wasm');

const DEFAULT_PASSWORD = 'correct-horse-battery-staple';

const DEFAULT_ARGON2_PARAMS: Argon2Params = {
  memorySize: 19_456,
  iterations: 2,
  parallelism: 1,
  hashLength: 32,
  saltBytes: ARGON2_SALT_DEFAULT_BYTES,
};

const SEGMENT_COLORS: Record<SegmentKind, string> = {
  algorithm: '#6366f1',
  version: '#0ea5e9',
  params: '#f59e0b',
  salt: '#10b981',
  digest: '#ec4899',
};

function getGradeStyles(grade: ComplianceGrade): { color: string; bg: string; border: string } {
  if (grade === 'strong') {
    return {
      color: 'var(--green)',
      bg: 'color-mix(in srgb, var(--green) 14%, transparent)',
      border: 'color-mix(in srgb, var(--green) 42%, transparent)',
    };
  }
  if (grade === 'acceptable') {
    return {
      color: '#b45309',
      bg: 'color-mix(in srgb, #f59e0b 14%, transparent)',
      border: 'color-mix(in srgb, #f59e0b 45%, transparent)',
    };
  }
  return {
    color: 'var(--risk)',
    bg: 'color-mix(in srgb, var(--risk) 14%, transparent)',
    border: 'color-mix(in srgb, var(--risk) 42%, transparent)',
  };
}

function mapErrorCode(ui: Record<string, string>, code: ValidationErrorCode): string {
  switch (code) {
    case 'empty-password':
      return ui.errEmptyPassword;
    case 'password-too-long':
      return ui.errPasswordTooLong;
    case 'invalid-cost':
      return ui.errInvalidCost;
    case 'invalid-memory':
      return ui.errInvalidMemory;
    case 'invalid-iterations':
      return ui.errInvalidIterations;
    case 'invalid-parallelism':
      return ui.errInvalidParallelism;
    case 'invalid-hash-length':
      return ui.errInvalidHashLength;
    case 'invalid-salt-length':
      return ui.errInvalidSaltLength;
    case 'memory-below-parallelism':
      return ui.errMemoryBelowParallelism;
    case 'invalid-salt-hex':
      return ui.errInvalidSaltHex;
    case 'empty-hash':
      return ui.errEmptyHash;
    case 'invalid-hash-format':
      return ui.errInvalidHashFormat;
  }
}

function mapReasonCode(ui: Record<string, string>, code: ComplianceReasonCode): string {
  switch (code) {
    case 'argon2-strong':
      return ui.reasonArgon2Strong;
    case 'argon2-meets-owasp':
      return ui.reasonArgon2MeetsOwasp;
    case 'argon2-below-owasp':
      return ui.reasonArgon2BelowOwasp;
    case 'argon2-variant-argon2d':
      return ui.reasonArgon2VariantD;
    case 'argon2-variant-argon2i':
      return ui.reasonArgon2VariantI;
    case 'argon2-legacy-version':
      return ui.reasonArgon2LegacyVersion;
    case 'argon2-missing-version':
      return ui.reasonArgon2MissingVersion;
    case 'salt-too-short':
      return ui.reasonSaltTooShort;
    case 'digest-too-short':
      return ui.reasonDigestTooShort;
    case 'bcrypt-strong':
      return ui.reasonBcryptStrong;
    case 'bcrypt-meets-owasp':
      return ui.reasonBcryptMeetsOwasp;
    case 'bcrypt-below-owasp':
      return ui.reasonBcryptBelowOwasp;
    case 'bcrypt-version-2a':
      return ui.reasonBcryptVersion2a;
    case 'bcrypt-version-2y':
      return ui.reasonBcryptVersion2y;
  }
}

function mapSegmentLabel(ui: Record<string, string>, kind: SegmentKind): string {
  switch (kind) {
    case 'algorithm':
      return ui.segAlgorithm;
    case 'version':
      return ui.segVersion;
    case 'params':
      return ui.segParams;
    case 'salt':
      return ui.segSalt;
    case 'digest':
      return ui.segDigest;
  }
}

function InspectorPanel({
  data,
  lang,
  ui,
}: {
  data: InspectedHash;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const gradeStyle = getGradeStyles(data.compliance.grade);
  const GradeIcon =
    data.compliance.grade === 'strong'
      ? IconShieldCheck
      : data.compliance.grade === 'acceptable'
        ? IconInfoCircle
        : IconShieldExclamation;

  const gradeText =
    data.compliance.grade === 'strong'
      ? ui.gradeStrong
      : data.compliance.grade === 'acceptable'
        ? ui.gradeAcceptable
        : ui.gradeWeak;

  const versionDisplay =
    data.family === 'bcrypt'
      ? `$${data.version}$`
      : data.version === null
        ? ui.versionMissing
        : data.version === 19
          ? ui.versionV19
          : `${ui.versionLegacyPrefix}${data.version}`;

  return (
    <div className="stack">
      <div
        className="row"
        style={{
          padding: '0.75rem 0.9rem',
          borderRadius: '0.75rem',
          border: `1px solid ${gradeStyle.border}`,
          background: gradeStyle.bg,
          flexWrap: 'wrap',
          gap: '0.5rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
          <GradeIcon size={20} style={{ color: gradeStyle.color, flexShrink: 0 }} aria-hidden />
          <strong style={{ color: gradeStyle.color }}>{ui.gradeHeading}</strong>
        </div>
        <span
          style={{
            color: gradeStyle.color,
            fontWeight: 700,
            padding: '0.15rem 0.65rem',
            borderRadius: '999px',
            border: `1px solid ${gradeStyle.border}`,
            fontSize: '0.85rem',
          }}
        >
          {gradeText}
        </span>
      </div>

      <ul
        style={{
          margin: 0,
          paddingInlineStart: '1.25rem',
          display: 'grid',
          gap: '0.3rem',
          fontSize: '0.9rem',
        }}
      >
        {data.compliance.reasons.map((reason) => (
          <li key={reason}>{mapReasonCode(ui, reason)}</li>
        ))}
      </ul>

      <div className="stack" style={{ gap: '0.5rem' }}>
        <h3 style={{ margin: 0, fontSize: '0.95rem' }}>{ui.anatomyHeading}</h3>
        <div
          role="img"
          aria-label={ui.anatomyLegendAria}
          style={{
            display: 'flex',
            width: '100%',
            height: '0.85rem',
            borderRadius: '999px',
            overflow: 'hidden',
            direction: 'ltr',
            gap: '2px',
          }}
        >
          {data.segments.map((seg, idx) => (
            <div
              key={`${seg.kind}-${idx}`}
              style={{
                flexGrow: Math.max(seg.raw.length, 2),
                flexBasis: 0,
                background: SEGMENT_COLORS[seg.kind],
                minWidth: '6px',
              }}
            />
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.5rem 0.85rem',
            fontSize: '0.8rem',
          }}
        >
          {data.segments.map((seg, idx) => (
            <span
              key={`legend-${seg.kind}-${idx}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <span
                aria-hidden
                style={{
                  width: '0.6rem',
                  height: '0.6rem',
                  borderRadius: '999px',
                  background: SEGMENT_COLORS[seg.kind],
                  flexShrink: 0,
                }}
              />
              <span>{mapSegmentLabel(ui, seg.kind)}</span>
              <span
                className="meta"
                style={{ margin: 0, fontVariantNumeric: 'tabular-nums' }}
              >
                {formatPercent(lang, seg.share)}
              </span>
            </span>
          ))}
        </div>

        <div
          style={{
            padding: '0.65rem 0.75rem',
            borderRadius: '0.65rem',
            border: '1px solid color-mix(in srgb, currentColor 18%, transparent)',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            fontSize: '0.8rem',
            lineHeight: 1.7,
            overflowWrap: 'anywhere',
            direction: 'ltr',
            textAlign: 'left',
          }}
        >
          {data.segments.map((seg, idx) => (
            <span
              key={`tok-${seg.kind}-${idx}`}
              style={{
                color: SEGMENT_COLORS[seg.kind],
                fontWeight: seg.kind === 'algorithm' || seg.kind === 'version' ? 700 : 500,
              }}
            >
              {seg.raw}
            </span>
          ))}
        </div>
      </div>

      <div className="table-scroll">
        <table>
          <tbody>
            <tr>
              <th scope="row">{ui.fieldAlgorithm}</th>
              <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {data.algorithm}
              </td>
            </tr>
            <tr>
              <th scope="row">{ui.fieldVersion}</th>
              <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {versionDisplay}
              </td>
            </tr>
            {data.family === 'bcrypt' ? (
              <>
                <tr>
                  <th scope="row">{ui.fieldCost}</th>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, data.costFactor)}
                  </td>
                </tr>
                <tr>
                  <th scope="row">{ui.fieldRounds}</th>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, data.rounds)}
                  </td>
                </tr>
              </>
            ) : (
              <>
                <tr>
                  <th scope="row">{ui.fieldMemory}</th>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, data.memorySize)} {ui.memoryUnit} (
                    {formatNumber(lang, data.memoryMiB, {
                      maximumFractionDigits: 2,
                    })}{' '}
                    {ui.mibUnit})
                  </td>
                </tr>
                <tr>
                  <th scope="row">{ui.fieldIterations}</th>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, data.iterations)}
                  </td>
                </tr>
                <tr>
                  <th scope="row">{ui.fieldParallelism}</th>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(lang, data.parallelism)}
                  </td>
                </tr>
              </>
            )}
            <tr>
              <th scope="row">{ui.fieldSalt}</th>
              <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, data.saltBytes)} {ui.bytesUnit} (
                {formatNumber(lang, data.saltEncoded.length)} {ui.charsUnit})
              </td>
            </tr>
            <tr>
              <th scope="row">{ui.fieldSaltEncoding}</th>
              <td>
                {data.saltEncoding === 'bcrypt-radix64'
                  ? ui.encodingBcrypt
                  : ui.encodingBase64NoPad}
              </td>
            </tr>
            <tr>
              <th scope="row">{ui.fieldDigest}</th>
              <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, data.digestBytes)} {ui.bytesUnit} (
                {formatNumber(lang, data.digestEncoded.length)} {ui.charsUnit})
              </td>
            </tr>
            <tr>
              <th scope="row">{ui.fieldTotalLength}</th>
              <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, data.totalLength)} {ui.charsUnit}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const wasmRef = useRef<Promise<HashWasmModule> | null>(null);

  const [mode, setMode] = useState<Mode>('generate');

  // Generate tab state
  const [password, setPassword] = useState(DEFAULT_PASSWORD);
  const [showGenPassword, setShowGenPassword] = useState(false);
  const [family, setFamily] = useState<HashFamily>('argon2');
  const [argon2Variant, setArgon2Variant] = useState<Argon2Variant>('argon2id');
  const [argon2Params, setArgon2Params] = useState<Argon2Params>(DEFAULT_ARGON2_PARAMS);
  const [bcryptVersion, setBcryptVersion] = useState<BcryptVersion>('2b');
  const [costFactor, setCostFactor] = useState(BCRYPT_COST_DEFAULT);
  const [saltHex, setSaltHex] = useState(() => bytesToHex(generateRandomBytes(ARGON2_SALT_DEFAULT_BYTES)));
  const [generatedHash, setGeneratedHash] = useState('');
  const [genLatencyMs, setGenLatencyMs] = useState<number | null>(null);
  const [genBusy, setGenBusy] = useState(false);
  const [genLoadingWasm, setGenLoadingWasm] = useState(false);
  const [genError, setGenError] = useState('');

  // Verify tab state
  const [verifyPassword, setVerifyPassword] = useState('');
  const [showVerifyPassword, setShowVerifyPassword] = useState(false);
  const [verifyHashInput, setVerifyHashInput] = useState('');
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [verifyResult, setVerifyResult] = useState<{ matched: boolean; latencyMs: number } | null>(
    null,
  );

  const loadHashWasm = async (): Promise<HashWasmModule> => {
    if (!wasmRef.current) {
      setGenLoadingWasm(true);
      wasmRef.current = import('hash-wasm');
    }
    try {
      return await wasmRef.current;
    } catch (err) {
      wasmRef.current = null;
      throw err;
    } finally {
      setGenLoadingWasm(false);
    }
  };

  const activePresetId: Argon2PresetId = useMemo(
    () => findMatchingArgon2Preset(argon2Params),
    [argon2Params],
  );

  const passwordBytes = useMemo(() => utf8ByteLength(password), [password]);

  const generatedInspect = useMemo(
    () => (generatedHash ? inspectHash(generatedHash) : null),
    [generatedHash],
  );

  const verifyInspect = useMemo(
    () => (verifyHashInput.trim() ? inspectHash(verifyHashInput) : null),
    [verifyHashInput],
  );

  const regenerateSalt = (targetBytes: number) => {
    setSaltHex(bytesToHex(generateRandomBytes(targetBytes)));
    setGenError('');
  };

  const handleFamilyChange = (nextFamily: HashFamily) => {
    setFamily(nextFamily);
    setGenError('');
    const targetBytes = nextFamily === 'bcrypt' ? BCRYPT_SALT_BYTES : argon2Params.saltBytes;
    const currentDecoded = decodeSaltHex(saltHex);
    if (!currentDecoded.ok || currentDecoded.bytes.byteLength !== targetBytes) {
      regenerateSalt(targetBytes);
    }
  };

  const handlePresetChange = (presetId: Argon2PresetId) => {
    if (presetId === 'custom') return;
    const found = ARGON2_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setArgon2Params({
      memorySize: found.memorySize,
      iterations: found.iterations,
      parallelism: found.parallelism,
      hashLength: found.hashLength,
      saltBytes: found.saltBytes,
    });
    const decoded = decodeSaltHex(saltHex);
    if (!decoded.ok || decoded.bytes.byteLength !== found.saltBytes) {
      regenerateSalt(found.saltBytes);
    }
    setGenError('');
  };

  const handleArgon2SaltBytesChange = (nextLen: number) => {
    setArgon2Params((prev) => ({ ...prev, saltBytes: nextLen }));
    regenerateSalt(nextLen);
  };

  const handleGenerate = async () => {
    setGenError('');
    const expectedSaltBytes = family === 'bcrypt' ? BCRYPT_SALT_BYTES : argon2Params.saltBytes;

    const validationError =
      family === 'bcrypt'
        ? validateBcryptOptions(password, costFactor, expectedSaltBytes)
        : validateArgon2Options(password, argon2Params);

    if (validationError) {
      setGenError(mapErrorCode(ui, validationError));
      return;
    }

    const decodedSalt = decodeSaltHex(saltHex);
    if (!decodedSalt.ok || decodedSalt.bytes.byteLength !== expectedSaltBytes) {
      setGenError(ui.errInvalidSaltHex);
      return;
    }

    setGenBusy(true);
    try {
      const mod = await loadHashWasm();
      const salt = new Uint8Array(decodedSalt.bytes);
      const start = performance.now();

      if (family === 'bcrypt') {
        const rawEncoded = await mod.bcrypt({
          password,
          salt,
          costFactor,
          outputType: 'encoded',
        });
        const elapsed = performance.now() - start;
        const formatted = applyBcryptVersionPrefix(rawEncoded, bcryptVersion);
        setGeneratedHash(formatted);
        setGenLatencyMs(elapsed);
      } else {
        const fn =
          argon2Variant === 'argon2id'
            ? mod.argon2id
            : argon2Variant === 'argon2i'
              ? mod.argon2i
              : mod.argon2d;
        const rawEncoded = await fn({
          password,
          salt,
          parallelism: argon2Params.parallelism,
          iterations: argon2Params.iterations,
          memorySize: argon2Params.memorySize,
          hashLength: argon2Params.hashLength,
          outputType: 'encoded',
        });
        const elapsed = performance.now() - start;
        setGeneratedHash(rawEncoded);
        setGenLatencyMs(elapsed);
      }
    } catch {
      setGenError(ui.errWasmFailed);
    } finally {
      setGenBusy(false);
    }
  };

  const handleSendToVerify = () => {
    if (!generatedHash) return;
    setVerifyHashInput(generatedHash);
    setVerifyPassword(password);
    setVerifyResult(null);
    setVerifyError('');
    setMode('verify');
  };

  const handleVerify = async () => {
    setVerifyError('');
    setVerifyResult(null);

    const trimmedHash = verifyHashInput.trim();
    if (!trimmedHash) {
      setVerifyError(ui.errVerifyEmptyHash);
      return;
    }
    if (!verifyPassword) {
      setVerifyError(ui.errVerifyEmptyPassword);
      return;
    }
    const parsed = inspectHash(trimmedHash);
    if (!parsed.ok) {
      setVerifyError(mapErrorCode(ui, parsed.error));
      return;
    }

    setVerifyBusy(true);
    try {
      const mod = await loadHashWasm();
      const start = performance.now();
      const matched =
        parsed.data.family === 'bcrypt'
          ? await mod.bcryptVerify({ password: verifyPassword, hash: trimmedHash })
          : await mod.argon2Verify({ password: verifyPassword, hash: trimmedHash });
      const elapsed = performance.now() - start;
      setVerifyResult({ matched, latencyMs: elapsed });
    } catch {
      setVerifyError(ui.errWasmFailed);
    } finally {
      setVerifyBusy(false);
    }
  };

  const warningBoxStyle = {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '0.5rem',
    padding: '0.65rem 0.85rem',
    borderRadius: '0.65rem',
    border: '1px solid color-mix(in srgb, #f59e0b 45%, transparent)',
    background: 'color-mix(in srgb, #f59e0b 12%, transparent)',
    fontSize: '0.88rem',
  } as const;

  const privacyBannerStyle = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.55rem',
    padding: '0.65rem 0.9rem',
    borderRadius: '0.75rem',
    border: '1px solid color-mix(in srgb, var(--green) 35%, transparent)',
    background: 'color-mix(in srgb, var(--green) 10%, transparent)',
    fontSize: '0.88rem',
    marginBottom: '1rem',
  } as const;

  return (
    <div className="stack" dir={dir}>
      <div style={privacyBannerStyle} role="note">
        <IconShieldLock size={19} style={{ color: 'var(--green)', flexShrink: 0 }} aria-hidden />
        <span>{ui.privacyNotice}</span>
      </div>

      <div
        role="tablist"
        aria-label={ui.tabsAria}
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.5rem',
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'generate'}
          className={mode === 'generate' ? 'btn primary' : 'btn'}
          onClick={() => setMode('generate')}
        >
          <IconLock size={18} aria-hidden />
          {ui.modeGenerate}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'verify'}
          className={mode === 'verify' ? 'btn primary' : 'btn'}
          onClick={() => setMode('verify')}
        >
          <IconLockOpen size={18} aria-hidden />
          {ui.modeVerify}
        </button>
      </div>

      {mode === 'generate' ? (
        <div className="split">
          <div className="stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0 }}>{ui.genHeading}</h2>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setPassword('');
                  setGeneratedHash('');
                  setGenLatencyMs(null);
                  setGenError('');
                }}
              >
                <IconX size={17} aria-hidden />
                {ui.clearBtn}
              </button>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <label htmlFor="hash-password-input">{ui.passwordLabel}</label>
                <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="plain"
                    onClick={() => {
                      setPassword(generateSamplePassword(20));
                      setGenError('');
                    }}
                  >
                    <IconSparkles size={15} aria-hidden /> {ui.randomPassword}
                  </button>
                  <button
                    type="button"
                    className="plain"
                    onClick={() => setShowGenPassword((prev) => !prev)}
                  >
                    {showGenPassword ? (
                      <>
                        <IconEyeOff size={15} aria-hidden /> {ui.hidePassword}
                      </>
                    ) : (
                      <>
                        <IconEye size={15} aria-hidden /> {ui.showPassword}
                      </>
                    )}
                  </button>
                </div>
              </div>
              <input
                id="hash-password-input"
                type={showGenPassword ? 'text' : 'password'}
                autoComplete="off"
                spellCheck={false}
                placeholder={ui.passwordPlaceholder}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setGenError('');
                }}
              />
              <p className="meta" style={{ margin: 0, fontVariantNumeric: 'tabular-nums' }}>
                {ui.passwordBytesLabel}: {formatNumber(lang, passwordBytes)} {ui.bytesUnit}
              </p>
            </div>

            {family === 'bcrypt' && passwordBytes > BCRYPT_MAX_BYTES && (
              <div role="alert" style={warningBoxStyle}>
                <IconAlertTriangle size={18} style={{ color: '#d97706', flexShrink: 0 }} aria-hidden />
                <span>{ui.bcryptTruncateWarning}</span>
              </div>
            )}

            <div className="pair">
              <label>
                {ui.algorithmLabel}
                <select
                  value={family}
                  onChange={(e) => handleFamilyChange(e.target.value as HashFamily)}
                >
                  <option value="argon2">{ui.familyArgon2}</option>
                  <option value="bcrypt">{ui.familyBcrypt}</option>
                </select>
              </label>

              {family === 'argon2' ? (
                <label>
                  {ui.argon2VariantLabel}
                  <select
                    value={argon2Variant}
                    onChange={(e) => setArgon2Variant(e.target.value as Argon2Variant)}
                  >
                    <option value="argon2id">{ui.variantArgon2id}</option>
                    <option value="argon2i">{ui.variantArgon2i}</option>
                    <option value="argon2d">{ui.variantArgon2d}</option>
                  </select>
                </label>
              ) : (
                <label>
                  {ui.bcryptVersionLabel}
                  <select
                    value={bcryptVersion}
                    onChange={(e) => setBcryptVersion(e.target.value as BcryptVersion)}
                  >
                    <option value="2b">{ui.bcryptVersion2b}</option>
                    <option value="2a">{ui.bcryptVersion2a}</option>
                  </select>
                </label>
              )}
            </div>

            {family === 'argon2' ? (
              <div className="panel stack">
                <div className="row" style={{ gap: '0.5rem' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}>
                    <IconAdjustments size={18} aria-hidden />
                    {ui.presetLabel}
                  </span>
                </div>
                <select
                  aria-label={ui.presetLabel}
                  value={activePresetId}
                  onChange={(e) => handlePresetChange(e.target.value as Argon2PresetId)}
                >
                  <option value="owasp-min">{ui.presetOwaspMin}</option>
                  <option value="balanced">{ui.presetBalanced}</option>
                  <option value="high-security">{ui.presetHighSecurity}</option>
                  <option value="custom">{ui.presetCustom}</option>
                </select>

                <div className="pair">
                  <label>
                    {ui.memoryLabel}
                    <input
                      type="number"
                      min={ARGON2_MEM_MIN_KIB}
                      max={ARGON2_MEM_MAX_KIB}
                      step={1024}
                      value={argon2Params.memorySize}
                      onChange={(e) =>
                        setArgon2Params((prev) => ({
                          ...prev,
                          memorySize: Number(e.target.value),
                        }))
                      }
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    />
                  </label>
                  <label>
                    {ui.iterationsLabel}
                    <input
                      type="number"
                      min={ARGON2_ITER_MIN}
                      max={ARGON2_ITER_MAX}
                      step={1}
                      value={argon2Params.iterations}
                      onChange={(e) =>
                        setArgon2Params((prev) => ({
                          ...prev,
                          iterations: Number(e.target.value),
                        }))
                      }
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    />
                  </label>
                </div>

                <div className="pair">
                  <label>
                    {ui.parallelismLabel}
                    <input
                      type="number"
                      min={ARGON2_PAR_MIN}
                      max={ARGON2_PAR_MAX}
                      step={1}
                      value={argon2Params.parallelism}
                      onChange={(e) =>
                        setArgon2Params((prev) => ({
                          ...prev,
                          parallelism: Number(e.target.value),
                        }))
                      }
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    />
                  </label>
                  <label>
                    {ui.hashLengthLabel}
                    <input
                      type="number"
                      min={ARGON2_HASH_LEN_MIN}
                      max={ARGON2_HASH_LEN_MAX}
                      step={1}
                      value={argon2Params.hashLength}
                      onChange={(e) =>
                        setArgon2Params((prev) => ({
                          ...prev,
                          hashLength: Number(e.target.value),
                        }))
                      }
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    />
                  </label>
                </div>

                <Range
                  label={ui.saltBytesLabel}
                  value={argon2Params.saltBytes}
                  min={ARGON2_SALT_LEN_MIN}
                  max={ARGON2_SALT_LEN_MAX}
                  step={1}
                  unit={` ${ui.bytesUnit}`}
                  onChange={handleArgon2SaltBytesChange}
                />

                <p className="meta" style={{ margin: 0, fontVariantNumeric: 'tabular-nums' }}>
                  {ui.memoryEstLabel}:{' '}
                  {formatNumber(lang, estimateArgon2MemoryMiB(argon2Params.memorySize), {
                    maximumFractionDigits: 2,
                  })}{' '}
                  {ui.mibUnit}
                </p>
              </div>
            ) : (
              <div className="panel stack">
                <Range
                  label={ui.costFactorLabel}
                  value={costFactor}
                  min={BCRYPT_COST_MIN}
                  max={BCRYPT_COST_MAX}
                  step={1}
                  onChange={(val) => {
                    setCostFactor(val);
                    setGenError('');
                  }}
                />
                <p className="meta" style={{ margin: 0, fontVariantNumeric: 'tabular-nums' }}>
                  {ui.roundsLabel}: {formatNumber(lang, estimateBcryptRounds(costFactor))}
                </p>
                {costFactor > BCRYPT_WARN_COST && (
                  <div role="alert" style={warningBoxStyle}>
                    <IconAlertTriangle
                      size={18}
                      style={{ color: '#d97706', flexShrink: 0 }}
                      aria-hidden
                    />
                    <span>{ui.costLatencyWarning}</span>
                  </div>
                )}
                <p className="meta" style={{ margin: 0 }}>
                  {ui.bcryptVersionNote}
                </p>
              </div>
            )}

            <div className="stack" style={{ gap: '0.35rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <label htmlFor="hash-salt-hex">{ui.saltSectionLabel}</label>
                <button
                  type="button"
                  className="plain"
                  onClick={() =>
                    regenerateSalt(family === 'bcrypt' ? BCRYPT_SALT_BYTES : argon2Params.saltBytes)
                  }
                >
                  <IconRefresh size={15} aria-hidden /> {ui.regenerateSalt}
                </button>
              </div>
              <input
                id="hash-salt-hex"
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder={ui.saltHexPlaceholder}
                aria-label={ui.saltHexLabel}
                value={saltHex}
                onChange={(e) => {
                  setSaltHex(e.target.value);
                  setGenError('');
                }}
                style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
              />
              <p className="meta" style={{ margin: 0 }}>
                {ui.autoSaltHint}
              </p>
            </div>

            {genError && (
              <p role="alert" style={{ color: 'var(--risk)', fontWeight: 600, margin: 0 }}>
                {genError}
              </p>
            )}

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={genBusy}
                onClick={handleGenerate}
              >
                <IconShieldLock size={18} aria-hidden />
                {genLoadingWasm
                  ? ui.wasmLoading
                  : genBusy
                    ? ui.generatingBtn
                    : ui.generateBtn}
              </button>
            </div>
          </div>

          <div className="panel stack" aria-live="polite">
            <h2 style={{ margin: 0 }}>{ui.outputHeading}</h2>

            {!generatedHash ? (
              <p className="meta">{ui.outputPlaceholder}</p>
            ) : (
              <>
                <div
                  className="row"
                  style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}
                >
                  <span className="meta" style={{ margin: 0 }}>
                    {ui.generatedMeta} · {formatNumber(lang, generatedHash.length)} {ui.charsUnit}
                  </span>
                  {genLatencyMs !== null && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        fontWeight: 600,
                        fontSize: '0.88rem',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      <IconClock size={16} aria-hidden />
                      {ui.latencyLabel}:{' '}
                      {formatNumber(lang, genLatencyMs, { maximumFractionDigits: 1 })} {ui.msUnit}
                    </span>
                  )}
                </div>

                <code
                  className="output"
                  style={{
                    direction: 'ltr',
                    textAlign: 'left',
                    overflowWrap: 'anywhere',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {generatedHash}
                </code>

                <div className="actions">
                  <Copy common={common} text={generatedHash} />
                  <button type="button" className="btn" onClick={handleSendToVerify}>
                    <IconCheck size={18} aria-hidden />
                    {ui.sendToVerifyBtn}
                  </button>
                </div>

                {generatedInspect && generatedInspect.ok && (
                  <InspectorPanel data={generatedInspect.data} lang={lang} ui={ui} />
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="split">
          <div className="stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0 }}>{ui.verifyHeading}</h2>
              {generatedHash && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setVerifyHashInput(generatedHash);
                    setVerifyResult(null);
                    setVerifyError('');
                  }}
                >
                  <IconRefresh size={17} aria-hidden />
                  {ui.useGeneratedBtn}
                </button>
              )}
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <label htmlFor="verify-password-input">{ui.verifyPasswordLabel}</label>
                <button
                  type="button"
                  className="plain"
                  onClick={() => setShowVerifyPassword((prev) => !prev)}
                >
                  {showVerifyPassword ? (
                    <>
                      <IconEyeOff size={15} aria-hidden /> {ui.hidePassword}
                    </>
                  ) : (
                    <>
                      <IconEye size={15} aria-hidden /> {ui.showPassword}
                    </>
                  )}
                </button>
              </div>
              <input
                id="verify-password-input"
                type={showVerifyPassword ? 'text' : 'password'}
                autoComplete="off"
                spellCheck={false}
                placeholder={ui.verifyPasswordPlaceholder}
                value={verifyPassword}
                onChange={(e) => {
                  setVerifyPassword(e.target.value);
                  setVerifyResult(null);
                  setVerifyError('');
                }}
              />
            </div>

            <label>
              {ui.verifyHashLabel}
              <textarea
                rows={4}
                spellCheck={false}
                placeholder={ui.verifyHashPlaceholder}
                value={verifyHashInput}
                onChange={(e) => {
                  setVerifyHashInput(e.target.value);
                  setVerifyResult(null);
                  setVerifyError('');
                }}
                style={{
                  direction: 'ltr',
                  textAlign: 'left',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                  fontSize: '0.88rem',
                }}
              />
            </label>

            {verifyError && (
              <p role="alert" style={{ color: 'var(--risk)', fontWeight: 600, margin: 0 }}>
                {verifyError}
              </p>
            )}

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={verifyBusy}
                onClick={handleVerify}
              >
                <IconShieldCheck size={18} aria-hidden />
                {verifyBusy ? ui.verifyingBtn : ui.verifyBtn}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setVerifyPassword('');
                  setVerifyHashInput('');
                  setVerifyResult(null);
                  setVerifyError('');
                }}
              >
                <IconX size={17} aria-hidden />
                {ui.clearBtn}
              </button>
            </div>
          </div>

          <div className="panel stack" aria-live="polite">
            <h2 style={{ margin: 0 }}>{ui.verifyResultHeading}</h2>

            {verifyResult ? (
              <div
                role="status"
                style={{
                  padding: '0.9rem 1rem',
                  borderRadius: '0.75rem',
                  border: `1px solid ${
                    verifyResult.matched
                      ? 'color-mix(in srgb, var(--green) 45%, transparent)'
                      : 'color-mix(in srgb, var(--risk) 45%, transparent)'
                  }`,
                  background: verifyResult.matched
                    ? 'color-mix(in srgb, var(--green) 14%, transparent)'
                    : 'color-mix(in srgb, var(--risk) 14%, transparent)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.35rem',
                }}
              >
                <div
                  className="row"
                  style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      fontWeight: 800,
                      fontSize: '1.15rem',
                      color: verifyResult.matched ? 'var(--green)' : 'var(--risk)',
                    }}
                  >
                    {verifyResult.matched ? (
                      <IconCircleCheck size={22} aria-hidden />
                    ) : (
                      <IconShieldExclamation size={22} aria-hidden />
                    )}
                    {verifyResult.matched ? ui.matchLabel : ui.noMatchLabel}
                  </span>
                  <span
                    className="meta"
                    style={{
                      margin: 0,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    <IconClock size={15} aria-hidden />
                    {ui.verifyLatencyLabel}:{' '}
                    {formatNumber(lang, verifyResult.latencyMs, { maximumFractionDigits: 1 })}{' '}
                    {ui.msUnit}
                  </span>
                </div>
                <span style={{ fontSize: '0.9rem' }}>
                  {verifyResult.matched ? ui.matchHint : ui.noMatchHint}
                </span>
              </div>
            ) : (
              <p className="meta" style={{ margin: 0 }}>
                {ui.verifyIdleHint}
              </p>
            )}

            <h3 style={{ margin: '0.25rem 0 0', fontSize: '1rem' }}>{ui.inspectorHeading}</h3>

            {!verifyInspect ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.inspectorEmpty}
              </p>
            ) : !verifyInspect.ok ? (
              <p role="alert" style={{ color: 'var(--risk)', fontWeight: 600, margin: 0 }}>
                {mapErrorCode(ui, verifyInspect.error)}
              </p>
            ) : (
              <InspectorPanel data={verifyInspect.data} lang={lang} ui={ui} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
