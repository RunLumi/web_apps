export const SUPPORTED_IMAGE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/bmp',
] as const;

export const SUPPORTED_IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'] as const;

export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const MAX_PAYLOAD_LENGTH = 8192;
export const MAX_HISTORY_ITEMS = 200;

export const BARCODE_FORMATS = [
  'qr_code',
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'code_39',
  'code_93',
  'codabar',
  'itf',
  'data_matrix',
  'aztec',
  'pdf417',
  'unknown',
] as const;

export type BarcodeFormat = (typeof BARCODE_FORMATS)[number];

export type PayloadKind =
  | 'url'
  | 'wifi'
  | 'vcard'
  | 'email'
  | 'sms'
  | 'phone'
  | 'geo'
  | 'event'
  | 'gs1_gtin'
  | 'text';

export type ScanSource = 'webcam' | 'image' | 'paste' | 'manual' | 'demo';

export type RiskFlag =
  | 'insecure_http'
  | 'user_info_in_url'
  | 'ip_host_url'
  | 'non_standard_port'
  | 'punycode_host'
  | 'open_wifi'
  | 'invalid_check_digit'
  | 'control_chars';

export type Gs1RegionCode =
  | 'isbn'
  | 'issn'
  | 'us_ca'
  | 'fr'
  | 'de'
  | 'jp'
  | 'uk'
  | 'cn'
  | 'kr'
  | 'vn'
  | 'au'
  | 'in_store'
  | 'other';

export type ParsedUrl = {
  kind: 'url';
  protocol: string;
  host: string;
  hostname: string;
  port: string;
  pathname: string;
  search: string;
  hash: string;
  params: Array<{ key: string; value: string }>;
  isHttps: boolean;
};

export type ParsedWifi = {
  kind: 'wifi';
  auth: string;
  ssid: string;
  password: string;
  hidden: boolean;
  identity: string;
  phase2: string;
};

export type ParsedVCard = {
  kind: 'vcard';
  version: string;
  fullName: string;
  org: string;
  title: string;
  phones: string[];
  emails: string[];
  urls: string[];
  address: string;
  note: string;
};

export type ParsedEmail = {
  kind: 'email';
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  body: string;
};

export type ParsedSms = {
  kind: 'sms';
  recipients: string[];
  body: string;
};

export type ParsedPhone = {
  kind: 'phone';
  number: string;
};

export type ParsedGeo = {
  kind: 'geo';
  latitude: number;
  longitude: number;
  altitude: number | null;
  query: string;
};

export type ParsedEvent = {
  kind: 'event';
  summary: string;
  location: string;
  start: string;
  end: string;
  description: string;
  organizer: string;
  uid: string;
};

export type GtinBreakdownRow = {
  position: number;
  digit: number;
  weight: 1 | 3;
  product: number;
};

export type ParsedGtin = {
  kind: 'gs1_gtin';
  standard: 'EAN-13' | 'EAN-8' | 'UPC-A';
  digits: string;
  prefix: string;
  payloadDigits: string;
  expectedCheckDigit: number;
  actualCheckDigit: number;
  valid: boolean;
  weightedSum: number;
  breakdown: GtinBreakdownRow[];
  upcEquivalent: string;
  regionCode: Gs1RegionCode;
};

export type ParsedText = {
  kind: 'text';
  text: string;
  lineCount: number;
  charCount: number;
};

export type ParsedPayload =
  | ParsedUrl
  | ParsedWifi
  | ParsedVCard
  | ParsedEmail
  | ParsedSms
  | ParsedPhone
  | ParsedGeo
  | ParsedEvent
  | ParsedGtin
  | ParsedText;

export type ParseErrorCode = 'empty-payload' | 'payload-too-long';

export type ParsedResult = {
  ok: true;
  raw: string;
  trimmed: string;
  byteLength: number;
  format: BarcodeFormat;
  inferredFormat: boolean;
  parsed: ParsedPayload;
  flags: RiskFlag[];
  fieldCount: number;
};

export type ParseErrorResult = {
  ok: false;
  error: ParseErrorCode;
};

export type ScanEntry = {
  id: string;
  timestamp: number;
  source: ScanSource;
  format: BarcodeFormat;
  raw: string;
  kind: PayloadKind;
  summary: string;
  checkDigitValid: boolean | null;
  flags: RiskFlag[];
  parsed: ParsedPayload;
  byteLength: number;
};

export type ImageValidationError = 'empty-file' | 'unsupported-image' | 'image-too-large';

export type ImageValidationResult = { ok: true } | { ok: false; error: ImageValidationError };

export type DemoScanPreset = {
  id: string;
  format: BarcodeFormat;
  raw: string;
};

export const DEMO_SCAN_PRESETS: readonly DemoScanPreset[] = [
  {
    id: 'url',
    format: 'qr_code',
    raw: 'https://runlumi.app/webapps/?ref=poster&campaign=spring-2026',
  },
  {
    id: 'wifi',
    format: 'qr_code',
    raw: 'WIFI:T:WPA;S:Studio_Cafe\\;North;P:WarmBrew\\:2026!;H:false;;',
  },
  {
    id: 'vcard',
    format: 'qr_code',
    raw: [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'FN:Minh Tran',
      'ORG:RunLumi Labs',
      'TITLE:Hardware Engineer',
      'TEL;TYPE=CELL:+84901234567',
      'EMAIL:minh.tran@runlumi.test',
      'URL:https://runlumi.app',
      'END:VCARD',
    ].join('\n'),
  },
  {
    id: 'email',
    format: 'qr_code',
    raw: 'mailto:support@runlumi.test?subject=Scanner%20Feedback&body=Hello%20team',
  },
  {
    id: 'geo',
    format: 'qr_code',
    raw: 'geo:21.028511,105.804817?q=Hanoi',
  },
  {
    id: 'ean13',
    format: 'ean_13',
    raw: '9780306406157',
  },
  {
    id: 'code128',
    format: 'code_128',
    raw: 'LUM-2026-0493-A',
  },
];

const utf8Encoder = new TextEncoder();

export function utf8ByteLength(text: string): number {
  return utf8Encoder.encode(text).length;
}

export function normalizeBarcodeFormat(value?: string): BarcodeFormat | null {
  if (!value) return null;
  const cleaned = value.trim().toLowerCase().replaceAll('-', '_');
  if (!cleaned || cleaned === 'auto') return null;
  for (const fmt of BARCODE_FORMATS) {
    if (fmt === cleaned) return fmt;
  }
  return null;
}

export function validateImageFile(file: {
  type: string;
  size: number;
  name?: string;
}): ImageValidationResult {
  if (file.size <= 0) {
    return { ok: false, error: 'empty-file' };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, error: 'image-too-large' };
  }
  const mime = file.type.trim().toLowerCase();
  if ((SUPPORTED_IMAGE_MIME_TYPES as readonly string[]).includes(mime)) {
    return { ok: true };
  }
  if (!mime && file.name) {
    const lowerName = file.name.trim().toLowerCase();
    if (SUPPORTED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
      return { ok: true };
    }
  }
  return { ok: false, error: 'unsupported-image' };
}

/**
 * Unescapes standard ZXing / Wi-Fi QR backslash escapes (\;, \:, \\, \,, \").
 */
export function unescapeWifiField(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (ch === '\\' && i + 1 < value.length) {
      const next = value[i + 1];
      if (next === '\\' || next === ';' || next === ':' || next === ',' || next === '"') {
        out += next;
        i++;
        continue;
      }
    }
    out += ch;
  }
  return out;
}

function splitWifiFields(body: string): string[] {
  const fields: string[] = [];
  let current = '';
  let escaped = false;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (escaped) {
      current += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      current += ch;
      escaped = true;
      continue;
    }
    if (ch === ';') {
      if (current.length > 0) {
        fields.push(current);
      }
      current = '';
      continue;
    }
    current += ch;
  }
  if (current.length > 0) {
    fields.push(current);
  }
  return fields;
}

export function parseWifiUri(raw: string): ParsedWifi | null {
  if (!/^WIFI:/i.test(raw)) return null;
  const body = raw.slice(5);
  const fields = splitWifiFields(body);
  let auth = 'nopass';
  let ssid = '';
  let password = '';
  let hidden = false;
  let identity = '';
  let phase2 = '';
  let sawKnownField = false;

  for (const field of fields) {
    const colonIdx = field.indexOf(':');
    if (colonIdx === -1) continue;
    const key = field.slice(0, colonIdx).toUpperCase();
    const rawVal = field.slice(colonIdx + 1);
    const val = unescapeWifiField(rawVal);

    if (key === 'T') {
      auth = val || 'nopass';
      sawKnownField = true;
    } else if (key === 'S') {
      ssid = val;
      sawKnownField = true;
    } else if (key === 'P') {
      password = val;
      sawKnownField = true;
    } else if (key === 'H') {
      hidden = val.trim().toLowerCase() === 'true';
      sawKnownField = true;
    } else if (key === 'I') {
      identity = val;
      sawKnownField = true;
    } else if (key === 'PH2') {
      phase2 = val;
      sawKnownField = true;
    }
  }

  if (!sawKnownField) return null;
  return {
    kind: 'wifi',
    auth,
    ssid,
    password,
    hidden,
    identity,
    phase2,
  };
}

function unescapeVCardValue(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (ch === '\\' && i + 1 < value.length) {
      const next = value[i + 1];
      if (next === 'n' || next === 'N') {
        out += '\n';
        i++;
        continue;
      }
      if (next === ',' || next === ';' || next === '\\') {
        out += next;
        i++;
        continue;
      }
    }
    out += ch;
  }
  return out;
}

function unfoldContentLines(raw: string): string[] {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = normalized.split('\n');
  const unfolded: string[] = [];
  for (const line of rawLines) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && unfolded.length > 0) {
      unfolded[unfolded.length - 1] += line.slice(1);
    } else if (line.trim().length > 0) {
      unfolded.push(line);
    }
  }
  return unfolded;
}

export function parseVCard(raw: string): ParsedVCard | null {
  if (!/^BEGIN:VCARD\b/i.test(raw.trim())) return null;
  const lines = unfoldContentLines(raw);
  let version = '';
  let fullName = '';
  let structuredName = '';
  let org = '';
  let title = '';
  const phones: string[] = [];
  const emails: string[] = [];
  const urls: string[] = [];
  let address = '';
  let note = '';

  for (const line of lines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const rawKey = line.slice(0, colonIdx);
    const key = rawKey.split(';')[0].trim().toUpperCase();
    const val = line.slice(colonIdx + 1).trim();

    if (key === 'VERSION') {
      version = val;
    } else if (key === 'FN') {
      fullName = unescapeVCardValue(val);
    } else if (key === 'N') {
      const parts: string[] = val
        .split(';')
        .map((p) => unescapeVCardValue(p.trim()))
        .filter((p) => p.length > 0);
      structuredName = parts.reverse().join(' ');
    } else if (key === 'ORG') {
      org = unescapeVCardValue(val.replaceAll(';', ' · ')).trim();
    } else if (key === 'TITLE') {
      title = unescapeVCardValue(val);
    } else if (key === 'TEL') {
      if (val) phones.push(unescapeVCardValue(val));
    } else if (key === 'EMAIL') {
      if (val) emails.push(unescapeVCardValue(val));
    } else if (key === 'URL') {
      if (val) urls.push(unescapeVCardValue(val));
    } else if (key === 'ADR') {
      const adrParts: string[] = val
        .split(';')
        .map((p) => unescapeVCardValue(p.trim()))
        .filter((p) => p.length > 0);
      address = adrParts.join(', ');
    } else if (key === 'NOTE') {
      note = unescapeVCardValue(val);
    }
  }

  return {
    kind: 'vcard',
    version,
    fullName: fullName || structuredName,
    org,
    title,
    phones,
    emails,
    urls,
    address,
    note,
  };
}

function formatIcalTimestamp(value: string): string {
  const cleaned = value.trim();
  const dateTimeMatch = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/i.exec(cleaned);
  if (dateTimeMatch) {
    const [, y, m, d, hh, mm, ss, z] = dateTimeMatch;
    return `${y}-${m}-${d} ${hh}:${mm}:${ss}${z ? ' UTC' : ''}`;
  }
  const dateMatch = /^(\d{4})(\d{2})(\d{2})$/.exec(cleaned);
  if (dateMatch) {
    const [, y, m, d] = dateMatch;
    return `${y}-${m}-${d}`;
  }
  return cleaned;
}

export function parseVEvent(raw: string): ParsedEvent | null {
  const trimmed = raw.trim();
  if (!/BEGIN:VEVENT\b/i.test(trimmed)) return null;
  const lines = unfoldContentLines(trimmed);
  let insideEvent = false;
  let summary = '';
  let location = '';
  let start = '';
  let end = '';
  let description = '';
  let organizer = '';
  let uid = '';

  for (const line of lines) {
    const upper = line.trim().toUpperCase();
    if (upper === 'BEGIN:VEVENT') {
      insideEvent = true;
      continue;
    }
    if (upper === 'END:VEVENT') {
      break;
    }
    if (!insideEvent) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).split(';')[0].trim().toUpperCase();
    const val = line.slice(colonIdx + 1).trim();

    if (key === 'SUMMARY') {
      summary = unescapeVCardValue(val);
    } else if (key === 'LOCATION') {
      location = unescapeVCardValue(val);
    } else if (key === 'DTSTART') {
      start = formatIcalTimestamp(val);
    } else if (key === 'DTEND') {
      end = formatIcalTimestamp(val);
    } else if (key === 'DESCRIPTION') {
      description = unescapeVCardValue(val);
    } else if (key === 'ORGANIZER') {
      organizer = unescapeVCardValue(val.replace(/^mailto:/i, ''));
    } else if (key === 'UID') {
      uid = val;
    }
  }

  return {
    kind: 'event',
    summary,
    location,
    start,
    end,
    description,
    organizer,
    uid,
  };
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function parseMailto(raw: string): ParsedEmail | null {
  if (!/^mailto:/i.test(raw)) return null;
  const rest = raw.slice(7);
  const qIdx = rest.indexOf('?');
  const toPart = qIdx === -1 ? rest : rest.slice(0, qIdx);
  const queryPart = qIdx === -1 ? '' : rest.slice(qIdx + 1);
  const to: string[] = toPart
    .split(',')
    .map((s) => safeDecode(s.trim()))
    .filter((s) => s.length > 0);
  const cc: string[] = [];
  const bcc: string[] = [];
  let subject = '';
  let body = '';

  if (queryPart) {
    const params = new URLSearchParams(queryPart);
    for (const [k, v] of params.entries()) {
      const key = k.toLowerCase();
      if (key === 'subject') subject = v;
      else if (key === 'body') body = v;
      else if (key === 'cc') {
        cc.push(...v.split(',').map((s) => s.trim()).filter((s) => s.length > 0));
      } else if (key === 'bcc') {
        bcc.push(...v.split(',').map((s) => s.trim()).filter((s) => s.length > 0));
      } else if (key === 'to') {
        to.push(...v.split(',').map((s) => s.trim()).filter((s) => s.length > 0));
      }
    }
  }

  if (to.length === 0 && !subject && !body) return null;
  return { kind: 'email', to, cc, bcc, subject, body };
}

export function parseSmsUri(raw: string): ParsedSms | null {
  const match = /^(smsto|sms):(.*)$/i.exec(raw);
  if (!match) return null;
  const scheme = match[1].toLowerCase();
  const rest = match[2];
  let recipientPart = rest;
  let body = '';

  if (scheme === 'smsto') {
    const colonIdx = rest.indexOf(':');
    if (colonIdx !== -1) {
      recipientPart = rest.slice(0, colonIdx);
      body = rest.slice(colonIdx + 1);
    }
  } else {
    const qIdx = rest.indexOf('?');
    if (qIdx !== -1) {
      recipientPart = rest.slice(0, qIdx);
      const params = new URLSearchParams(rest.slice(qIdx + 1));
      body = params.get('body') ?? '';
    } else {
      const colonIdx = rest.indexOf(':');
      if (colonIdx !== -1) {
        recipientPart = rest.slice(0, colonIdx);
        body = rest.slice(colonIdx + 1);
      }
    }
  }

  const recipients: string[] = recipientPart
    .split(',')
    .map((s) => safeDecode(s.trim()))
    .filter((s) => s.length > 0);
  if (recipients.length === 0 && !body) return null;
  return { kind: 'sms', recipients, body };
}

export function parseTelUri(raw: string): ParsedPhone | null {
  if (!/^tel:/i.test(raw)) return null;
  const number = safeDecode(raw.slice(4).trim());
  if (!number) return null;
  return { kind: 'phone', number };
}

export function parseGeoUri(raw: string): ParsedGeo | null {
  if (!/^geo:/i.test(raw)) return null;
  const rest = raw.slice(4);
  const qIdx = rest.indexOf('?');
  const coordsPart = (qIdx === -1 ? rest : rest.slice(0, qIdx)).split(';')[0];
  const queryPart = qIdx === -1 ? '' : rest.slice(qIdx + 1);
  const parts = coordsPart.split(',').map((p) => p.trim());
  if (parts.length < 2) return null;

  const lat = Number(parts[0]);
  const lon = Number(parts[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;

  let altitude: number | null = null;
  if (parts.length >= 3 && parts[2].length > 0) {
    const parsedAlt = Number(parts[2]);
    if (Number.isFinite(parsedAlt)) altitude = parsedAlt;
  }

  let query = '';
  if (queryPart) {
    const params = new URLSearchParams(queryPart);
    query = params.get('q') ?? '';
  }

  return { kind: 'geo', latitude: lat, longitude: lon, altitude, query };
}

export function parseHttpUrl(raw: string): ParsedUrl | null {
  if (!/^https?:\/\//i.test(raw)) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const params: Array<{ key: string; value: string }> = [];
    for (const [key, value] of parsed.searchParams.entries()) {
      params.push({ key, value });
    }
    return {
      kind: 'url',
      protocol: parsed.protocol.replace(':', ''),
      host: parsed.host,
      hostname: parsed.hostname,
      port: parsed.port,
      pathname: parsed.pathname,
      search: parsed.search,
      hash: parsed.hash,
      params,
      isHttps: parsed.protocol === 'https:',
    };
  } catch {
    return null;
  }
}

/**
 * Computes exact GS1 modulo-10 check digit for EAN-8 (7 body digits),
 * UPC-A (11 body digits), or EAN-13 (12 body digits).
 * Weights alternate 3, 1, 3, 1 starting from the rightmost body digit.
 */
export function computeGs1CheckDigit(bodyDigits: string): number {
  if (!/^\d+$/.test(bodyDigits)) {
    throw new Error('GS1 body digits must contain only ASCII digits 0-9');
  }
  const products: number[] = [];
  for (let i = 0; i < bodyDigits.length; i++) {
    const digit = Number(bodyDigits[bodyDigits.length - 1 - i]);
    const weight = i % 2 === 0 ? 3 : 1;
    products.push(digit * weight);
  }
  const sum = products.reduce((acc, n) => acc + n, 0);
  return (10 - (sum % 10)) % 10;
}

export function classifyGs1Region(prefix3: string): Gs1RegionCode {
  const num = Number(prefix3);
  if (!Number.isFinite(num)) return 'other';
  if (num === 978 || num === 979) return 'isbn';
  if (num === 977) return 'issn';
  if (num >= 0 && num <= 19) return 'us_ca';
  if (num >= 20 && num <= 29) return 'in_store';
  if (num >= 300 && num <= 379) return 'fr';
  if (num >= 400 && num <= 440) return 'de';
  if ((num >= 450 && num <= 459) || (num >= 490 && num <= 499)) return 'jp';
  if (num >= 500 && num <= 509) return 'uk';
  if (num >= 690 && num <= 699) return 'cn';
  if (num === 880) return 'kr';
  if (num === 893) return 'vn';
  if (num >= 930 && num <= 939) return 'au';
  return 'other';
}

export function validateGtin(raw: string): ParsedGtin | null {
  const digits = raw.trim();
  if (!/^\d+$/.test(digits)) return null;
  let standard: 'EAN-13' | 'EAN-8' | 'UPC-A';
  if (digits.length === 13) standard = 'EAN-13';
  else if (digits.length === 12) standard = 'UPC-A';
  else if (digits.length === 8) standard = 'EAN-8';
  else return null;

  const payloadDigits = digits.slice(0, -1);
  const actualCheckDigit = Number(digits[digits.length - 1]);
  const expectedCheckDigit = computeGs1CheckDigit(payloadDigits);

  const breakdown: GtinBreakdownRow[] = [];
  for (let i = 0; i < payloadDigits.length; i++) {
    const distanceFromRight = payloadDigits.length - 1 - i;
    const weight: 1 | 3 = distanceFromRight % 2 === 0 ? 3 : 1;
    const digit = Number(payloadDigits[i]);
    breakdown.push({
      position: i + 1,
      digit,
      weight,
      product: digit * weight,
    });
  }
  const products: number[] = breakdown.map((row) => row.product);
  const weightedSum = products.reduce((acc, n) => acc + n, 0);

  const prefix = digits.slice(0, 3);
  const upcEquivalent = standard === 'EAN-13' && digits.startsWith('0') ? digits.slice(1) : '';
  const regionCode: Gs1RegionCode =
    standard === 'UPC-A' ? 'us_ca' : standard === 'EAN-13' ? classifyGs1Region(prefix) : 'other';

  return {
    kind: 'gs1_gtin',
    standard,
    digits,
    prefix,
    payloadDigits,
    expectedCheckDigit,
    actualCheckDigit,
    valid: expectedCheckDigit === actualCheckDigit,
    weightedSum,
    breakdown,
    upcEquivalent,
    regionCode,
  };
}

function hasControlChars(raw: string): boolean {
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if ((code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function isIpHostname(hostname: string): boolean {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) return true;
  if (hostname.startsWith('[') && hostname.endsWith(']')) return true;
  return false;
}

function countFields(parsed: ParsedPayload): number {
  switch (parsed.kind) {
    case 'url':
      return 3 + parsed.params.length + (parsed.hash ? 1 : 0);
    case 'wifi':
      return [parsed.ssid, parsed.auth, parsed.password, parsed.identity, parsed.phase2].filter(
        Boolean,
      ).length + 1;
    case 'vcard':
      return (
        [parsed.fullName, parsed.org, parsed.title, parsed.address, parsed.note].filter(Boolean)
          .length +
        parsed.phones.length +
        parsed.emails.length +
        parsed.urls.length
      );
    case 'email':
      return (
        parsed.to.length +
        parsed.cc.length +
        parsed.bcc.length +
        (parsed.subject ? 1 : 0) +
        (parsed.body ? 1 : 0)
      );
    case 'sms':
      return parsed.recipients.length + (parsed.body ? 1 : 0);
    case 'phone':
      return 1;
    case 'geo':
      return 2 + (parsed.altitude !== null ? 1 : 0) + (parsed.query ? 1 : 0);
    case 'event':
      return [
        parsed.summary,
        parsed.start,
        parsed.end,
        parsed.location,
        parsed.organizer,
        parsed.description,
        parsed.uid,
      ].filter(Boolean).length;
    case 'gs1_gtin':
      return 4;
    case 'text':
      return 2;
  }
}

function inferFormatFromParsed(parsed: ParsedPayload): BarcodeFormat {
  if (parsed.kind === 'gs1_gtin') {
    if (parsed.standard === 'EAN-13') return 'ean_13';
    if (parsed.standard === 'EAN-8') return 'ean_8';
    return 'upc_a';
  }
  if (
    parsed.kind === 'url' ||
    parsed.kind === 'wifi' ||
    parsed.kind === 'vcard' ||
    parsed.kind === 'email' ||
    parsed.kind === 'sms' ||
    parsed.kind === 'phone' ||
    parsed.kind === 'geo' ||
    parsed.kind === 'event'
  ) {
    return 'qr_code';
  }
  if (/^[A-Za-z0-9\-_./+$%\s]{4,48}$/.test(parsed.text) && !parsed.text.includes('\n')) {
    return 'code_128';
  }
  return 'qr_code';
}

function collectRiskFlags(raw: string, parsed: ParsedPayload): RiskFlag[] {
  const flags: RiskFlag[] = [];
  if (hasControlChars(raw)) {
    flags.push('control_chars');
  }
  if (parsed.kind === 'url') {
    if (!parsed.isHttps) flags.push('insecure_http');
    try {
      const u = new URL(raw.trim());
      if (u.username || u.password) flags.push('user_info_in_url');
    } catch {
      // already validated in parseHttpUrl
    }
    if (isIpHostname(parsed.hostname)) flags.push('ip_host_url');
    if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
      flags.push('non_standard_port');
    }
    if (parsed.hostname.toLowerCase().includes('xn--')) {
      flags.push('punycode_host');
    }
  } else if (parsed.kind === 'wifi') {
    const authLower = parsed.auth.trim().toLowerCase();
    if (!authLower || authLower === 'nopass' || authLower === 'none' || authLower === 'open') {
      flags.push('open_wifi');
    }
  } else if (parsed.kind === 'gs1_gtin') {
    if (!parsed.valid) {
      flags.push('invalid_check_digit');
    }
  }
  return flags;
}

export function buildScanSummary(parsed: ParsedPayload): string {
  switch (parsed.kind) {
    case 'url': {
      const pathPart = parsed.pathname === '/' ? '' : parsed.pathname;
      const combined = parsed.host + pathPart;
      return combined.length > 72 ? combined.slice(0, 69) + '...' : combined;
    }
    case 'wifi':
      return `${parsed.ssid || '(empty)'} (${parsed.auth})`;
    case 'vcard':
      return parsed.fullName || parsed.org || parsed.emails[0] || parsed.phones[0] || 'vCard';
    case 'email':
      return parsed.to.join(', ') || parsed.subject || 'mailto:';
    case 'sms':
      return parsed.recipients.join(', ') || 'sms:';
    case 'phone':
      return parsed.number;
    case 'geo':
      return `${parsed.latitude.toFixed(5)}, ${parsed.longitude.toFixed(5)}${parsed.query ? ' · ' + parsed.query : ''}`;
    case 'event':
      return parsed.summary || parsed.start || 'VEVENT';
    case 'gs1_gtin':
      return `${parsed.standard}: ${parsed.digits}`;
    case 'text': {
      const singleLine = parsed.text.replace(/\s+/g, ' ').trim();
      return singleLine.length > 72 ? singleLine.slice(0, 69) + '...' : singleLine;
    }
  }
}

export function parseBarcodePayload(
  raw: string,
  formatHint?: string,
): ParsedResult | ParseErrorResult {
  if (raw.trim().length === 0) {
    return { ok: false, error: 'empty-payload' };
  }
  if (raw.length > MAX_PAYLOAD_LENGTH) {
    return { ok: false, error: 'payload-too-long' };
  }

  const trimmed = raw.trim();
  const byteLength = utf8ByteLength(raw);

  const parsed: ParsedPayload =
    parseWifiUri(trimmed) ??
    parseVCard(trimmed) ??
    parseVEvent(trimmed) ??
    parseHttpUrl(trimmed) ??
    parseMailto(trimmed) ??
    parseSmsUri(trimmed) ??
    parseTelUri(trimmed) ??
    parseGeoUri(trimmed) ??
    validateGtin(trimmed) ?? {
      kind: 'text',
      text: raw,
      lineCount: raw.replace(/\r\n/g, '\n').split('\n').length,
      charCount: raw.length,
    };

  const normalizedHint = normalizeBarcodeFormat(formatHint);
  const format = normalizedHint ?? inferFormatFromParsed(parsed);
  const inferredFormat = normalizedHint === null;
  const flags = collectRiskFlags(raw, parsed);

  return {
    ok: true,
    raw,
    trimmed,
    byteLength,
    format,
    inferredFormat,
    parsed,
    flags,
    fieldCount: countFields(parsed),
  };
}

export function createScanEntry(
  result: ParsedResult,
  source: ScanSource,
  id: string,
  timestamp = Date.now(),
): ScanEntry {
  return {
    id,
    timestamp,
    source,
    format: result.format,
    raw: result.raw,
    kind: result.parsed.kind,
    summary: buildScanSummary(result.parsed),
    checkDigitValid: result.parsed.kind === 'gs1_gtin' ? result.parsed.valid : null,
    flags: result.flags,
    parsed: result.parsed,
    byteLength: result.byteLength,
  };
}

export function dedupeAndAppendScan(
  history: readonly ScanEntry[],
  next: ScanEntry,
  dedupe: boolean,
  maxItems = MAX_HISTORY_ITEMS,
): { items: ScanEntry[]; duplicate: boolean } {
  if (dedupe) {
    const exists = history.some((entry) => entry.raw === next.raw && entry.format === next.format);
    if (exists) {
      return { items: [...history], duplicate: true };
    }
  }
  const combined = [next, ...history];
  return {
    items: combined.length > maxItems ? combined.slice(0, maxItems) : combined,
    duplicate: false,
  };
}

export function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return '"' + value.replaceAll('"', '""') + '"';
  }
  return value;
}

export function exportHistoryCsv(entries: readonly ScanEntry[]): string {
  const header = ['timestamp', 'source', 'format', 'kind', 'check_digit', 'flags', 'summary', 'raw']
    .join(',');
  const rows = entries.map((entry) =>
    [
      new Date(entry.timestamp).toISOString(),
      entry.source,
      entry.format,
      entry.kind,
      entry.checkDigitValid === null ? '' : entry.checkDigitValid ? 'valid' : 'invalid',
      entry.flags.join('|'),
      entry.summary,
      entry.raw,
    ]
      .map(csvEscape)
      .join(','),
  );
  return [header, ...rows].join('\n');
}

export function exportHistoryJson(entries: readonly ScanEntry[], exportedAt?: string): string {
  return JSON.stringify(
    {
      exportedAt: exportedAt ?? new Date().toISOString(),
      count: entries.length,
      scans: entries.map((entry) => ({
        id: entry.id,
        timestamp: new Date(entry.timestamp).toISOString(),
        source: entry.source,
        format: entry.format,
        kind: entry.kind,
        checkDigitValid: entry.checkDigitValid,
        flags: entry.flags,
        summary: entry.summary,
        byteLength: entry.byteLength,
        raw: entry.raw,
        parsed: entry.parsed,
      })),
    },
    null,
    2,
  );
}

export function buildHistoryText(entries: readonly ScanEntry[]): string {
  return entries
    .map(
      (entry) =>
        `[${new Date(entry.timestamp).toISOString()}] (${entry.format} / ${entry.kind}) ${entry.raw}`,
    )
    .join('\n');
}
