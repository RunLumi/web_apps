// Pure TypeScript vCard 3.0 / 4.0 Builder, Capacity Analyzer & Card SVG Renderer
// Zero React, DOM, fetch, or storage dependencies.

import {
  DEFAULT_QUIET_ZONE,
  ECC_LEVELS,
  encodeQr,
  encodeUtf8Bytes,
  getMaxByteCapacity,
  selectVersion,
  type ErrorCorrectionLevel,
  type QrMatrix,
} from './qr.ts';

export type VCardVersion = '3.0' | '4.0';

export type CardTemplateId = 'minimal' | 'obsidian' | 'ocean' | 'sand' | 'emerald';

export type ExportTarget = 'card' | 'qr';

export type VCardContactInput = {
  version: VCardVersion;
  foldLines: boolean;
  prefix: string;
  firstName: string;
  lastName: string;
  suffix: string;
  displayName: string;
  org: string;
  title: string;
  phoneMobile: string;
  phoneWork: string;
  phoneHome: string;
  emailWork: string;
  emailPersonal: string;
  website: string;
  street: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  birthday: string;
  linkedin: string;
  github: string;
  xHandle: string;
  note: string;
  ecc: ErrorCorrectionLevel;
};

export type VCardCardDesign = {
  template: CardTemplateId;
  accentColor: string;
  roundedModules: boolean;
  showCompany: boolean;
  showPhone: boolean;
  showEmail: boolean;
  showWebsite: boolean;
  showLocation: boolean;
};

export type CardTemplatePalette = {
  id: CardTemplateId;
  bg: string;
  surface: string;
  border: string;
  divider: string;
  text: string;
  muted: string;
  qrPanelBg: string;
  qrFg: string;
  defaultAccent: string;
  darkSurface: boolean;
};

export type VCardValidationErrorCode =
  | 'empty-name'
  | 'invalid-email-work'
  | 'invalid-email-personal'
  | 'invalid-url'
  | 'invalid-phone-mobile'
  | 'invalid-phone-work'
  | 'invalid-phone-home'
  | 'invalid-birthday'
  | 'payload-too-long';

export type VCardWarningCode =
  | 'dense-payload'
  | 'suggest-lower-ecc'
  | 'vcard4-compat'
  | 'no-contact-method';

export type VCardCardLabels = {
  scanLabel: string;
  phoneLabel: string;
  emailLabel: string;
  websiteLabel: string;
  cardAria: string;
  socialLinkedIn: string;
  socialGitHub: string;
  socialX: string;
};

export type VCardEvaluation = {
  valid: boolean;
  vcard: string;
  fullName: string;
  initials: string;
  byteLength: number;
  maxBytes: number;
  matrix: QrMatrix | null;
  errors: VCardValidationErrorCode[];
  warnings: VCardWarningCode[];
  suggestedEcc: ErrorCorrectionLevel | null;
  suggestedVersion: number | null;
};

export const VCARD_VERSIONS: readonly VCardVersion[] = ['3.0', '4.0'];

export const CARD_TEMPLATE_IDS: readonly CardTemplateId[] = [
  'minimal',
  'obsidian',
  'ocean',
  'sand',
  'emerald',
];

export const DEFAULT_CARD_WIDTH = 640;
export const DEFAULT_CARD_HEIGHT = 380;

export const DEFAULT_ACCENT_SWATCHES: readonly string[] = [
  '#0f766e',
  '#2563eb',
  '#111827',
  '#b45309',
  '#047857',
  '#be123c',
  '#4f46e5',
];

export const TEMPLATE_PALETTES: Record<CardTemplateId, CardTemplatePalette> = {
  minimal: {
    id: 'minimal',
    bg: '#ffffff',
    surface: '#f8fafc',
    border: '#cbd5e1',
    divider: '#e2e8f0',
    text: '#0f172a',
    muted: '#475569',
    qrPanelBg: '#ffffff',
    qrFg: '#0f172a',
    defaultAccent: '#0f766e',
    darkSurface: false,
  },
  obsidian: {
    id: 'obsidian',
    bg: '#0f172a',
    surface: '#1e293b',
    border: '#334155',
    divider: '#334155',
    text: '#f8fafc',
    muted: '#94a3b8',
    qrPanelBg: '#ffffff',
    qrFg: '#0f172a',
    defaultAccent: '#38bdf8',
    darkSurface: true,
  },
  ocean: {
    id: 'ocean',
    bg: '#102a43',
    surface: '#1d3e5e',
    border: '#2d5377',
    divider: '#335c81',
    text: '#f0f4f8',
    muted: '#bcccdc',
    qrPanelBg: '#ffffff',
    qrFg: '#102a43',
    defaultAccent: '#2cb1bc',
    darkSurface: true,
  },
  sand: {
    id: 'sand',
    bg: '#faf6ef',
    surface: '#f2eadc',
    border: '#dfd3be',
    divider: '#e3d7c3',
    text: '#2d241b',
    muted: '#6f5e4d',
    qrPanelBg: '#ffffff',
    qrFg: '#2d241b',
    defaultAccent: '#b45309',
    darkSurface: false,
  },
  emerald: {
    id: 'emerald',
    bg: '#062c22',
    surface: '#0c3f31',
    border: '#195a47',
    divider: '#1e6b54',
    text: '#ecfdf5',
    muted: '#a7f3d0',
    qrPanelBg: '#ffffff',
    qrFg: '#062c22',
    defaultAccent: '#34d399',
    darkSurface: true,
  },
};

export const DEFAULT_VCARD_INPUT: VCardContactInput = {
  version: '3.0',
  foldLines: true,
  prefix: '',
  firstName: 'Maya',
  lastName: 'Lin',
  suffix: '',
  displayName: '',
  org: 'Northline Studio',
  title: 'Product Designer',
  phoneMobile: '+1-415-555-0194',
  phoneWork: '',
  phoneHome: '',
  emailWork: 'maya@northline.studio',
  emailPersonal: '',
  website: 'https://northline.studio',
  street: '410 Market St',
  city: 'San Francisco',
  region: 'CA',
  postalCode: '94105',
  country: 'USA',
  birthday: '',
  linkedin: 'mayalin-studio',
  github: '',
  xHandle: '',
  note: 'Design reviews.',
  ecc: 'M',
};

export const DEFAULT_CARD_DESIGN: VCardCardDesign = {
  template: 'minimal',
  accentColor: TEMPLATE_PALETTES.minimal.defaultAccent,
  roundedModules: true,
  showCompany: true,
  showPhone: true,
  showEmail: true,
  showWebsite: true,
  showLocation: true,
};

const BASIC_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_ALLOWED_RE = /^\+?[\d\s().-]{3,28}$/;
const BDAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

export function normalizeHexColor(value: string, fallback: string): string {
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

export function escapeVCardValue(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeFilenameSegment(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  return cleaned || 'contact';
}

export function foldVCardLine(line: string, maxOctets = 75): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= maxOctets) {
    return line;
  }

  const out: string[] = [];
  let current = '';
  let currentBytes = 0;
  let limit = maxOctets;

  for (const ch of line) {
    const chBytes = encoder.encode(ch).length;
    if (currentBytes > 0 && currentBytes + chBytes > limit) {
      out.push(current);
      current = ch;
      currentBytes = chBytes;
      // Continuation lines start with a single leading space (1 octet)
      limit = maxOctets - 1;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current) {
    out.push(current);
  }
  return out.join('\r\n ');
}

export function resolveFullName(input: VCardContactInput): string {
  const custom = input.displayName.trim();
  if (custom) return custom;
  return [input.prefix, input.firstName, input.lastName, input.suffix]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ');
}

export function extractInitials(fullName: string): string {
  const tokens = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return 'VC';
  if (tokens.length === 1) {
    return [...tokens[0]].slice(0, 2).join('').toUpperCase();
  }
  const first = [...tokens[0]][0] ?? '';
  const last = [...tokens[tokens.length - 1]][0] ?? '';
  return (first + last).toUpperCase();
}

export function isValidPhone(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (!PHONE_ALLOWED_RE.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 3 && digits.length <= 20;
}

export function normalizeTelUri(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith('+');
  const compact = trimmed.replace(/[^\d-]/g, '');
  return `tel:${hasPlus ? '+' : ''}${compact}`;
}

export function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function isValidBirthday(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  const match = BDAY_RE.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

export function formatLocationSummary(input: VCardContactInput): string {
  return [input.city, input.region, input.country]
    .map((p) => p.trim())
    .filter(Boolean)
    .join(', ');
}

export function normalizeSocialHandle(value: string, prefixUrl: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${prefixUrl}${trimmed.replace(/^@/, '')}`;
}

export function buildVCardString(
  input: VCardContactInput,
  socialLabels: { linkedin?: string; github?: string; x?: string } = {},
): string {
  const fullName = resolveFullName(input);
  const v = input.version;
  const lines: string[] = ['BEGIN:VCARD', `VERSION:${v}`];

  lines.push(
    `N:${escapeVCardValue(input.lastName.trim())};${escapeVCardValue(input.firstName.trim())};;${escapeVCardValue(input.prefix.trim())};${escapeVCardValue(input.suffix.trim())}`,
  );
  lines.push(`FN:${escapeVCardValue(fullName)}`);

  const org = input.org.trim();
  if (org) lines.push(`ORG:${escapeVCardValue(org)}`);

  const title = input.title.trim();
  if (title) lines.push(`TITLE:${escapeVCardValue(title)}`);

  const phones: readonly { value: string; type3: string; type4: string }[] = [
    { value: input.phoneMobile.trim(), type3: 'CELL', type4: 'cell' },
    { value: input.phoneWork.trim(), type3: 'WORK,VOICE', type4: 'work,voice' },
    { value: input.phoneHome.trim(), type3: 'HOME,VOICE', type4: 'home,voice' },
  ];
  for (const phone of phones) {
    if (!phone.value) continue;
    if (v === '4.0') {
      lines.push(`TEL;TYPE=${phone.type4};VALUE=uri:${normalizeTelUri(phone.value)}`);
    } else {
      lines.push(`TEL;TYPE=${phone.type3}:${escapeVCardValue(phone.value)}`);
    }
  }

  const emailWork = input.emailWork.trim();
  if (emailWork) {
    lines.push(
      v === '4.0'
        ? `EMAIL;TYPE=work:${escapeVCardValue(emailWork)}`
        : `EMAIL;TYPE=INTERNET,WORK:${escapeVCardValue(emailWork)}`,
    );
  }

  const emailPersonal = input.emailPersonal.trim();
  if (emailPersonal) {
    lines.push(
      v === '4.0'
        ? `EMAIL;TYPE=home:${escapeVCardValue(emailPersonal)}`
        : `EMAIL;TYPE=INTERNET,HOME:${escapeVCardValue(emailPersonal)}`,
    );
  }

  const website = input.website.trim();
  if (website) {
    lines.push(`URL:${website}`);
  }

  const street = input.street.trim();
  const city = input.city.trim();
  const region = input.region.trim();
  const postal = input.postalCode.trim();
  const country = input.country.trim();
  if (street || city || region || postal || country) {
    const adrType = v === '4.0' ? 'work' : 'WORK';
    lines.push(
      `ADR;TYPE=${adrType}:;;${escapeVCardValue(street)};${escapeVCardValue(city)};${escapeVCardValue(region)};${escapeVCardValue(postal)};${escapeVCardValue(country)}`,
    );
  }

  const bday = input.birthday.trim();
  if (bday && isValidBirthday(bday)) {
    lines.push(v === '4.0' ? `BDAY:${bday.replaceAll('-', '')}` : `BDAY:${bday}`);
  }

  const noteParts: string[] = [];
  const linkedin = normalizeSocialHandle(input.linkedin, 'https://linkedin.com/in/');
  const github = normalizeSocialHandle(input.github, 'https://github.com/');
  const xUrl = normalizeSocialHandle(input.xHandle, 'https://x.com/');
  if (linkedin) noteParts.push(`${socialLabels.linkedin ?? 'LinkedIn'}: ${linkedin}`);
  if (github) noteParts.push(`${socialLabels.github ?? 'GitHub'}: ${github}`);
  if (xUrl) noteParts.push(`${socialLabels.x ?? 'X'}: ${xUrl}`);
  if (input.note.trim()) noteParts.push(input.note.trim());
  if (noteParts.length > 0) {
    lines.push(`NOTE:${escapeVCardValue(noteParts.join('\n'))}`);
  }

  lines.push('END:VCARD');

  const finalLines = input.foldLines ? lines.map((line) => foldVCardLine(line, 75)) : lines;
  return finalLines.join('\r\n');
}

export function suggestLowerEcc(
  byteLength: number,
  currentEcc: ErrorCorrectionLevel,
): { ecc: ErrorCorrectionLevel; version: number } | null {
  const currentIdx = ECC_LEVELS.indexOf(currentEcc);
  const currentVersion = selectVersion(byteLength, currentEcc);

  for (let i = currentIdx - 1; i >= 0; i--) {
    const candidate = ECC_LEVELS[i];
    const candidateVersion = selectVersion(byteLength, candidate);
    if (candidateVersion === null) continue;
    if (currentVersion === null || candidateVersion < currentVersion) {
      return { ecc: candidate, version: candidateVersion };
    }
  }
  return null;
}

export function evaluateVCard(
  input: VCardContactInput,
  socialLabels?: { linkedin?: string; github?: string; x?: string },
): VCardEvaluation {
  const errors: VCardValidationErrorCode[] = [];
  const warnings: VCardWarningCode[] = [];
  const fullName = resolveFullName(input);
  const initials = extractInitials(fullName);

  if (!fullName) errors.push('empty-name');
  if (input.emailWork.trim() && !BASIC_EMAIL_RE.test(input.emailWork.trim())) {
    errors.push('invalid-email-work');
  }
  if (input.emailPersonal.trim() && !BASIC_EMAIL_RE.test(input.emailPersonal.trim())) {
    errors.push('invalid-email-personal');
  }
  if (!isValidHttpUrl(input.website)) {
    errors.push('invalid-url');
  }
  if (!isValidPhone(input.phoneMobile)) errors.push('invalid-phone-mobile');
  if (!isValidPhone(input.phoneWork)) errors.push('invalid-phone-work');
  if (!isValidPhone(input.phoneHome)) errors.push('invalid-phone-home');
  if (!isValidBirthday(input.birthday)) errors.push('invalid-birthday');

  const maxBytes = getMaxByteCapacity(input.ecc);

  if (input.version === '4.0') {
    warnings.push('vcard4-compat');
  }

  const hasContactMethod = Boolean(
    input.phoneMobile.trim() ||
      input.phoneWork.trim() ||
      input.phoneHome.trim() ||
      input.emailWork.trim() ||
      input.emailPersonal.trim() ||
      input.website.trim(),
  );
  if (fullName && !hasContactMethod) {
    warnings.push('no-contact-method');
  }

  if (errors.length > 0) {
    const partial = fullName ? buildVCardString(input, socialLabels) : '';
    const partialBytes = partial ? encodeUtf8Bytes(partial).length : 0;
    return {
      valid: false,
      vcard: partial,
      fullName,
      initials,
      byteLength: partialBytes,
      maxBytes,
      matrix: null,
      errors,
      warnings,
      suggestedEcc: null,
      suggestedVersion: null,
    };
  }

  const vcard = buildVCardString(input, socialLabels);
  const byteLength = encodeUtf8Bytes(vcard).length;
  const encoded = encodeQr(vcard, input.ecc);

  if (!encoded.ok) {
    errors.push('payload-too-long');
    const suggestion = suggestLowerEcc(byteLength, input.ecc);
    if (suggestion) {
      warnings.push('suggest-lower-ecc');
    }
    return {
      valid: false,
      vcard,
      fullName,
      initials,
      byteLength,
      maxBytes,
      matrix: null,
      errors,
      warnings,
      suggestedEcc: suggestion?.ecc ?? null,
      suggestedVersion: suggestion?.version ?? null,
    };
  }

  const { matrix } = encoded;
  const suggestion = suggestLowerEcc(byteLength, input.ecc);
  if (matrix.version >= 12 || matrix.utilization >= 0.8) {
    warnings.push('dense-payload');
    if (suggestion) {
      warnings.push('suggest-lower-ecc');
    }
  }

  return {
    valid: true,
    vcard,
    fullName,
    initials,
    byteLength,
    maxBytes,
    matrix,
    errors,
    warnings,
    suggestedEcc: suggestion?.ecc ?? null,
    suggestedVersion: suggestion?.version ?? null,
  };
}

export function wrapSvgText(text: string, maxChars: number, maxLines: number): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  const words = cleaned.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
      continue;
    }
    if (current.length + 1 + word.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }

  const usedCount = lines.reduce((sum, l) => sum + l.split(/\s+/).length, 0);
  const remaining = words.slice(usedCount).join(' ');
  if (remaining) {
    lines.push(
      remaining.length > maxChars
        ? `${remaining.slice(0, Math.max(1, maxChars - 1))}…`
        : remaining,
    );
  }
  return lines.slice(0, maxLines);
}

export function buildQrModulesPath(
  matrix: QrMatrix,
  originX: number,
  originY: number,
  moduleSize: number,
  rounded: boolean,
): string {
  const chunks: string[] = [];
  const fmt = (n: number): string => n.toFixed(2);
  const s = rounded ? moduleSize * 0.92 : moduleSize;
  const off = rounded ? moduleSize * 0.04 : 0;
  const r = rounded ? moduleSize * 0.24 : 0;

  for (let row = 0; row < matrix.size; row++) {
    for (let col = 0; col < matrix.size; col++) {
      if (!matrix.modules[row][col]) continue;
      const px = originX + col * moduleSize + off;
      const py = originY + row * moduleSize + off;
      if (!rounded) {
        chunks.push(`M${fmt(px)} ${fmt(py)}h${fmt(s)}v${fmt(s)}h${fmt(-s)}z`);
      } else {
        chunks.push(
          `M${fmt(px + r)} ${fmt(py)}` +
            `h${fmt(s - 2 * r)}` +
            `a${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(r)} ${fmt(r)}` +
            `v${fmt(s - 2 * r)}` +
            `a${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(-r)} ${fmt(r)}` +
            `h${fmt(-(s - 2 * r))}` +
            `a${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(-r)} ${fmt(-r)}` +
            `v${fmt(-(s - 2 * r))}` +
            `a${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(r)} ${fmt(-r)}z`,
        );
      }
    }
  }
  return chunks.join('');
}

export function getDisplayPhone(input: VCardContactInput): string {
  return input.phoneMobile.trim() || input.phoneWork.trim() || input.phoneHome.trim();
}

export function getDisplayEmail(input: VCardContactInput): string {
  return input.emailWork.trim() || input.emailPersonal.trim();
}

export function getDisplayWebsite(input: VCardContactInput): string {
  const raw = input.website.trim();
  if (!raw) return '';
  return raw.replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

export type CardInfoLine = {
  kind: 'phone' | 'email' | 'website' | 'location';
  value: string;
};

export function collectCardInfoLines(
  input: VCardContactInput,
  design: VCardCardDesign,
): CardInfoLine[] {
  const lines: CardInfoLine[] = [];
  if (design.showPhone) {
    const phone = getDisplayPhone(input);
    if (phone) lines.push({ kind: 'phone', value: phone });
  }
  if (design.showEmail) {
    const email = getDisplayEmail(input);
    if (email) lines.push({ kind: 'email', value: email });
  }
  if (design.showWebsite) {
    const web = getDisplayWebsite(input);
    if (web) lines.push({ kind: 'website', value: web });
  }
  if (design.showLocation) {
    const loc = formatLocationSummary(input);
    if (loc) lines.push({ kind: 'location', value: loc });
  }
  return lines;
}

export function buildStandaloneQrSvg(
  matrix: QrMatrix,
  design: VCardCardDesign,
  ariaLabel: string,
  pixelSize = 1024,
): string {
  const palette = TEMPLATE_PALETTES[design.template];
  const quiet = DEFAULT_QUIET_ZONE;
  const vb = matrix.size + quiet * 2;
  const fg = palette.darkSurface ? '#0f172a' : palette.qrFg;
  const path = buildQrModulesPath(matrix, quiet, quiet, 1, design.roundedModules);
  const crisp = design.roundedModules ? '' : ' shape-rendering="crispEdges"';

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pixelSize}" height="${pixelSize}" viewBox="0 0 ${vb} ${vb}" role="img" aria-label="${escapeXml(ariaLabel)}"${crisp}>`,
    `<rect width="${vb}" height="${vb}" fill="#ffffff"/>`,
    `<path d="${path}" fill="${fg}"/>`,
    '</svg>',
  ].join('');
}

export function buildContactCardSvg(params: {
  matrix: QrMatrix;
  input: VCardContactInput;
  design: VCardCardDesign;
  labels: VCardCardLabels;
}): string {
  const { matrix, input, design, labels } = params;
  const w = DEFAULT_CARD_WIDTH;
  const h = DEFAULT_CARD_HEIGHT;
  const palette = TEMPLATE_PALETTES[design.template];
  const accent = normalizeHexColor(design.accentColor, palette.defaultAccent);
  const fullName = resolveFullName(input);
  const initials = extractInitials(fullName);
  const titleText = input.title.trim();
  const orgText = input.org.trim();
  const infoLines = collectCardInfoLines(input, design);

  const pad = 34;
  const qrSize = 204;
  const qrX = w - pad - qrSize;
  const qrY = 74;
  const innerQrPad = 10;
  const quietModules = DEFAULT_QUIET_ZONE;
  const totalUnits = matrix.size + quietModules * 2;
  const moduleSize = (qrSize - innerQrPad * 2) / totalUnits;
  const qrOriginX = qrX + innerQrPad + quietModules * moduleSize;
  const qrOriginY = qrY + innerQrPad + quietModules * moduleSize;
  const qrPath = buildQrModulesPath(
    matrix,
    qrOriginX,
    qrOriginY,
    moduleSize,
    design.roundedModules,
  );

  const leftW = qrX - pad - 24;
  const nameLines = wrapSvgText(fullName, 20, 2);
  let cursorY = 66;
  const parts: string[] = [];

  parts.push('<?xml version="1.0" encoding="UTF-8"?>');
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeXml(labels.cardAria)}">`,
  );

  // Card background & border
  parts.push(
    `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="20" fill="${palette.bg}" stroke="${palette.border}" stroke-width="1.5"/>`,
  );

  // Template decorative accents
  if (design.template === 'minimal') {
    parts.push(`<rect x="0" y="0" width="10" height="${h}" rx="5" fill="${accent}"/>`);
  } else if (design.template === 'obsidian') {
    parts.push(`<rect x="1" y="1" width="${w - 2}" height="7" rx="3" fill="${accent}"/>`);
    parts.push(
      `<circle cx="${w - 110}" cy="36" r="110" fill="${accent}" fill-opacity="0.06"/>`,
    );
  } else if (design.template === 'ocean') {
    parts.push(
      `<rect x="${qrX - 18}" y="1" width="${w - qrX + 17}" height="${h - 2}" rx="18" fill="${palette.surface}"/>`,
    );
    parts.push(`<line x1="${pad}" y1="30" x2="${pad + 56}" y2="30" stroke="${accent}" stroke-width="3.5" stroke-linecap="round"/>`);
  } else if (design.template === 'sand') {
    parts.push(
      `<rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="13" fill="none" stroke="${accent}" stroke-width="1.2" stroke-opacity="0.45"/>`,
    );
  } else if (design.template === 'emerald') {
    parts.push(`<rect x="1" y="1" width="12" height="${h - 2}" rx="5" fill="${accent}"/>`);
    parts.push(
      `<line x1="${pad}" y1="${h - 30}" x2="${qrX - 24}" y2="${h - 30}" stroke="${accent}" stroke-width="1.5" stroke-opacity="0.5"/>`,
    );
  }

  // Initials monogram badge
  const badgeX = pad;
  const badgeY = cursorY - 26;
  parts.push(
    `<rect x="${badgeX}" y="${badgeY}" width="44" height="44" rx="11" fill="${accent}" fill-opacity="${palette.darkSurface ? '0.2' : '0.12'}" stroke="${accent}" stroke-opacity="0.4" stroke-width="1.2"/>`,
  );
  parts.push(
    `<text x="${badgeX + 22}" y="${badgeY + 28}" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="16" font-weight="800" fill="${accent}">${escapeXml(initials)}</text>`,
  );

  // Company kicker next to badge
  if (design.showCompany && orgText) {
    parts.push(
      `<text x="${badgeX + 56}" y="${badgeY + 27}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" letter-spacing="1.2" fill="${accent}">${escapeXml(orgText.toUpperCase().slice(0, 30))}</text>`,
    );
  }

  cursorY = 128;
  // Full Name
  for (const line of nameLines) {
    parts.push(
      `<text x="${pad}" y="${cursorY}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="30" font-weight="800" fill="${palette.text}">${escapeXml(line)}</text>`,
    );
    cursorY += 35;
  }

  // Job title
  if (design.showCompany && titleText) {
    const titleLines = wrapSvgText(titleText, 36, 1);
    for (const line of titleLines) {
      parts.push(
        `<text x="${pad}" y="${cursorY - 4}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="14.5" font-weight="500" fill="${palette.muted}">${escapeXml(line)}</text>`,
      );
      cursorY += 22;
    }
  }

  // Divider above contact rows
  const dividerY = Math.max(cursorY + 6, 198);
  if (infoLines.length > 0) {
    parts.push(
      `<line x1="${pad}" y1="${dividerY}" x2="${pad + Math.min(leftW, 330)}" y2="${dividerY}" stroke="${palette.divider}" stroke-width="1.2"/>`,
    );
  }

  // Contact detail lines
  let infoY = dividerY + 28;
  for (const item of infoLines) {
    const displayVal = item.value.length > 36 ? `${item.value.slice(0, 35)}…` : item.value;
    const isLtrData = item.kind === 'phone' || item.kind === 'email' || item.kind === 'website';
    const textStyle = isLtrData
      ? ' style="direction:ltr;font-variant-numeric:tabular-nums"'
      : '';
    parts.push(`<circle cx="${pad + 5}" cy="${infoY - 4.5}" r="3.2" fill="${accent}"/>`);
    parts.push(
      `<text x="${pad + 18}" y="${infoY}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="13" font-weight="500" fill="${palette.text}"${textStyle}>${escapeXml(displayVal)}</text>`,
    );
    infoY += 26;
  }

  // Scannable White Quiet-Zone QR Box
  parts.push(
    `<rect x="${qrX}" y="${qrY}" width="${qrSize}" height="${qrSize}" rx="16" fill="${palette.qrPanelBg}" stroke="${palette.darkSurface ? '#e2e8f0' : palette.border}" stroke-width="1.2"/>`,
  );
  parts.push(`<path d="${qrPath}" fill="${palette.qrFg}"/>`);

  // Scan caption under QR
  parts.push(
    `<text x="${qrX + qrSize / 2}" y="${qrY + qrSize + 24}" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="11.5" font-weight="700" letter-spacing="0.8" fill="${palette.muted}">${escapeXml(labels.scanLabel.toUpperCase().slice(0, 30))}</text>`,
  );

  // Subtle vCard version pill
  parts.push(
    `<text x="${qrX + qrSize / 2}" y="${qrY + qrSize + 44}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" font-size="10" font-weight="600" fill="${accent}" style="direction:ltr;font-variant-numeric:tabular-nums">vCard ${input.version} · QR V${matrix.version} (${matrix.ecc})</text>`,
  );

  parts.push('</svg>');
  return parts.join('');
}
