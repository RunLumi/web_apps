import { useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconCircleCheck,
  IconClipboard,
  IconClock,
  IconCode,
  IconEdit,
  IconEye,
  IconEyeOff,
  IconInfoCircle,
  IconListDetails,
  IconLock,
  IconLockOpen,
  IconRefresh,
  IconShieldCheck,
  IconShieldExclamation,
  IconShieldLock,
  IconSparkles,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_REFERENCE_SEC,
  DEMO_HS256_SECRET,
  HMAC_ALGS,
  JwtToolError,
  SAMPLE_HEADER_VALID,
  SAMPLE_PAYLOAD_VALID,
  SAMPLE_TOKENS,
  SUPPORTED_VERIFY_ALGS,
  auditJwt,
  buildSummaryReport,
  decomposeDuration,
  epochToDatetimeLocalUtc,
  evaluateTimeWindow,
  explainClaims,
  isHmacAlg,
  isSupportedVerifyAlg,
  parseJwt,
  parseReferenceInputToEpoch,
  signHsJwt,
  verifyJwtSignature,
  type AuditCode,
  type AuditSeverity,
  type ClaimEntry,
  type HmacAlg,
  type JwtErrorCode,
  type ParsedJwt,
  type RiskTier,
  type SampleId,
  type SecretMode,
  type SignedJwtResult,
  type SupportedVerifyAlg,
  type TimeWindowReport,
  type TimeWindowStatus,
  type VerifyResult,
} from './jwt';

type TabMode = 'inspect' | 'builder';

const SEG_COLORS = {
  header: '#e11d48',
  payload: '#7c3aed',
  signature: '#0d9488',
} as const;

const SEVERITY_COLORS: Record<AuditSeverity, string> = {
  critical: 'var(--risk, #c62828)',
  warning: '#b45309',
  info: 'var(--accent, #2563eb)',
};

const RISK_COLORS: Record<RiskTier, string> = {
  low: 'var(--green, #15803d)',
  moderate: '#b45309',
  high: '#c2410c',
  critical: 'var(--risk, #c62828)',
};

const STATUS_COLORS: Record<TimeWindowStatus, string> = {
  valid: 'var(--green, #15803d)',
  expired: 'var(--risk, #c62828)',
  'not-yet-valid': '#b45309',
  'no-exp': '#b45309',
  'invalid-claims': 'var(--risk, #c62828)',
};

function getErrorText(code: JwtErrorCode | 'unknown', ui: Record<string, string>, detail?: string): string {
  const base = (() => {
    switch (code) {
      case 'empty-token':
        return ui.errEmptyToken;
      case 'token-too-large':
        return ui.errTokenTooLarge;
      case 'invalid-format':
        return ui.errInvalidFormat;
      case 'invalid-base64url-header':
        return ui.errInvalidB64Header;
      case 'invalid-base64url-payload':
        return ui.errInvalidB64Payload;
      case 'invalid-base64url-signature':
        return ui.errInvalidB64Signature;
      case 'invalid-utf8':
        return ui.errInvalidUtf8;
      case 'invalid-json-header':
        return ui.errInvalidJsonHeader;
      case 'invalid-json-payload':
        return ui.errInvalidJsonPayload;
      case 'header-not-object':
        return ui.errHeaderNotObject;
      case 'payload-not-object':
        return ui.errPayloadNotObject;
      case 'unsupported-algorithm':
        return ui.errUnsupportedAlg;
      case 'missing-secret':
        return ui.errMissingSecret;
      case 'secret-too-long':
        return ui.errSecretTooLong;
      case 'invalid-secret-base64':
        return ui.errInvalidSecretBase64;
      case 'missing-public-key':
        return ui.errMissingPublicKey;
      case 'public-key-too-large':
        return ui.errPublicKeyTooLarge;
      case 'invalid-pem':
        return ui.errInvalidPem;
      case 'alg-key-mismatch':
        return ui.errAlgKeyMismatch;
      case 'crypto-unavailable':
        return ui.errCryptoUnavailable;
      case 'invalid-builder-json':
        return ui.errInvalidBuilderJson;
      case 'invalid-timestamp':
        return ui.errInvalidTimestamp;
      default:
        return ui.errGeneric;
    }
  })();
  return detail ? base.replace('{detail}', detail) : base;
}

function getClaimDesc(key: string, ui: Record<string, string>): string {
  const map: Record<string, string> = {
    iss: ui.claimIss,
    sub: ui.claimSub,
    aud: ui.claimAud,
    exp: ui.claimExp,
    nbf: ui.claimNbf,
    iat: ui.claimIat,
    jti: ui.claimJti,
    azp: ui.claimAzp,
    scope: ui.claimScope,
    scp: ui.claimScp,
    roles: ui.claimRoles,
    email: ui.claimEmail,
    name: ui.claimName,
    nonce: ui.claimNonce,
    sid: ui.claimSid,
  };
  return map[key] ?? ui.claimCustom;
}

function getStatusLabel(status: TimeWindowStatus, ui: Record<string, string>): string {
  switch (status) {
    case 'valid':
      return ui.statusValid;
    case 'expired':
      return ui.statusExpired;
    case 'not-yet-valid':
      return ui.statusNotYetValid;
    case 'no-exp':
      return ui.statusNoExp;
    case 'invalid-claims':
      return ui.statusInvalidClaims;
  }
}

function getRiskLabel(tier: RiskTier, ui: Record<string, string>): string {
  switch (tier) {
    case 'low':
      return ui.riskLow;
    case 'moderate':
      return ui.riskModerate;
    case 'high':
      return ui.riskHigh;
    case 'critical':
      return ui.riskCritical;
  }
}

function getSeverityLabel(severity: AuditSeverity, ui: Record<string, string>): string {
  switch (severity) {
    case 'critical':
      return ui.sevCritical;
    case 'warning':
      return ui.sevWarning;
    case 'info':
      return ui.sevInfo;
  }
}

function getAuditText(code: AuditCode, ui: Record<string, string>, detail?: string): { title: string; desc: string } {
  const replace = (s: string) => (detail ? s.replace('{detail}', detail) : s);
  switch (code) {
    case 'alg-none':
      return { title: ui.auditAlgNoneTitle, desc: ui.auditAlgNoneDesc };
    case 'alg-missing':
      return { title: ui.auditAlgMissingTitle, desc: ui.auditAlgMissingDesc };
    case 'alg-confusion-hint':
      return { title: ui.auditConfusionTitle, desc: replace(ui.auditConfusionDesc) };
    case 'header-embedded-key':
      return { title: ui.auditEmbeddedKeyTitle, desc: replace(ui.auditEmbeddedKeyDesc) };
    case 'kid-path-traversal':
      return { title: ui.auditKidPathTitle, desc: replace(ui.auditKidPathDesc) };
    case 'kid-sqli-hint':
      return { title: ui.auditKidSqliTitle, desc: replace(ui.auditKidSqliDesc) };
    case 'empty-signature':
      return { title: ui.auditEmptySigTitle, desc: ui.auditEmptySigDesc };
    case 'missing-exp':
      return { title: ui.auditMissingExpTitle, desc: ui.auditMissingExpDesc };
    case 'expired-token':
      return { title: ui.auditExpiredTitle, desc: ui.auditExpiredDesc };
    case 'nbf-in-future':
      return { title: ui.auditNbfFutureTitle, desc: ui.auditNbfFutureDesc };
    case 'iat-in-future':
      return { title: ui.auditIatFutureTitle, desc: ui.auditIatFutureDesc };
    case 'long-lifetime':
      return { title: ui.auditLongLifeTitle, desc: replace(ui.auditLongLifeDesc) };
    case 'exp-before-nbf':
      return { title: ui.auditExpBeforeNbfTitle, desc: ui.auditExpBeforeNbfDesc };
    case 'sensitive-pii-key':
      return { title: ui.auditPiiTitle, desc: replace(ui.auditPiiDesc) };
    case 'symmetric-alg-info':
      return { title: ui.auditSymmetricTitle, desc: replace(ui.auditSymmetricDesc) };
    case 'missing-iss-or-aud':
      return { title: ui.auditMissingIssAudTitle, desc: replace(ui.auditMissingIssAudDesc) };
    case 'oversized-token':
      return { title: ui.auditOversizedTitle, desc: replace(ui.auditOversizedDesc) };
  }
}

function formatDurationCompact(
  lang: AppProps['lang'],
  deltaSec: number,
  ui: Record<string, string>,
): string {
  const parts = decomposeDuration(deltaSec);
  const chunks: string[] = [];
  if (parts.days > 0) chunks.push(`${formatNumber(lang, parts.days)}${ui.unitDay}`);
  if (parts.hours > 0) chunks.push(`${formatNumber(lang, parts.hours)}${ui.unitHour}`);
  if (parts.minutes > 0 && parts.days === 0) {
    chunks.push(`${formatNumber(lang, parts.minutes)}${ui.unitMin}`);
  }
  if (chunks.length === 0) {
    chunks.push(`${formatNumber(lang, parts.seconds)}${ui.unitSec}`);
  }
  return chunks.join(' ');
}

function formatRelativeClaim(
  lang: AppProps['lang'],
  deltaSec: number,
  ui: Record<string, string>,
): string {
  const parts = decomposeDuration(deltaSec);
  if (parts.direction === 'now') return ui.relNow;
  const dur = formatDurationCompact(lang, deltaSec, ui);
  return parts.direction === 'future'
    ? ui.relIn.replace('{dur}', dur)
    : ui.relAgo.replace('{dur}', dur);
}

function formatHeadlineWindow(
  lang: AppProps['lang'],
  report: TimeWindowReport,
  ui: Record<string, string>,
): string {
  if (report.status === 'valid' && report.remainingSec !== undefined) {
    return ui.headlineExpiresIn.replace('{dur}', formatDurationCompact(lang, report.remainingSec, ui));
  }
  if (report.status === 'expired' && report.remainingSec !== undefined) {
    return ui.headlineExpiredAgo.replace('{dur}', formatDurationCompact(lang, report.remainingSec, ui));
  }
  if (report.status === 'not-yet-valid' && report.untilActiveSec !== undefined) {
    return ui.headlineActiveIn.replace('{dur}', formatDurationCompact(lang, report.untilActiveSec, ui));
  }
  if (report.status === 'invalid-claims') {
    return ui.statusInvalidClaims;
  }
  return ui.headlineNoExp;
}

function TokenTimelineSvg({
  report,
  ui,
}: {
  report: TimeWindowReport;
  ui: Record<string, string>;
}) {
  const viewW = 680;
  const viewH = 112;
  const padX = 48;
  const trackW = viewW - padX * 2;
  const trackY = 54;

  const xOf = (pct: number) => padX + (pct / 100) * trackW;

  const markerLabel = (key: 'iat' | 'nbf' | 'now' | 'exp') => {
    switch (key) {
      case 'iat':
        return ui.markerIat;
      case 'nbf':
        return ui.markerNbf;
      case 'now':
        return ui.markerNow;
      case 'exp':
        return ui.markerExp;
    }
  };

  const markerColor = (key: 'iat' | 'nbf' | 'now' | 'exp') => {
    switch (key) {
      case 'iat':
        return '#7c3aed';
      case 'nbf':
        return '#0d9488';
      case 'now':
        return '#2563eb';
      case 'exp':
        return '#e11d48';
    }
  };

  // Stagger vertical label rows so close markers (e.g. iat === nbf) never overlap
  const placedLabels = report.markers.map((m, idx) => {
    const x = xOf(m.percent);
    const shortTime = m.isoUtc.slice(11, 16);
    const isTop = idx % 2 === 0;
    return { ...m, x, shortTime, isTop };
  });

  const activeX1 =
    report.activeRangeStartPct !== undefined ? xOf(report.activeRangeStartPct) : undefined;
  const activeX2 =
    report.activeRangeEndPct !== undefined ? xOf(report.activeRangeEndPct) : undefined;

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <svg
        role="img"
        aria-label={ui.timelineAria}
        viewBox={`0 0 ${viewW} ${viewH}`}
        style={{ width: '100%', maxWidth: '100%', height: 'auto', display: 'block' }}
      >
        {/* Base track */}
        <line
          x1={padX}
          y1={trackY}
          x2={padX + trackW}
          y2={trackY}
          stroke="currentColor"
          strokeOpacity={0.2}
          strokeWidth={8}
          strokeLinecap="round"
        />

        {/* Active validity window */}
        {activeX1 !== undefined && activeX2 !== undefined && (
          <line
            x1={activeX1}
            y1={trackY}
            x2={activeX2}
            y2={trackY}
            stroke={STATUS_COLORS[report.status]}
            strokeOpacity={0.45}
            strokeWidth={8}
            strokeLinecap="round"
          />
        )}

        {/* Markers */}
        {placedLabels.map((m) => {
          const color = markerColor(m.key);
          const labelY = m.isTop ? 20 : 96;
          const subY = m.isTop ? 33 : 82;
          const tickY1 = m.isTop ? trackY - 12 : trackY + 6;
          const tickY2 = m.isTop ? trackY - 6 : trackY + 12;
          return (
            <g key={m.key}>
              <line x1={m.x} y1={tickY1} x2={m.x} y2={tickY2} stroke={color} strokeWidth={2} />
              <circle
                cx={m.x}
                cy={trackY}
                r={m.key === 'now' ? 7 : 6}
                fill={color}
                stroke="#ffffff"
                strokeWidth={2}
              />
              <text
                x={m.x}
                y={labelY}
                textAnchor="middle"
                fill={color}
                fontSize={12}
                fontWeight={700}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {markerLabel(m.key)}
              </text>
              <text
                x={m.x}
                y={subY}
                textAnchor="middle"
                fill="currentColor"
                opacity={0.72}
                fontSize={10}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {m.shortTime}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function ColorCodedToken({
  parsed,
  ui,
}: {
  parsed: ParsedJwt;
  ui: Record<string, string>;
}) {
  return (
    <div className="stack" style={{ gap: '0.45rem', minWidth: 0 }}>
      <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <IconCode size={18} aria-hidden />
          {ui.segmentsHeading}
        </h3>
        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <span className="meta" style={{ color: SEG_COLORS.header, fontWeight: 600 }}>
            ● {ui.segHeader}
          </span>
          <span className="meta" style={{ color: SEG_COLORS.payload, fontWeight: 600 }}>
            ● {ui.segPayload}
          </span>
          <span className="meta" style={{ color: SEG_COLORS.signature, fontWeight: 600 }}>
            ● {ui.segSignature}
          </span>
        </div>
      </div>
      <div
        dir="ltr"
        style={{
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          fontSize: '0.84rem',
          lineHeight: 1.55,
          wordBreak: 'break-all',
          padding: '0.75rem',
          borderRadius: '0.5rem',
          border: '1px solid rgba(127, 127, 127, 0.25)',
          background: 'rgba(127, 127, 127, 0.06)',
        }}
      >
        <span style={{ color: SEG_COLORS.header, fontWeight: 600 }}>{parsed.headerB64}</span>
        <span style={{ opacity: 0.45 }}>.</span>
        <span style={{ color: SEG_COLORS.payload, fontWeight: 600 }}>{parsed.payloadB64}</span>
        <span style={{ opacity: 0.45 }}>.</span>
        <span style={{ color: SEG_COLORS.signature, fontWeight: 600 }}>
          {parsed.signatureB64 || ui.emptySigPlaceholder}
        </span>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const isRtl = getLocale(lang).dir === 'rtl';

  const [tab, setTab] = useState<TabMode>('inspect');

  // Inspector state (starts with valid HS256 starter sample + demo secret)
  const [rawToken, setRawToken] = useState<string>(SAMPLE_TOKENS['valid-hs256']);
  const [activeSample, setActiveSample] = useState<SampleId | null>('valid-hs256');
  const [refInput, setRefInput] = useState<string>(epochToDatetimeLocalUtc(DEFAULT_REFERENCE_SEC));
  const [clockSkewSec, setClockSkewSec] = useState<number>(0);
  const [clipboardNotice, setClipboardNotice] = useState<string | null>(null);

  // Verifier state
  const [verifyAlgOverride, setVerifyAlgOverride] = useState<SupportedVerifyAlg>('HS256');
  const [secretInput, setSecretInput] = useState<string>(DEMO_HS256_SECRET);
  const [secretMode, setSecretMode] = useState<SecretMode>('utf8');
  const [showSecret, setShowSecret] = useState<boolean>(false);
  const [publicKeyPem, setPublicKeyPem] = useState<string>('');
  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);

  // Builder state (HS256/384/512 re-sign)
  const [builderHeader, setBuilderHeader] = useState<string>(
    JSON.stringify(SAMPLE_HEADER_VALID, null, 2),
  );
  const [builderPayload, setBuilderPayload] = useState<string>(
    JSON.stringify(SAMPLE_PAYLOAD_VALID, null, 2),
  );
  const [builderAlg, setBuilderAlg] = useState<HmacAlg>('HS256');
  const [builderSecret, setBuilderSecret] = useState<string>(DEMO_HS256_SECRET);
  const [builderSecretMode, setBuilderSecretMode] = useState<SecretMode>('utf8');
  const [showBuilderSecret, setShowBuilderSecret] = useState<boolean>(false);
  const [signedResult, setSignedResult] = useState<SignedJwtResult | null>(null);
  const [builderError, setBuilderError] = useState<string | null>(null);
  const [isSigning, setIsSigning] = useState<boolean>(false);

  // Reference time epoch (SSR-safe fallback to DEFAULT_REFERENCE_SEC)
  const refTimeState = useMemo(() => {
    try {
      return { epoch: parseReferenceInputToEpoch(refInput), error: null as string | null };
    } catch (err) {
      if (err instanceof JwtToolError) {
        return { epoch: DEFAULT_REFERENCE_SEC, error: getErrorText(err.code, ui) };
      }
      return { epoch: DEFAULT_REFERENCE_SEC, error: ui.errInvalidTimestamp };
    }
  }, [refInput, ui]);

  // Live parse
  const parseState = useMemo(() => {
    if (!rawToken.trim()) {
      return { parsed: null as ParsedJwt | null, error: null as string | null };
    }
    try {
      return { parsed: parseJwt(rawToken), error: null as string | null };
    } catch (err) {
      if (err instanceof JwtToolError) {
        return { parsed: null, error: getErrorText(err.code, ui, err.detail) };
      }
      return { parsed: null, error: ui.errGeneric };
    }
  }, [rawToken, ui]);

  const parsed = parseState.parsed;

  const claims: ClaimEntry[] = useMemo(
    () => (parsed ? explainClaims(parsed.payload, refTimeState.epoch) : []),
    [parsed, refTimeState.epoch],
  );

  const timeReport = useMemo(
    () => (parsed ? evaluateTimeWindow(parsed.payload, refTimeState.epoch, clockSkewSec) : null),
    [parsed, refTimeState.epoch, clockSkewSec],
  );

  const auditReport = useMemo(
    () => (parsed ? auditJwt(parsed, refTimeState.epoch) : null),
    [parsed, refTimeState.epoch],
  );

  const summaryText = useMemo(() => {
    if (!parsed || !timeReport || !auditReport) return '';
    const vState = verifyResult
      ? verifyResult.valid
        ? ui.verifyBadgeValid
        : ui.verifyBadgeInvalid
      : undefined;
    return buildSummaryReport(parsed, timeReport, auditReport, vState);
  }, [parsed, timeReport, auditReport, verifyResult, ui]);

  function loadSample(id: SampleId) {
    const token = SAMPLE_TOKENS[id];
    setRawToken(token);
    setActiveSample(id);
    setVerifyResult(null);
    setVerifyError(null);
    setClipboardNotice(null);
    if (id === 'valid-hs256') {
      setVerifyAlgOverride('HS256');
      setSecretInput(DEMO_HS256_SECRET);
      setSecretMode('utf8');
    } else if (id === 'expired-rs256') {
      setVerifyAlgOverride('RS256');
      setSecretInput('');
    }
  }

  function clearToken() {
    setRawToken('');
    setActiveSample(null);
    setVerifyResult(null);
    setVerifyError(null);
    setClipboardNotice(null);
  }

  async function pasteToken() {
    setClipboardNotice(null);
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setRawToken(text);
        setActiveSample(null);
        setVerifyResult(null);
        setVerifyError(null);
        try {
          const p = parseJwt(text);
          if (isSupportedVerifyAlg(p.alg)) setVerifyAlgOverride(p.alg);
        } catch {
          // live error banner will handle display
        }
      }
    } catch {
      setClipboardNotice(ui.clipboardFailed);
    }
  }

  function useCurrentTime() {
    setRefInput(epochToDatetimeLocalUtc(Math.floor(Date.now() / 1000)));
  }

  function resetReferenceTime() {
    setRefInput(epochToDatetimeLocalUtc(DEFAULT_REFERENCE_SEC));
    setClockSkewSec(0);
  }

  async function handleVerify() {
    if (!parsed) return;
    setVerifyError(null);
    setVerifyResult(null);
    setIsVerifying(true);
    try {
      const result = await verifyJwtSignature(parsed, {
        algorithm: verifyAlgOverride,
        secret: secretInput,
        secretMode,
        publicKeyPem,
      });
      setVerifyResult(result);
    } catch (err) {
      if (err instanceof JwtToolError) {
        setVerifyError(getErrorText(err.code, ui, err.detail));
      } else {
        setVerifyError(ui.errGeneric);
      }
    } finally {
      setIsVerifying(false);
    }
  }

  function loadCurrentIntoBuilder() {
    if (!parsed) return;
    setBuilderHeader(parsed.headerJson);
    setBuilderPayload(parsed.payloadJson);
    if (isHmacAlg(parsed.alg)) setBuilderAlg(parsed.alg);
    setSignedResult(null);
    setBuilderError(null);
    setTab('builder');
  }

  function bumpBuilderExpiration(addSeconds: number) {
    try {
      const obj = JSON.parse(builderPayload) as Record<string, unknown>;
      const nowSec = refTimeState.epoch;
      obj.iat = nowSec;
      obj.nbf = nowSec;
      obj.exp = nowSec + addSeconds;
      setBuilderPayload(JSON.stringify(obj, null, 2));
      setBuilderError(null);
    } catch {
      setBuilderError(ui.errInvalidBuilderJson.replace('{detail}', 'payload'));
    }
  }

  async function handleSign() {
    setBuilderError(null);
    setSignedResult(null);
    setIsSigning(true);
    try {
      const res = await signHsJwt(
        builderHeader,
        builderPayload,
        builderSecret,
        builderSecretMode,
        builderAlg,
      );
      setSignedResult(res);
    } catch (err) {
      if (err instanceof JwtToolError) {
        setBuilderError(getErrorText(err.code, ui, err.detail));
      } else {
        setBuilderError(ui.errGeneric);
      }
    } finally {
      setIsSigning(false);
    }
  }

  function openSignedInInspector() {
    if (!signedResult) return;
    setRawToken(signedResult.token);
    setActiveSample(null);
    setVerifyAlgOverride(builderAlg);
    setSecretInput(builderSecret);
    setSecretMode(builderSecretMode);
    setVerifyResult(null);
    setVerifyError(null);
    setTab('inspect');
  }

  const algMismatch =
    parsed && parsed.alg && isSupportedVerifyAlg(parsed.alg) && parsed.alg !== verifyAlgOverride;

  return (
    <div className="stack" style={{ minWidth: 0 }}>
      {/* Instant Privacy Banner */}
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

      {/* Mode Switcher */}
      <div
        className="actions"
        role="group"
        aria-label={ui.modeLabel}
        style={{ flexWrap: 'wrap', gap: '0.5rem' }}
      >
        <button
          type="button"
          className={tab === 'inspect' ? 'btn primary' : 'btn'}
          aria-pressed={tab === 'inspect'}
          onClick={() => setTab('inspect')}
        >
          <IconShieldCheck size={18} aria-hidden />
          {ui.tabInspect}
        </button>
        <button
          type="button"
          className={tab === 'builder' ? 'btn primary' : 'btn'}
          aria-pressed={tab === 'builder'}
          onClick={() => setTab('builder')}
        >
          <IconEdit size={18} aria-hidden />
          {ui.tabBuilder}
        </button>
      </div>

      {tab === 'inspect' ? (
        <div className="stack" style={{ minWidth: 0 }}>
          {/* Input Workbench */}
          <div className="panel stack" style={{ minWidth: 0 }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0 }}>{ui.inputHeading}</h2>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <button type="button" className="btn" onClick={pasteToken}>
                  <IconClipboard size={16} aria-hidden />
                  {ui.pasteBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!rawToken}
                  onClick={clearToken}
                >
                  <IconTrash size={16} aria-hidden />
                  {ui.clearBtn}
                </button>
              </div>
            </div>

            {/* Starter Samples */}
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
              <span className="meta">{ui.samplesLabel}:</span>
              <button
                type="button"
                className={activeSample === 'valid-hs256' ? 'btn primary' : 'btn'}
                aria-pressed={activeSample === 'valid-hs256'}
                onClick={() => loadSample('valid-hs256')}
              >
                <IconSparkles size={15} aria-hidden />
                {ui.sampleValidHs256}
              </button>
              <button
                type="button"
                className={activeSample === 'expired-rs256' ? 'btn primary' : 'btn'}
                aria-pressed={activeSample === 'expired-rs256'}
                onClick={() => loadSample('expired-rs256')}
              >
                <IconClock size={15} aria-hidden />
                {ui.sampleExpiredRs256}
              </button>
              <button
                type="button"
                className={activeSample === 'insecure-none' ? 'btn primary' : 'btn'}
                aria-pressed={activeSample === 'insecure-none'}
                onClick={() => loadSample('insecure-none')}
              >
                <IconAlertTriangle size={15} aria-hidden />
                {ui.sampleInsecureNone}
              </button>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <label htmlFor="jwt-raw-input">{ui.tokenInputLabel}</label>
              <textarea
                id="jwt-raw-input"
                dir="ltr"
                rows={4}
                spellCheck={false}
                autoCapitalize="none"
                autoCorrect="off"
                placeholder={ui.tokenPlaceholder}
                value={rawToken}
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                  fontSize: '0.86rem',
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setRawToken(val);
                  setActiveSample(null);
                  setVerifyResult(null);
                  setVerifyError(null);
                  try {
                    const p = parseJwt(val);
                    if (isSupportedVerifyAlg(p.alg)) setVerifyAlgOverride(p.alg);
                  } catch {
                    // handled below
                  }
                }}
              />
            </div>

            {clipboardNotice && (
              <p className="meta" role="status" style={{ margin: 0, color: '#b45309' }}>
                {clipboardNotice}
              </p>
            )}

            {parsed?.hadBearerPrefix && (
              <p
                className="meta"
                role="status"
                style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <IconInfoCircle size={15} aria-hidden />
                {ui.bearerStrippedNotice}
              </p>
            )}

            {parseState.error && (
              <p role="alert" style={{ margin: 0, color: 'var(--risk, #c62828)', fontWeight: 600 }}>
                {parseState.error}
              </p>
            )}

            {parsed && <ColorCodedToken parsed={parsed} ui={ui} />}
          </div>

          {parsed && timeReport && auditReport && (
            <>
              {/* Overview Stat Tiles */}
              <div className="pair" style={{ minWidth: 0 }}>
                <div className="stat">
                  <span className="meta">{ui.statAlg}</span>
                  <strong dir="ltr">{parsed.alg || ui.algMissingShort}</strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statStatus}</span>
                  <strong style={{ color: STATUS_COLORS[timeReport.status] }}>
                    {getStatusLabel(timeReport.status, ui)}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statRisk}</span>
                  <strong style={{ color: RISK_COLORS[auditReport.riskTier] }}>
                    {getRiskLabel(auditReport.riskTier, ui)} ({formatNumber(lang, auditReport.riskScore)}/100)
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.statSize}</span>
                  <strong>
                    {formatNumber(lang, parsed.totalChars)} {ui.unitChars}
                  </strong>
                </div>
              </div>

              {/* Token Timeline & Reference Time */}
              <div className="panel stack" style={{ minWidth: 0 }}>
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <IconClock size={20} aria-hidden />
                    {ui.timelineHeading}
                  </h2>
                  <strong style={{ color: STATUS_COLORS[timeReport.status] }}>
                    {formatHeadlineWindow(lang, timeReport, ui)}
                  </strong>
                </div>

                <div className="split" style={{ gap: '0.75rem', alignItems: 'end' }}>
                  <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                    <label htmlFor="jwt-ref-time">{ui.refTimeLabel}</label>
                    <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                      <input
                        id="jwt-ref-time"
                        type="datetime-local"
                        dir="ltr"
                        step={1}
                        value={refInput.slice(0, 19)}
                        onChange={(e) => setRefInput(e.target.value)}
                      />
                      <button type="button" className="btn" onClick={useCurrentTime}>
                        <IconClock size={15} aria-hidden />
                        {ui.useNowBtn}
                      </button>
                      <button type="button" className="btn" onClick={resetReferenceTime}>
                        <IconRefresh size={15} aria-hidden />
                        {ui.resetRefBtn}
                      </button>
                    </div>
                    {refTimeState.error && (
                      <p role="alert" style={{ margin: 0, color: 'var(--risk, #c62828)' }}>
                        {refTimeState.error}
                      </p>
                    )}
                  </div>

                  <div className="stack" style={{ gap: '0.3rem', minWidth: 0 }}>
                    <label htmlFor="jwt-skew">{ui.clockSkewLabel}</label>
                    <input
                      id="jwt-skew"
                      type="number"
                      min={0}
                      max={3600}
                      step={5}
                      value={clockSkewSec}
                      onChange={(e) => {
                        const v = Math.max(0, Math.min(3600, Number(e.target.value) || 0));
                        setClockSkewSec(v);
                      }}
                    />
                  </div>
                </div>

                <TokenTimelineSvg report={timeReport} ui={ui} />

                <div className="pair">
                  <div className="stat">
                    <span className="meta">{ui.metricLifetime}</span>
                    <strong>
                      {timeReport.lifetimeSec !== undefined
                        ? formatDurationCompact(lang, timeReport.lifetimeSec, ui)
                        : '—'}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.metricElapsed}</span>
                    <strong>
                      {timeReport.exp !== undefined && (timeReport.nbf !== undefined || timeReport.iat !== undefined)
                        ? formatPercent(lang, timeReport.elapsedFraction)
                        : '—'}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Decoded JSON Pair */}
              <div className="split" style={{ minWidth: 0 }}>
                <div className="panel stack" style={{ minWidth: 0 }}>
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                    <h3 style={{ margin: 0, color: SEG_COLORS.header }}>{ui.decodedHeaderHeading}</h3>
                    <span className="meta">
                      {formatNumber(lang, parsed.headerBytes.length)} {ui.unitBytes}
                    </span>
                  </div>
                  <pre
                    dir="ltr"
                    style={{
                      margin: 0,
                      padding: '0.75rem',
                      overflowX: 'auto',
                      borderRadius: '0.45rem',
                      borderInlineStart: `3px solid ${SEG_COLORS.header}`,
                      background: 'rgba(127, 127, 127, 0.06)',
                      fontSize: '0.84rem',
                      lineHeight: 1.5,
                    }}
                  >
                    {parsed.headerJson}
                  </pre>
                  <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                    <Copy text={parsed.headerJson} common={common}>
                      {ui.copyHeaderBtn}
                    </Copy>
                  </div>
                </div>

                <div className="panel stack" style={{ minWidth: 0 }}>
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                    <h3 style={{ margin: 0, color: SEG_COLORS.payload }}>{ui.decodedPayloadHeading}</h3>
                    <span className="meta">
                      {formatNumber(lang, parsed.payloadBytes.length)} {ui.unitBytes}
                    </span>
                  </div>
                  <pre
                    dir="ltr"
                    style={{
                      margin: 0,
                      padding: '0.75rem',
                      overflowX: 'auto',
                      borderRadius: '0.45rem',
                      borderInlineStart: `3px solid ${SEG_COLORS.payload}`,
                      background: 'rgba(127, 127, 127, 0.06)',
                      fontSize: '0.84rem',
                      lineHeight: 1.5,
                    }}
                  >
                    {parsed.payloadJson}
                  </pre>
                  <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                    <Copy text={parsed.payloadJson} common={common}>
                      {ui.copyPayloadBtn}
                    </Copy>
                    <Copy text={summaryText} common={common}>
                      {ui.copySummaryBtn}
                    </Copy>
                    <button type="button" className="btn" onClick={loadCurrentIntoBuilder}>
                      <IconEdit size={16} aria-hidden />
                      {ui.editResignBtn}
                    </button>
                  </div>
                </div>
              </div>

              {/* Claim Explainer Table */}
              <div className="panel stack" style={{ minWidth: 0 }}>
                <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <IconListDetails size={20} aria-hidden />
                  {ui.claimsHeading}
                </h2>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colClaim}</th>
                        <th>{ui.colMeaning}</th>
                        <th>{ui.colValue}</th>
                        <th>{ui.colDetails}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {claims.map((claim) => (
                        <tr key={claim.key}>
                          <td dir="ltr">
                            <code className="output" dir="ltr">
                              {claim.key}
                            </code>
                          </td>
                          <td>{getClaimDesc(claim.key, ui)}</td>
                          <td dir="ltr" style={{ wordBreak: 'break-word' }}>
                            {claim.displayValue}
                          </td>
                          <td>
                            {claim.isTimestamp && claim.isoUtc && claim.deltaSec !== undefined ? (
                              <div className="stack" style={{ gap: '0.15rem' }}>
                                <span dir="ltr" className="meta">
                                  {claim.isoUtc}
                                </span>
                                <strong
                                  style={{
                                    fontSize: '0.85rem',
                                    color:
                                      claim.key === 'exp'
                                        ? claim.deltaSec <= 0
                                          ? 'var(--risk, #c62828)'
                                          : 'var(--green, #15803d)'
                                        : claim.key === 'nbf' && claim.deltaSec > 0
                                          ? '#b45309'
                                          : undefined,
                                  }}
                                >
                                  {formatRelativeClaim(lang, claim.deltaSec, ui)}
                                </strong>
                              </div>
                            ) : (
                              <span className="meta">
                                {claim.isKnown ? ui.catStandard : ui.catCustom}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Security Audit + Signature Verification */}
              <div className="split" style={{ minWidth: 0 }}>
                {/* Security Audit Linter */}
                <div className="panel stack" style={{ minWidth: 0 }}>
                  <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                    <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <IconShieldExclamation size={20} aria-hidden />
                      {ui.auditHeading}
                    </h2>
                    <span
                      className="meta"
                      style={{ fontWeight: 700, color: RISK_COLORS[auditReport.riskTier] }}
                    >
                      {getRiskLabel(auditReport.riskTier, ui)} · {formatNumber(lang, auditReport.riskScore)}/100
                    </span>
                  </div>

                  <div
                    role="progressbar"
                    aria-label={ui.statRisk}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={auditReport.riskScore}
                    style={{
                      height: '8px',
                      borderRadius: '999px',
                      background: 'rgba(127, 127, 127, 0.2)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.max(4, auditReport.riskScore)}%`,
                        height: '100%',
                        background: RISK_COLORS[auditReport.riskTier],
                        transition: 'width 180ms ease',
                      }}
                    />
                  </div>

                  <div className="meta">
                    {ui.auditCounts
                      .replace('{crit}', formatNumber(lang, auditReport.criticalCount))
                      .replace('{warn}', formatNumber(lang, auditReport.warningCount))
                      .replace('{info}', formatNumber(lang, auditReport.infoCount))}
                  </div>

                  {auditReport.findings.length === 0 ? (
                    <div
                      className="row"
                      style={{
                        justifyContent: 'flex-start',
                        gap: '0.45rem',
                        color: 'var(--green, #15803d)',
                      }}
                    >
                      <IconCircleCheck size={18} aria-hidden />
                      <strong>{ui.auditClean}</strong>
                    </div>
                  ) : (
                    <ul
                      className="stack"
                      style={{ listStyle: 'none', padding: 0, margin: 0, gap: '0.55rem' }}
                    >
                      {auditReport.findings.map((finding, idx) => {
                        const text = getAuditText(finding.code, ui, finding.detail);
                        const color = SEVERITY_COLORS[finding.severity];
                        const Icon =
                          finding.severity === 'critical'
                            ? IconX
                            : finding.severity === 'warning'
                              ? IconAlertTriangle
                              : IconInfoCircle;
                        return (
                          <li
                            key={`${finding.code}-${idx}`}
                            style={{
                              padding: '0.6rem 0.75rem',
                              borderRadius: '0.45rem',
                              borderInlineStart: `3px solid ${color}`,
                              background: 'rgba(127, 127, 127, 0.06)',
                              textAlign: isRtl ? 'right' : 'left',
                            }}
                          >
                            <div
                              className="row"
                              style={{ justifyContent: 'flex-start', gap: '0.4rem', flexWrap: 'wrap' }}
                            >
                              <Icon size={16} aria-hidden style={{ color, flexShrink: 0 }} />
                              <strong>{text.title}</strong>
                              <span
                                className="meta"
                                style={{ color, fontWeight: 700, textTransform: 'uppercase' }}
                              >
                                {getSeverityLabel(finding.severity, ui)}
                              </span>
                            </div>
                            <p className="meta" style={{ margin: '0.25rem 0 0' }}>
                              {text.desc}
                            </p>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Offline Signature Verification */}
                <div className="panel stack" style={{ minWidth: 0 }}>
                  <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <IconLock size={20} aria-hidden />
                    {ui.verifyHeading}
                  </h2>
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.verifyHint}
                  </p>

                  <div className="stack" style={{ gap: '0.35rem' }}>
                    <label htmlFor="jwt-verify-alg">{ui.verifyAlgLabel}</label>
                    <select
                      id="jwt-verify-alg"
                      value={verifyAlgOverride}
                      onChange={(e) => {
                        setVerifyAlgOverride(e.target.value as SupportedVerifyAlg);
                        setVerifyResult(null);
                        setVerifyError(null);
                      }}
                    >
                      {SUPPORTED_VERIFY_ALGS.map((alg) => (
                        <option key={alg} value={alg}>
                          {alg}
                        </option>
                      ))}
                    </select>
                  </div>

                  {algMismatch && (
                    <p className="meta" role="note" style={{ margin: 0, color: '#b45309' }}>
                      {ui.algMismatchNote
                        .replace('{header}', parsed.alg)
                        .replace('{selected}', verifyAlgOverride)}
                    </p>
                  )}

                  {isHmacAlg(verifyAlgOverride) ? (
                    <div className="stack" style={{ gap: '0.4rem' }}>
                      <div className="row" style={{ gap: '0.5rem' }}>
                        <label htmlFor="jwt-verify-secret">{ui.secretLabel}</label>
                        <button
                          type="button"
                          className="plain"
                          aria-pressed={showSecret}
                          onClick={() => setShowSecret((p) => !p)}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                        >
                          {showSecret ? <IconEyeOff size={15} aria-hidden /> : <IconEye size={15} aria-hidden />}
                          {showSecret ? ui.hideSecret : ui.showSecret}
                        </button>
                      </div>
                      <input
                        id="jwt-verify-secret"
                        type={showSecret ? 'text' : 'password'}
                        dir="ltr"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder={ui.secretPlaceholder}
                        value={secretInput}
                        onChange={(e) => {
                          setSecretInput(e.target.value);
                          setVerifyResult(null);
                          setVerifyError(null);
                        }}
                      />
                      <div className="actions" role="group" aria-label={ui.secretModeLabel}>
                        <button
                          type="button"
                          className={secretMode === 'utf8' ? 'btn primary' : 'btn'}
                          aria-pressed={secretMode === 'utf8'}
                          onClick={() => setSecretMode('utf8')}
                        >
                          {ui.secretUtf8}
                        </button>
                        <button
                          type="button"
                          className={secretMode === 'base64' ? 'btn primary' : 'btn'}
                          aria-pressed={secretMode === 'base64'}
                          onClick={() => setSecretMode('base64')}
                        >
                          {ui.secretBase64}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="stack" style={{ gap: '0.35rem' }}>
                      <label htmlFor="jwt-verify-pem">{ui.pemLabel}</label>
                      <textarea
                        id="jwt-verify-pem"
                        dir="ltr"
                        rows={6}
                        spellCheck={false}
                        placeholder={ui.pemPlaceholder}
                        value={publicKeyPem}
                        style={{
                          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                          fontSize: '0.8rem',
                        }}
                        onChange={(e) => {
                          setPublicKeyPem(e.target.value);
                          setVerifyResult(null);
                          setVerifyError(null);
                        }}
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    className="btn primary"
                    disabled={isVerifying}
                    onClick={handleVerify}
                  >
                    <IconShieldCheck size={18} aria-hidden />
                    {isVerifying ? ui.verifyingBtn : ui.verifyBtn}
                  </button>

                  {verifyError && (
                    <p role="alert" style={{ margin: 0, color: 'var(--risk, #c62828)' }}>
                      {verifyError}
                    </p>
                  )}

                  {verifyResult && (
                    <div
                      role="status"
                      aria-live="polite"
                      style={{
                        padding: '0.75rem',
                        borderRadius: '0.45rem',
                        borderInlineStart: `4px solid ${
                          verifyResult.valid ? 'var(--green, #15803d)' : 'var(--risk, #c62828)'
                        }`,
                        background: 'rgba(127, 127, 127, 0.06)',
                      }}
                    >
                      <div
                        className="row"
                        style={{ justifyContent: 'flex-start', gap: '0.45rem', flexWrap: 'wrap' }}
                      >
                        {verifyResult.valid ? (
                          <IconCheck size={18} aria-hidden style={{ color: 'var(--green, #15803d)' }} />
                        ) : (
                          <IconLockOpen size={18} aria-hidden style={{ color: 'var(--risk, #c62828)' }} />
                        )}
                        <strong
                          style={{
                            color: verifyResult.valid ? 'var(--green, #15803d)' : 'var(--risk, #c62828)',
                          }}
                        >
                          {verifyResult.valid ? ui.verifyBadgeValid : ui.verifyBadgeInvalid}
                        </strong>
                      </div>
                      <p className="meta" style={{ margin: '0.25rem 0 0' }}>
                        {ui.verifyResultMeta
                          .replace('{alg}', verifyResult.algorithm)
                          .replace('{bytes}', formatNumber(lang, verifyResult.signatureBytes))}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      ) : (
        /* Edit & Re-Sign HS256/384/512 Builder Tab */
        <div className="split" style={{ minWidth: 0 }}>
          <div className="panel stack" style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0 }}>{ui.builderHeading}</h2>
            <p className="meta" style={{ margin: 0 }}>
              {ui.builderHint}
            </p>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <label htmlFor="jwt-builder-header">{ui.builderHeaderLabel}</label>
              <textarea
                id="jwt-builder-header"
                dir="ltr"
                rows={5}
                spellCheck={false}
                value={builderHeader}
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                  fontSize: '0.84rem',
                }}
                onChange={(e) => setBuilderHeader(e.target.value)}
              />
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <label htmlFor="jwt-builder-payload">{ui.builderPayloadLabel}</label>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => bumpBuilderExpiration(3600)}
                  >
                    {ui.bump1hBtn}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => bumpBuilderExpiration(86400)}
                  >
                    {ui.bump24hBtn}
                  </button>
                </div>
              </div>
              <textarea
                id="jwt-builder-payload"
                dir="ltr"
                rows={10}
                spellCheck={false}
                value={builderPayload}
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                  fontSize: '0.84rem',
                }}
                onChange={(e) => setBuilderPayload(e.target.value)}
              />
            </div>

            <div className="pair">
              <div className="stack" style={{ gap: '0.35rem' }}>
                <label htmlFor="jwt-builder-alg">{ui.verifyAlgLabel}</label>
                <select
                  id="jwt-builder-alg"
                  value={builderAlg}
                  onChange={(e) => setBuilderAlg(e.target.value as HmacAlg)}
                >
                  {HMAC_ALGS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
              <div className="stack" style={{ gap: '0.35rem' }}>
                <div className="row" style={{ gap: '0.4rem' }}>
                  <label htmlFor="jwt-builder-secret">{ui.secretLabel}</label>
                  <button
                    type="button"
                    className="plain"
                    aria-pressed={showBuilderSecret}
                    onClick={() => setShowBuilderSecret((p) => !p)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                  >
                    {showBuilderSecret ? (
                      <IconEyeOff size={15} aria-hidden />
                    ) : (
                      <IconEye size={15} aria-hidden />
                    )}
                    {showBuilderSecret ? ui.hideSecret : ui.showSecret}
                  </button>
                </div>
                <input
                  id="jwt-builder-secret"
                  type={showBuilderSecret ? 'text' : 'password'}
                  dir="ltr"
                  spellCheck={false}
                  autoComplete="off"
                  value={builderSecret}
                  onChange={(e) => setBuilderSecret(e.target.value)}
                />
              </div>
            </div>

            <div className="actions" role="group" aria-label={ui.secretModeLabel}>
              <button
                type="button"
                className={builderSecretMode === 'utf8' ? 'btn primary' : 'btn'}
                aria-pressed={builderSecretMode === 'utf8'}
                onClick={() => setBuilderSecretMode('utf8')}
              >
                {ui.secretUtf8}
              </button>
              <button
                type="button"
                className={builderSecretMode === 'base64' ? 'btn primary' : 'btn'}
                aria-pressed={builderSecretMode === 'base64'}
                onClick={() => setBuilderSecretMode('base64')}
              >
                {ui.secretBase64}
              </button>
            </div>

            {builderError && (
              <p role="alert" style={{ margin: 0, color: 'var(--risk, #c62828)' }}>
                {builderError}
              </p>
            )}

            <button
              type="button"
              className="btn primary"
              disabled={isSigning}
              onClick={handleSign}
            >
              <IconLock size={18} aria-hidden />
              {isSigning ? ui.signingBtn : ui.signBtn}
            </button>
          </div>

          <div className="panel stack" aria-live="polite" style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0 }}>{ui.signedOutputHeading}</h2>
            {!signedResult ? (
              <p className="meta">{ui.builderEmptyOutput}</p>
            ) : (
              <>
                <div
                  dir="ltr"
                  style={{
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                    fontSize: '0.84rem',
                    lineHeight: 1.55,
                    wordBreak: 'break-all',
                    padding: '0.75rem',
                    borderRadius: '0.5rem',
                    border: '1px solid rgba(127, 127, 127, 0.25)',
                    background: 'rgba(127, 127, 127, 0.06)',
                  }}
                >
                  <span style={{ color: SEG_COLORS.header, fontWeight: 600 }}>
                    {signedResult.headerB64}
                  </span>
                  <span style={{ opacity: 0.45 }}>.</span>
                  <span style={{ color: SEG_COLORS.payload, fontWeight: 600 }}>
                    {signedResult.payloadB64}
                  </span>
                  <span style={{ opacity: 0.45 }}>.</span>
                  <span style={{ color: SEG_COLORS.signature, fontWeight: 600 }}>
                    {signedResult.signatureB64}
                  </span>
                </div>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                  <Copy text={signedResult.token} common={common}>
                    {ui.copyTokenBtn}
                  </Copy>
                  <button type="button" className="btn" onClick={openSignedInInspector}>
                    <IconShieldCheck size={16} aria-hidden />
                    {ui.openInInspectorBtn}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
