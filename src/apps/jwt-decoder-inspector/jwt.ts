export type JwtErrorCode =
  | 'empty-token'
  | 'token-too-large'
  | 'invalid-format'
  | 'invalid-base64url-header'
  | 'invalid-base64url-payload'
  | 'invalid-base64url-signature'
  | 'invalid-utf8'
  | 'invalid-json-header'
  | 'invalid-json-payload'
  | 'header-not-object'
  | 'payload-not-object'
  | 'unsupported-algorithm'
  | 'missing-secret'
  | 'secret-too-long'
  | 'invalid-secret-base64'
  | 'missing-public-key'
  | 'public-key-too-large'
  | 'invalid-pem'
  | 'alg-key-mismatch'
  | 'crypto-unavailable'
  | 'invalid-builder-json'
  | 'invalid-timestamp';

export class JwtToolError extends Error {
  readonly code: JwtErrorCode;
  readonly detail?: string;

  constructor(code: JwtErrorCode, detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'JwtToolError';
    this.code = code;
    this.detail = detail;
  }
}

export type SupportedVerifyAlg = 'HS256' | 'HS384' | 'HS512' | 'RS256' | 'ES256';
export type HmacAlg = 'HS256' | 'HS384' | 'HS512';
export type SecretMode = 'utf8' | 'base64';
export type SampleId = 'valid-hs256' | 'expired-rs256' | 'insecure-none';

export const MAX_TOKEN_LENGTH = 65_536;
export const MAX_SECRET_LENGTH = 8_192;
export const MAX_PEM_LENGTH = 16_384;
export const LONG_LIFETIME_THRESHOLD_SEC = 30 * 86_400; // 30 days
export const FUTURE_IAT_TOLERANCE_SEC = 300; // 5 minutes

export const DEFAULT_REFERENCE_ISO = '2026-12-21T12:00:00Z';
export const DEFAULT_REFERENCE_SEC = 1_797_854_400; // 2026-12-21T12:00:00Z

export const DEMO_HS256_SECRET = 'runlumi-demo-hs256-secret-2026';

export const SUPPORTED_VERIFY_ALGS: readonly SupportedVerifyAlg[] = [
  'HS256',
  'HS384',
  'HS512',
  'RS256',
  'ES256',
];

export const HMAC_ALGS: readonly HmacAlg[] = ['HS256', 'HS384', 'HS512'];

export const SAMPLE_META: Record<
  SampleId,
  { id: SampleId; alg: string; demoSecret?: string }
> = {
  'valid-hs256': {
    id: 'valid-hs256',
    alg: 'HS256',
    demoSecret: DEMO_HS256_SECRET,
  },
  'expired-rs256': {
    id: 'expired-rs256',
    alg: 'RS256',
  },
  'insecure-none': {
    id: 'insecure-none',
    alg: 'none',
  },
};

export type ParsedJwt = {
  raw: string;
  hadBearerPrefix: boolean;
  headerB64: string;
  payloadB64: string;
  signatureB64: string;
  headerBytes: Uint8Array;
  payloadBytes: Uint8Array;
  signatureBytes: Uint8Array;
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  headerJson: string;
  payloadJson: string;
  alg: string;
  typ: string;
  kid: string;
  totalChars: number;
};

export type ClaimCategory = 'registered' | 'identity' | 'oauth' | 'custom';

export type ClaimEntry = {
  key: string;
  value: unknown;
  displayValue: string;
  category: ClaimCategory;
  isKnown: boolean;
  isTimestamp: boolean;
  isoUtc?: string;
  deltaSec?: number;
};

export type DurationParts = {
  direction: 'future' | 'past' | 'now';
  totalSeconds: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

export type TimelineMarker = {
  key: 'iat' | 'nbf' | 'now' | 'exp';
  timestamp: number;
  percent: number;
  isoUtc: string;
};

export type TimeWindowStatus =
  | 'valid'
  | 'expired'
  | 'not-yet-valid'
  | 'no-exp'
  | 'invalid-claims';

export type TimeWindowReport = {
  status: TimeWindowStatus;
  refTimeSec: number;
  refIsoUtc: string;
  iat?: number;
  nbf?: number;
  exp?: number;
  lifetimeSec?: number;
  remainingSec?: number;
  untilActiveSec?: number;
  ageSec?: number;
  elapsedFraction: number;
  markers: TimelineMarker[];
  domainMin: number;
  domainMax: number;
  activeRangeStartPct?: number;
  activeRangeEndPct?: number;
};

export type AuditSeverity = 'critical' | 'warning' | 'info';

export type AuditCode =
  | 'alg-none'
  | 'alg-missing'
  | 'alg-confusion-hint'
  | 'header-embedded-key'
  | 'kid-path-traversal'
  | 'kid-sqli-hint'
  | 'empty-signature'
  | 'missing-exp'
  | 'expired-token'
  | 'nbf-in-future'
  | 'iat-in-future'
  | 'long-lifetime'
  | 'exp-before-nbf'
  | 'sensitive-pii-key'
  | 'symmetric-alg-info'
  | 'missing-iss-or-aud'
  | 'oversized-token';

export type AuditFinding = {
  code: AuditCode;
  severity: AuditSeverity;
  detail?: string;
};

export type RiskTier = 'low' | 'moderate' | 'high' | 'critical';

export type AuditReport = {
  findings: AuditFinding[];
  criticalCount: number;
  warningCount: number;
  infoCount: number;
  riskScore: number; // 0 (clean) to 100 (critical)
  riskTier: RiskTier;
};

export type VerifyResult = {
  valid: boolean;
  algorithm: SupportedVerifyAlg;
  signatureBytes: number;
  expectedBytes?: number;
  keySource: 'hmac-utf8' | 'hmac-base64' | 'spki-pem';
};

export type SignedJwtResult = {
  token: string;
  headerB64: string;
  payloadB64: string;
  signatureB64: string;
  headerJson: string;
  payloadJson: string;
};

const B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64URL_RE = /^[A-Za-z0-9_-]*$/;
const B64_CLEAN_RE = /^[A-Za-z0-9+/_-]*={0,2}$/;

const B64_LOOKUP = new Int16Array(128).fill(-1);
for (let i = 0; i < B64_ALPHABET.length; i++) {
  B64_LOOKUP[B64_ALPHABET.charCodeAt(i)] = i;
}
B64_LOOKUP['-'.charCodeAt(0)] = 62;
B64_LOOKUP['_'.charCodeAt(0)] = 63;

const textEncoder = new TextEncoder();
const textDecoderFatal = new TextDecoder('utf-8', { fatal: true });

export function utf8Encode(text: string): Uint8Array {
  return textEncoder.encode(text);
}

export function utf8DecodeFatal(bytes: Uint8Array): string {
  try {
    return textDecoderFatal.decode(bytes);
  } catch {
    throw new JwtToolError('invalid-utf8');
  }
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

/**
 * Pure RFC 4648 unpadded Base64URL encoder (works identically in Browser & Node).
 */
export function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let out = '';
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < len ? bytes[i + 1] : 0;
    const b2 = i + 2 < len ? bytes[i + 2] : 0;
    out += B64_ALPHABET[b0 >> 2];
    out += B64_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)];
    if (i + 1 < len) out += B64_ALPHABET[((b1 & 0x0f) << 2) | (b2 >> 6)];
    if (i + 2 < len) out += B64_ALPHABET[b2 & 0x3f];
  }
  return out.replaceAll('+', '-').replaceAll('/', '_');
}

/**
 * Strict RFC 7515 unpadded Base64URL decoder.
 */
export function base64UrlDecodeBytes(segment: string): Uint8Array {
  if (!B64URL_RE.test(segment)) {
    throw new Error('non-base64url-char');
  }
  const len = segment.length;
  if (len === 0) return new Uint8Array(0);
  const rem = len % 4;
  if (rem === 1) {
    throw new Error('invalid-base64url-length');
  }

  const outLen = Math.floor((len * 3) / 4);
  const out = new Uint8Array(outLen);
  let outIdx = 0;
  for (let i = 0; i < len; i += 4) {
    const c0 = B64_LOOKUP[segment.charCodeAt(i)];
    const c1 = B64_LOOKUP[segment.charCodeAt(i + 1)];
    const c2 = i + 2 < len ? B64_LOOKUP[segment.charCodeAt(i + 2)] : -1;
    const c3 = i + 3 < len ? B64_LOOKUP[segment.charCodeAt(i + 3)] : -1;

    out[outIdx++] = (c0 << 2) | (c1 >> 4);
    if (c2 !== -1) {
      out[outIdx++] = ((c1 & 0x0f) << 4) | (c2 >> 2);
      if (c3 !== -1) {
        out[outIdx++] = ((c2 & 0x03) << 6) | c3;
      }
    }
  }
  return out;
}

/**
 * Accepts standard Base64 or Base64URL with optional padding and whitespace.
 */
export function decodeBase64Flexible(input: string): Uint8Array {
  const cleaned = input.replace(/\s+/g, '');
  if (!cleaned) return new Uint8Array(0);
  if (!B64_CLEAN_RE.test(cleaned)) {
    throw new JwtToolError('invalid-secret-base64');
  }
  const unpadded = cleaned.replace(/=+$/, '');
  const urlSafe = unpadded.replaceAll('+', '-').replaceAll('/', '_');
  try {
    return base64UrlDecodeBytes(urlSafe);
  } catch {
    throw new JwtToolError('invalid-secret-base64');
  }
}

export function base64UrlEncodeJson(obj: unknown): string {
  return base64UrlEncodeBytes(utf8Encode(JSON.stringify(obj)));
}

/**
 * Constant-time byte comparison to prevent timing side-channels.
 */
export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  let diff = a.length ^ b.length;
  const maxLen = Math.max(a.length, b.length);
  for (let i = 0; i < maxLen; i++) {
    const ba = i < a.length ? a[i] : 0;
    const bb = i < b.length ? b[i] : 0;
    diff |= ba ^ bb;
  }
  return diff === 0;
}

export function stripBearerPrefix(rawInput: string): { token: string; hadBearerPrefix: boolean } {
  const trimmed = rawInput.trim();
  if (/^bearer\s+/i.test(trimmed)) {
    return { token: trimmed.replace(/^bearer\s+/i, '').trim(), hadBearerPrefix: true };
  }
  return { token: trimmed, hadBearerPrefix: false };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseJwt(rawInput: string): ParsedJwt {
  const { token, hadBearerPrefix } = stripBearerPrefix(rawInput);
  if (!token) {
    throw new JwtToolError('empty-token');
  }
  if (token.length > MAX_TOKEN_LENGTH) {
    throw new JwtToolError('token-too-large');
  }

  // Collapse no internal whitespace — whitespace inside compact JWS is invalid
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new JwtToolError('invalid-format', String(parts.length));
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  if (!headerB64 || !payloadB64) {
    throw new JwtToolError('invalid-format');
  }

  let headerBytes: Uint8Array;
  try {
    headerBytes = base64UrlDecodeBytes(headerB64);
  } catch {
    throw new JwtToolError('invalid-base64url-header');
  }

  let payloadBytes: Uint8Array;
  try {
    payloadBytes = base64UrlDecodeBytes(payloadB64);
  } catch {
    throw new JwtToolError('invalid-base64url-payload');
  }

  let signatureBytes: Uint8Array;
  try {
    signatureBytes = base64UrlDecodeBytes(signatureB64);
  } catch {
    throw new JwtToolError('invalid-base64url-signature');
  }

  const headerText = utf8DecodeFatal(headerBytes);
  const payloadText = utf8DecodeFatal(payloadBytes);

  let headerParsed: unknown;
  try {
    headerParsed = JSON.parse(headerText);
  } catch {
    throw new JwtToolError('invalid-json-header');
  }
  if (!isPlainObject(headerParsed)) {
    throw new JwtToolError('header-not-object');
  }

  let payloadParsed: unknown;
  try {
    payloadParsed = JSON.parse(payloadText);
  } catch {
    throw new JwtToolError('invalid-json-payload');
  }
  if (!isPlainObject(payloadParsed)) {
    throw new JwtToolError('payload-not-object');
  }

  const alg = typeof headerParsed.alg === 'string' ? headerParsed.alg : '';
  const typ = typeof headerParsed.typ === 'string' ? headerParsed.typ : '';
  const kid = typeof headerParsed.kid === 'string' ? headerParsed.kid : '';

  return {
    raw: token,
    hadBearerPrefix,
    headerB64,
    payloadB64,
    signatureB64,
    headerBytes,
    payloadBytes,
    signatureBytes,
    header: headerParsed,
    payload: payloadParsed,
    headerJson: JSON.stringify(headerParsed, null, 2),
    payloadJson: JSON.stringify(payloadParsed, null, 2),
    alg,
    typ,
    kid,
    totalChars: token.length,
  };
}

export function formatUtcIso(epochSec: number): string {
  if (!Number.isFinite(epochSec)) return 'Invalid';
  const clamped = Math.max(-8_640_000_000_000, Math.min(8_640_000_000_000, epochSec));
  return new Date(clamped * 1000).toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, ' UTC');
}

export function epochToDatetimeLocalUtc(epochSec: number): string {
  if (!Number.isFinite(epochSec)) return DEFAULT_REFERENCE_ISO.slice(0, 16);
  return new Date(epochSec * 1000).toISOString().slice(0, 19);
}

export function parseReferenceInputToEpoch(value: string): number {
  const trimmed = value.trim();
  if (!trimmed) throw new JwtToolError('invalid-timestamp');
  // Accept pure epoch seconds if user types digits
  if (/^-?\d+$/.test(trimmed)) {
    const n = Number(trimmed);
    if (!Number.isFinite(n) || Math.abs(n) > 8_640_000_000_000) {
      throw new JwtToolError('invalid-timestamp');
    }
    return Math.floor(n);
  }
  // Treat YYYY-MM-DDTHH:mm(:ss) without timezone as UTC
  const normalized = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/.test(trimmed)
    ? trimmed.replace(' ', 'T') + 'Z'
    : trimmed;
  const ms = Date.parse(normalized);
  if (!Number.isFinite(ms)) {
    throw new JwtToolError('invalid-timestamp');
  }
  return Math.floor(ms / 1000);
}

export function decomposeDuration(deltaSec: number): DurationParts {
  if (Math.abs(deltaSec) < 1) {
    return { direction: 'now', totalSeconds: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const direction = deltaSec > 0 ? 'future' : 'past';
  const totalSeconds = Math.floor(Math.abs(deltaSec));
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  return { direction, totalSeconds, days, hours, minutes, seconds };
}

const KNOWN_CLAIMS: Readonly<Record<string, { category: ClaimCategory; isTimestamp?: boolean }>> = {
  iss: { category: 'registered' },
  sub: { category: 'registered' },
  aud: { category: 'registered' },
  exp: { category: 'registered', isTimestamp: true },
  nbf: { category: 'registered', isTimestamp: true },
  iat: { category: 'registered', isTimestamp: true },
  jti: { category: 'registered' },
  azp: { category: 'oauth' },
  scope: { category: 'oauth' },
  scp: { category: 'oauth' },
  roles: { category: 'oauth' },
  email: { category: 'identity' },
  name: { category: 'identity' },
  nonce: { category: 'identity' },
  sid: { category: 'identity' },
};

export function explainClaims(
  payload: Record<string, unknown>,
  refTimeSec: number,
): ClaimEntry[] {
  const keys = Object.keys(payload);
  const knownOrder = Object.keys(KNOWN_CLAIMS);

  keys.sort((a, b) => {
    const ia = knownOrder.indexOf(a);
    const ib = knownOrder.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });

  return keys.map((key) => {
    const value = payload[key];
    const meta = KNOWN_CLAIMS[key];
    const isTimestamp = Boolean(meta?.isTimestamp && typeof value === 'number' && Number.isFinite(value));
    const displayValue =
      typeof value === 'string'
        ? value
        : Array.isArray(value)
          ? value.map((item) => (typeof item === 'string' ? item : JSON.stringify(item))).join(', ')
          : JSON.stringify(value);

    return {
      key,
      value,
      displayValue,
      category: meta?.category ?? 'custom',
      isKnown: Boolean(meta),
      isTimestamp,
      isoUtc: isTimestamp ? formatUtcIso(value as number) : undefined,
      deltaSec: isTimestamp ? (value as number) - refTimeSec : undefined,
    };
  });
}

function getFiniteNumber(obj: Record<string, unknown>, key: string): number | undefined {
  const v = obj[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

export function evaluateTimeWindow(
  payload: Record<string, unknown>,
  refTimeSec: number,
  clockSkewSec = 0,
): TimeWindowReport {
  const iat = getFiniteNumber(payload, 'iat');
  const nbf = getFiniteNumber(payload, 'nbf');
  const exp = getFiniteNumber(payload, 'exp');

  let status: TimeWindowStatus = 'no-exp';
  if (exp !== undefined && nbf !== undefined && exp <= nbf) {
    status = 'invalid-claims';
  } else if (exp !== undefined && refTimeSec >= exp + clockSkewSec) {
    status = 'expired';
  } else if (nbf !== undefined && refTimeSec + clockSkewSec < nbf) {
    status = 'not-yet-valid';
  } else if (exp !== undefined) {
    status = 'valid';
  }

  const lifetimeSec = exp !== undefined && iat !== undefined ? exp - iat : undefined;
  const remainingSec = exp !== undefined ? exp - refTimeSec : undefined;
  const untilActiveSec = nbf !== undefined ? nbf - refTimeSec : undefined;
  const ageSec = iat !== undefined ? refTimeSec - iat : undefined;

  const startAnchor = nbf ?? iat;
  let elapsedFraction = 0;
  if (startAnchor !== undefined && exp !== undefined && exp > startAnchor) {
    elapsedFraction = Math.max(0, Math.min(1, (refTimeSec - startAnchor) / (exp - startAnchor)));
  } else if (status === 'expired') {
    elapsedFraction = 1;
  }

  // Build timeline domain covering all present timestamps + refTimeSec
  const points: { key: 'iat' | 'nbf' | 'now' | 'exp'; ts: number }[] = [
    { key: 'now', ts: refTimeSec },
  ];
  if (iat !== undefined) points.push({ key: 'iat', ts: iat });
  if (nbf !== undefined) points.push({ key: 'nbf', ts: nbf });
  if (exp !== undefined) points.push({ key: 'exp', ts: exp });

  let minTs = Math.min(...points.map((p) => p.ts));
  let maxTs = Math.max(...points.map((p) => p.ts));
  if (maxTs === minTs) {
    minTs -= 1800;
    maxTs += 1800;
  }
  const span = maxTs - minTs;
  const pad = span * 0.08;
  const domainMin = minTs - pad;
  const domainMax = maxTs + pad;
  const domainSpan = domainMax - domainMin;

  const toPct = (ts: number): number =>
    Math.max(0, Math.min(100, ((ts - domainMin) / domainSpan) * 100));

  const order: Record<TimelineMarker['key'], number> = { iat: 0, nbf: 1, now: 2, exp: 3 };
  const markers: TimelineMarker[] = points
    .map((p) => ({
      key: p.key,
      timestamp: p.ts,
      percent: toPct(p.ts),
      isoUtc: formatUtcIso(p.ts),
    }))
    .sort((a, b) => a.timestamp - b.timestamp || order[a.key] - order[b.key]);

  const activeStart = nbf ?? iat;
  const activeRangeStartPct =
    activeStart !== undefined && exp !== undefined && exp > activeStart
      ? toPct(activeStart)
      : undefined;
  const activeRangeEndPct =
    activeStart !== undefined && exp !== undefined && exp > activeStart ? toPct(exp) : undefined;

  return {
    status,
    refTimeSec,
    refIsoUtc: formatUtcIso(refTimeSec),
    iat,
    nbf,
    exp,
    lifetimeSec,
    remainingSec,
    untilActiveSec,
    ageSec,
    elapsedFraction,
    markers,
    domainMin,
    domainMax,
    activeRangeStartPct,
    activeRangeEndPct,
  };
}

const SENSITIVE_KEY_PATTERNS: readonly RegExp[] = [
  /^pass(word|wd)?$/i,
  /^pwd$/i,
  /(^|[_-])secret($|[_-])/i,
  /^secret$/i,
  /private[_-]?key/i,
  /api[_-]?key/i,
  /^ssn$/i,
  /social[_-]?security/i,
  /credit[_-]?card/i,
  /card[_-]?number/i,
  /^cvv2?$/i,
  /^pin$/i,
  /access[_-]?token/i,
  /refresh[_-]?token/i,
];

function findSensitiveKeys(
  obj: unknown,
  prefix = '',
  depth = 0,
  visited = { count: 0 },
): string[] {
  if (depth > 5 || visited.count > 200 || typeof obj !== 'object' || obj === null) {
    return [];
  }
  const matches: string[] = [];
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length && visited.count < 200; i++) {
      visited.count++;
      matches.push(...findSensitiveKeys(obj[i], `${prefix}[${i}]`, depth + 1, visited));
    }
    return matches;
  }
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (visited.count++ > 200) break;
    const path = prefix ? `${prefix}.${k}` : k;
    if (SENSITIVE_KEY_PATTERNS.some((re) => re.test(k))) {
      matches.push(path);
    }
    if (typeof v === 'object' && v !== null) {
      matches.push(...findSensitiveKeys(v, path, depth + 1, visited));
    }
  }
  return matches;
}

export function auditJwt(parsed: ParsedJwt, refTimeSec: number): AuditReport {
  const findings: AuditFinding[] = [];
  const algLower = parsed.alg.toLowerCase();

  // 1. Algorithm checks
  if (!parsed.alg) {
    findings.push({ code: 'alg-missing', severity: 'critical' });
  } else if (algLower === 'none') {
    findings.push({ code: 'alg-none', severity: 'critical' });
  }

  // 2. Empty signature while alg != none
  if (algLower !== 'none' && parsed.signatureB64.length === 0) {
    findings.push({ code: 'empty-signature', severity: 'critical' });
  }

  // 3. Embedded untrusted key headers
  const hasEmbeddedKey =
    'jwk' in parsed.header || 'jku' in parsed.header || 'x5u' in parsed.header || 'x5c' in parsed.header;
  if (hasEmbeddedKey) {
    const keys = ['jwk', 'jku', 'x5u', 'x5c'].filter((k) => k in parsed.header);
    findings.push({
      code: 'header-embedded-key',
      severity: 'warning',
      detail: keys.join(', '),
    });
  }

  // 4. Symmetric vs asymmetric key confusion hint
  if (algLower.startsWith('hs')) {
    const kidLower = parsed.kid.toLowerCase();
    const kidAsymHint = /\b(rsa|ec|pem|pub|public|jwks?)\b/.test(kidLower);
    if (hasEmbeddedKey || kidAsymHint) {
      findings.push({ code: 'alg-confusion-hint', severity: 'warning', detail: parsed.alg });
    } else {
      findings.push({ code: 'symmetric-alg-info', severity: 'info', detail: parsed.alg });
    }
  }

  // 5. kid injection hints
  if (parsed.kid) {
    if (
      parsed.kid.includes('..') ||
      parsed.kid.includes('/') ||
      parsed.kid.includes('\\') ||
      /%2f|%5c|\0/i.test(parsed.kid)
    ) {
      findings.push({ code: 'kid-path-traversal', severity: 'critical', detail: parsed.kid });
    } else if (/['";]|--/.test(parsed.kid)) {
      findings.push({ code: 'kid-sqli-hint', severity: 'warning', detail: parsed.kid });
    }
  }

  // 6. Time claim audits
  const exp = getFiniteNumber(parsed.payload, 'exp');
  const nbf = getFiniteNumber(parsed.payload, 'nbf');
  const iat = getFiniteNumber(parsed.payload, 'iat');

  if (exp === undefined) {
    findings.push({ code: 'missing-exp', severity: 'warning' });
  } else {
    if (exp <= refTimeSec) {
      findings.push({ code: 'expired-token', severity: 'warning' });
    }
    if (nbf !== undefined && exp <= nbf) {
      findings.push({ code: 'exp-before-nbf', severity: 'critical' });
    }
    if (iat !== undefined && exp - iat > LONG_LIFETIME_THRESHOLD_SEC) {
      const days = Math.round(((exp - iat) / 86_400) * 10) / 10;
      findings.push({ code: 'long-lifetime', severity: 'warning', detail: String(days) });
    }
  }

  if (nbf !== undefined && nbf > refTimeSec) {
    findings.push({ code: 'nbf-in-future', severity: 'warning' });
  }
  if (iat !== undefined && iat > refTimeSec + FUTURE_IAT_TOLERANCE_SEC) {
    findings.push({ code: 'iat-in-future', severity: 'warning' });
  }

  // 7. Sensitive PII keys in payload (never logs values!)
  const sensitiveKeys = findSensitiveKeys(parsed.payload);
  if (sensitiveKeys.length > 0) {
    findings.push({
      code: 'sensitive-pii-key',
      severity: 'critical',
      detail: sensitiveKeys.slice(0, 6).join(', '),
    });
  }

  // 8. Missing issuer/audience binding
  const hasIss = typeof parsed.payload.iss === 'string' && parsed.payload.iss.length > 0;
  const hasAud =
    (typeof parsed.payload.aud === 'string' && parsed.payload.aud.length > 0) ||
    (Array.isArray(parsed.payload.aud) && parsed.payload.aud.length > 0);
  if (!hasIss || !hasAud) {
    const missing = [!hasIss ? 'iss' : '', !hasAud ? 'aud' : ''].filter(Boolean).join(', ');
    findings.push({ code: 'missing-iss-or-aud', severity: 'info', detail: missing });
  }

  // 9. Oversized token
  if (parsed.totalChars > 4_096) {
    findings.push({
      code: 'oversized-token',
      severity: 'info',
      detail: String(parsed.totalChars),
    });
  }

  const severityOrder: Record<AuditSeverity, number> = { critical: 0, warning: 1, info: 2 };
  findings.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  const criticalCount = findings.filter((f) => f.severity === 'critical').length;
  const warningCount = findings.filter((f) => f.severity === 'warning').length;
  const infoCount = findings.filter((f) => f.severity === 'info').length;

  const riskScore = Math.min(100, criticalCount * 35 + warningCount * 15 + infoCount * 3);
  const riskTier: RiskTier =
    criticalCount > 0
      ? 'critical'
      : warningCount >= 2
        ? 'high'
        : warningCount === 1
          ? 'moderate'
          : 'low';

  return { findings, criticalCount, warningCount, infoCount, riskScore, riskTier };
}

function getSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new JwtToolError('crypto-unavailable');
  return subtle;
}

function hmacHashName(alg: HmacAlg): 'SHA-256' | 'SHA-384' | 'SHA-512' {
  switch (alg) {
    case 'HS256':
      return 'SHA-256';
    case 'HS384':
      return 'SHA-384';
    case 'HS512':
      return 'SHA-512';
  }
}

export function isSupportedVerifyAlg(alg: string): alg is SupportedVerifyAlg {
  return (SUPPORTED_VERIFY_ALGS as readonly string[]).includes(alg);
}

export function isHmacAlg(alg: string): alg is HmacAlg {
  return (HMAC_ALGS as readonly string[]).includes(alg);
}

/**
 * Parses an SPKI public key PEM (`-----BEGIN PUBLIC KEY----- ... -----END PUBLIC KEY-----`).
 */
export function parseSpkiPem(pem: string): Uint8Array {
  const trimmed = pem.trim();
  if (!trimmed) throw new JwtToolError('missing-public-key');
  if (trimmed.length > MAX_PEM_LENGTH) throw new JwtToolError('public-key-too-large');

  const match = trimmed.match(
    /-----BEGIN PUBLIC KEY-----([\s\S]+?)-----END PUBLIC KEY-----/,
  );
  if (!match) {
    throw new JwtToolError('invalid-pem');
  }
  const body = match[1].replace(/\s+/g, '');
  if (!body || !/^[A-Za-z0-9+/]+={0,2}$/.test(body)) {
    throw new JwtToolError('invalid-pem');
  }
  try {
    return decodeBase64Flexible(body);
  } catch {
    throw new JwtToolError('invalid-pem');
  }
}

export async function verifyJwtSignature(
  parsed: ParsedJwt,
  options: {
    algorithm?: SupportedVerifyAlg;
    secret?: string;
    secretMode?: SecretMode;
    publicKeyPem?: string;
  },
): Promise<VerifyResult> {
  const subtle = getSubtleCrypto();
  const alg = options.algorithm ?? (parsed.alg as SupportedVerifyAlg);
  if (!isSupportedVerifyAlg(alg)) {
    throw new JwtToolError('unsupported-algorithm', parsed.alg || 'unknown');
  }

  const signingInput = utf8Encode(`${parsed.headerB64}.${parsed.payloadB64}`);

  if (isHmacAlg(alg)) {
    const secretRaw = options.secret ?? '';
    if (!secretRaw) throw new JwtToolError('missing-secret');
    if (secretRaw.length > MAX_SECRET_LENGTH) throw new JwtToolError('secret-too-long');

    const secretMode: SecretMode = options.secretMode ?? 'utf8';
    const keyBytes =
      secretMode === 'base64' ? decodeBase64Flexible(secretRaw) : utf8Encode(secretRaw);
    if (keyBytes.length === 0) throw new JwtToolError('missing-secret');

    const cryptoKey = await subtle.importKey(
      'raw',
      toArrayBuffer(keyBytes),
      { name: 'HMAC', hash: hmacHashName(alg) },
      false,
      ['sign'],
    );
    const mac = await subtle.sign('HMAC', cryptoKey, toArrayBuffer(signingInput));
    const expected = new Uint8Array(mac);
    const valid = constantTimeEqual(expected, parsed.signatureBytes);

    return {
      valid,
      algorithm: alg,
      signatureBytes: parsed.signatureBytes.length,
      expectedBytes: expected.length,
      keySource: secretMode === 'base64' ? 'hmac-base64' : 'hmac-utf8',
    };
  }

  // Asymmetric SPKI PEM (RS256 / ES256)
  const spkiBytes = parseSpkiPem(options.publicKeyPem ?? '');
  if (alg === 'RS256') {
    let cryptoKey: CryptoKey;
    try {
      cryptoKey = await subtle.importKey(
        'spki',
        toArrayBuffer(spkiBytes),
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify'],
      );
    } catch {
      throw new JwtToolError('alg-key-mismatch', 'RS256');
    }
    const valid = await subtle.verify(
      { name: 'RSASSA-PKCS1-v1_5' },
      cryptoKey,
      toArrayBuffer(parsed.signatureBytes),
      toArrayBuffer(signingInput),
    );
    return {
      valid,
      algorithm: 'RS256',
      signatureBytes: parsed.signatureBytes.length,
      keySource: 'spki-pem',
    };
  }

  // ES256 (P-256 + SHA-256, raw 64-byte R || S signature per RFC 7515)
  let cryptoKey: CryptoKey;
  try {
    cryptoKey = await subtle.importKey(
      'spki',
      toArrayBuffer(spkiBytes),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
  } catch {
    throw new JwtToolError('alg-key-mismatch', 'ES256');
  }
  if (parsed.signatureBytes.length !== 64) {
    return {
      valid: false,
      algorithm: 'ES256',
      signatureBytes: parsed.signatureBytes.length,
      expectedBytes: 64,
      keySource: 'spki-pem',
    };
  }
  const valid = await subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    cryptoKey,
    toArrayBuffer(parsed.signatureBytes),
    toArrayBuffer(signingInput),
  );
  return {
    valid,
    algorithm: 'ES256',
    signatureBytes: parsed.signatureBytes.length,
    expectedBytes: 64,
    keySource: 'spki-pem',
  };
}

export async function signHsJwt(
  headerInput: string | Record<string, unknown>,
  payloadInput: string | Record<string, unknown>,
  secret: string,
  secretMode: SecretMode = 'utf8',
  alg: HmacAlg = 'HS256',
): Promise<SignedJwtResult> {
  const subtle = getSubtleCrypto();
  if (!secret) throw new JwtToolError('missing-secret');
  if (secret.length > MAX_SECRET_LENGTH) throw new JwtToolError('secret-too-long');

  let headerObj: Record<string, unknown>;
  if (typeof headerInput === 'string') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(headerInput);
    } catch {
      throw new JwtToolError('invalid-builder-json', 'header');
    }
    if (!isPlainObject(parsed)) throw new JwtToolError('header-not-object');
    headerObj = { ...parsed };
  } else {
    headerObj = { ...headerInput };
  }

  let payloadObj: Record<string, unknown>;
  if (typeof payloadInput === 'string') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(payloadInput);
    } catch {
      throw new JwtToolError('invalid-builder-json', 'payload');
    }
    if (!isPlainObject(parsed)) throw new JwtToolError('payload-not-object');
    payloadObj = { ...parsed };
  } else {
    payloadObj = { ...payloadInput };
  }

  headerObj.alg = alg;
  if (typeof headerObj.typ !== 'string' || !headerObj.typ) {
    headerObj.typ = 'JWT';
  }

  const headerB64 = base64UrlEncodeJson(headerObj);
  const payloadB64 = base64UrlEncodeJson(payloadObj);
  const signingInput = utf8Encode(`${headerB64}.${payloadB64}`);

  const keyBytes =
    secretMode === 'base64' ? decodeBase64Flexible(secret) : utf8Encode(secret);
  if (keyBytes.length === 0) throw new JwtToolError('missing-secret');

  const cryptoKey = await subtle.importKey(
    'raw',
    toArrayBuffer(keyBytes),
    { name: 'HMAC', hash: hmacHashName(alg) },
    false,
    ['sign'],
  );
  const mac = await subtle.sign('HMAC', cryptoKey, toArrayBuffer(signingInput));
  const signatureB64 = base64UrlEncodeBytes(new Uint8Array(mac));

  return {
    token: `${headerB64}.${payloadB64}.${signatureB64}`,
    headerB64,
    payloadB64,
    signatureB64,
    headerJson: JSON.stringify(headerObj, null, 2),
    payloadJson: JSON.stringify(payloadObj, null, 2),
  };
}

/**
 * Starter sample tokens (deterministic, zero runtime randomness, offline-safe).
 * Sample 1 (`valid-hs256`) uses a genuine HS256 signature verified with `DEMO_HS256_SECRET`.
 */
export const SAMPLE_HEADER_VALID = {
  alg: 'HS256',
  typ: 'JWT',
  kid: 'runlumi-dev-2026',
};

export const SAMPLE_PAYLOAD_VALID = {
  iss: 'https://auth.runlumi.local',
  sub: 'usr_8f42c19',
  aud: 'https://api.runlumi.local',
  name: 'Nguyễn Minh Anh',
  email: 'minh.anh@northstar.local',
  roles: ['editor', 'reviewer'],
  scope: 'read:docs write:notes',
  jti: 'jti-94e2c7a1',
  iat: 1_797_850_800, // 2026-12-21T11:00:00Z
  nbf: 1_797_850_800, // 2026-12-21T11:00:00Z
  exp: 1_797_865_200, // 2026-12-21T15:00:00Z
};

export const SAMPLE_TOKENS: Record<SampleId, string> = {
  'valid-hs256':
    `${base64UrlEncodeJson(SAMPLE_HEADER_VALID)}.${base64UrlEncodeJson(SAMPLE_PAYLOAD_VALID)}.aFZJJw0u4tr3sfUt6yPWw40ifOcAgqr9upSnjWujxnU`,
  'expired-rs256':
    `${base64UrlEncodeJson({ alg: 'RS256', typ: 'JWT', kid: 'auth-key-2025' })}.${base64UrlEncodeJson({
      iss: 'https://auth.runlumi.local',
      sub: 'svc_billing_worker',
      aud: 'https://ledger.runlumi.local',
      scope: 'invoices:read',
      jti: 'jti-expired-02',
      iat: 1_794_657_600, // 2026-11-14T12:00:00Z
      nbf: 1_794_657_600,
      exp: 1_797_768_000, // 2026-12-20T12:00:00Z (36-day lifetime, expired 24h before ref)
    })}.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk`,
  'insecure-none':
    `${base64UrlEncodeJson({ alg: 'none', typ: 'JWT', kid: '../../etc/passwd' })}.${base64UrlEncodeJson({
      sub: 'admin@northstar.local',
      roles: ['superadmin'],
      apiKey: 'redacted-demo-value',
    })}.`,
};

export function buildSummaryReport(
  parsed: ParsedJwt,
  timeReport: TimeWindowReport,
  audit: AuditReport,
  verifyState?: string,
): string {
  const lines = [
    `ALG: ${parsed.alg || 'missing'}`,
    `TYP: ${parsed.typ || 'none'}`,
    `KID: ${parsed.kid || 'none'}`,
    `STATUS: ${timeReport.status}`,
    `REF_UTC: ${timeReport.refIsoUtc}`,
    timeReport.iat !== undefined ? `IAT_UTC: ${formatUtcIso(timeReport.iat)}` : '',
    timeReport.nbf !== undefined ? `NBF_UTC: ${formatUtcIso(timeReport.nbf)}` : '',
    timeReport.exp !== undefined ? `EXP_UTC: ${formatUtcIso(timeReport.exp)}` : '',
    `RISK: ${audit.riskTier} (${audit.riskScore}/100)`,
    `FINDINGS: ${audit.criticalCount} critical, ${audit.warningCount} warning, ${audit.infoCount} info`,
    verifyState ? `SIGNATURE: ${verifyState}` : '',
  ].filter(Boolean);
  return lines.join('\n');
}
