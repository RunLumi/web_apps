// Pure TypeScript Wi-Fi URI builder, validator, password strength analyzer,
// printable card template registry, and standalone vector SVG card generator.
// Zero React, DOM, fetch, or storage dependencies.

import {
  encodeQr,
  encodeUtf8Bytes,
  getMaxByteCapacity,
  type ErrorCorrectionLevel,
  type QrMatrix,
} from './qr.ts';

export type WifiAuth = 'WPA' | 'WEP' | 'nopass';
export type CardTemplateId = 'minimal' | 'cafe' | 'hotel' | 'dark' | 'tent';
export type PrintLayoutId = 'single' | 'half' | 'quad';
export type CardEccLevel = 'M' | 'Q' | 'H';
export type PasswordStrengthLevel = 'open' | 'weak' | 'fair' | 'good' | 'strong';

export type WifiValidationErrorCode =
  | 'empty-ssid'
  | 'empty-password'
  | 'payload-too-long';

export type WifiWarningCode =
  | 'ssid-over-32-bytes'
  | 'wpa-too-short'
  | 'wpa-too-long'
  | 'wep-invalid-length'
  | 'open-network-warning'
  | 'hidden-network-note';

export type WifiNetworkInput = {
  ssid: string;
  password: string;
  auth: WifiAuth;
  hidden: boolean;
  ecc: CardEccLevel;
};

export type WifiCardDesign = {
  template: CardTemplateId;
  layout: PrintLayoutId;
  heading: string;
  venue: string;
  footer: string;
  accentColor: string;
  showPassword: boolean;
  showSsid: boolean;
  roundedModules: boolean;
  showCutGuides: boolean;
};

export type CardLabels = {
  networkLabel: string;
  passwordLabel: string;
  openLabel: string;
  hiddenBadge: string;
  foldHereLabel: string;
  cutHereLabel: string;
  scanToJoinAria: string;
};

export type TemplatePalette = {
  id: CardTemplateId;
  bg: string;
  surface: string;
  border: string;
  text: string;
  muted: string;
  defaultAccent: string;
  qrPanelBg: string;
  qrFg: string;
  qrBg: string;
  pillBg: string;
  pillBorder: string;
  divider: string;
  darkSurface: boolean;
  isTent: boolean;
};

export const WIFI_AUTH_TYPES: readonly WifiAuth[] = ['WPA', 'WEP', 'nopass'];
export const CARD_TEMPLATE_IDS: readonly CardTemplateId[] = [
  'minimal',
  'cafe',
  'hotel',
  'dark',
  'tent',
];
export const PRINT_LAYOUT_IDS: readonly PrintLayoutId[] = ['single', 'half', 'quad'];
export const CARD_ECC_LEVELS: readonly CardEccLevel[] = ['M', 'Q', 'H'];

export const DEFAULT_ACCENT_SWATCHES: readonly string[] = [
  '#111827',
  '#7c4a2d',
  '#c9a227',
  '#0f766e',
  '#2563eb',
  '#be123c',
  '#38bdf8',
  '#4f46e5',
];

export const TEMPLATE_PALETTES: Record<CardTemplateId, TemplatePalette> = {
  minimal: {
    id: 'minimal',
    bg: '#ffffff',
    surface: '#f8fafc',
    border: '#d4d4d8',
    text: '#111827',
    muted: '#52525b',
    defaultAccent: '#111827',
    qrPanelBg: '#ffffff',
    qrFg: '#111827',
    qrBg: '#ffffff',
    pillBg: '#f4f4f5',
    pillBorder: '#e4e4e7',
    divider: '#e4e4e7',
    darkSurface: false,
    isTent: false,
  },
  cafe: {
    id: 'cafe',
    bg: '#faf4ea',
    surface: '#f2e8d7',
    border: '#dcc9ae',
    text: '#2e1f18',
    muted: '#6e5243',
    defaultAccent: '#7c4a2d',
    qrPanelBg: '#fffdf9',
    qrFg: '#2e1f18',
    qrBg: '#fffdf9',
    pillBg: '#f3e9d8',
    pillBorder: '#decbb0',
    divider: '#e3d3bc',
    darkSurface: false,
    isTent: false,
  },
  hotel: {
    id: 'hotel',
    bg: '#14213d',
    surface: '#1b2c4e',
    border: '#2d416b',
    text: '#f8f6f0',
    muted: '#c5cede',
    defaultAccent: '#c9a227',
    qrPanelBg: '#ffffff',
    qrFg: '#14213d',
    qrBg: '#ffffff',
    pillBg: '#1c2f55',
    pillBorder: '#354b7a',
    divider: '#2f4570',
    darkSurface: true,
    isTent: false,
  },
  dark: {
    id: 'dark',
    bg: '#0f172a',
    surface: '#1e293b',
    border: '#334155',
    text: '#f1f5f9',
    muted: '#94a3b8',
    defaultAccent: '#38bdf8',
    qrPanelBg: '#ffffff',
    qrFg: '#0f172a',
    qrBg: '#ffffff',
    pillBg: '#1e293b',
    pillBorder: '#334155',
    divider: '#334155',
    darkSurface: true,
    isTent: false,
  },
  tent: {
    id: 'tent',
    bg: '#ffffff',
    surface: '#f8fafc',
    border: '#cbd5e1',
    text: '#0f172a',
    muted: '#475569',
    defaultAccent: '#0f766e',
    qrPanelBg: '#ffffff',
    qrFg: '#0f172a',
    qrBg: '#ffffff',
    pillBg: '#f1f5f9',
    pillBorder: '#cbd5e1',
    divider: '#cbd5e1',
    darkSurface: false,
    isTent: true,
  },
};

export const DEFAULT_WIFI_INPUT: WifiNetworkInput = {
  ssid: 'HarborRoasters-Guest',
  password: 'FreshEspresso!2026',
  auth: 'WPA',
  hidden: false,
  ecc: 'M',
};

export const DEFAULT_CARD_WIDTH = 420;
export const DEFAULT_CARD_HEIGHT = 594; // A-series 1 : sqrt(2) aspect ratio
export const DEFAULT_TENT_WIDTH = 420;
export const DEFAULT_TENT_HEIGHT = 920;

// ZXing / iOS / Android Wi-Fi QR escaping order: backslash FIRST.
export function escapeWifiField(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/:/g, '\\:')
    .replace(/"/g, '\\"');
}

export function buildWifiPayload(input: {
  ssid: string;
  password: string;
  auth: WifiAuth;
  hidden: boolean;
}): string {
  const escapedSsid = escapeWifiField(input.ssid);
  const parts: string[] = [`T:${input.auth}`, `S:${escapedSsid}`];
  if (input.auth !== 'nopass') {
    parts.push(`P:${escapeWifiField(input.password)}`);
  }
  if (input.hidden) {
    parts.push('H:true');
  }
  return `WIFI:${parts.join(';')};;`;
}

export function isValidHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

export function normalizeHexColor(value: string, fallback: string): string {
  return isValidHexColor(value) ? value.trim().toLowerCase() : fallback;
}

export function getUtf8ByteLength(text: string): number {
  return encodeUtf8Bytes(text).length;
}

export function isValidWepKey(key: string): boolean {
  const len = key.length;
  if (len === 5 || len === 13) {
    // 40-bit or 104-bit ASCII WEP key
    return /^[\x20-\x7e]+$/.test(key);
  }
  if (len === 10 || len === 26) {
    // 40-bit or 104-bit Hex WEP key
    return /^[0-9a-fA-F]+$/.test(key);
  }
  return false;
}

export type PasswordStrength = {
  level: PasswordStrengthLevel;
  score: number; // 0..4
  entropyBits: number;
};

export function evaluatePasswordStrength(password: string, auth: WifiAuth): PasswordStrength {
  if (auth === 'nopass' || password.length === 0) {
    return { level: 'open', score: 0, entropyBits: 0 };
  }

  let poolSize = 0;
  if (/[a-z]/.test(password)) poolSize += 26;
  if (/[A-Z]/.test(password)) poolSize += 26;
  if (/[0-9]/.test(password)) poolSize += 10;
  if (/[^a-zA-Z0-9\s]/.test(password)) poolSize += 32;
  if (/\s/.test(password)) poolSize += 1;
  if (poolSize === 0) poolSize = 26;

  const entropyBits = Math.round(password.length * Math.log2(poolSize));

  if (auth === 'WEP') {
    return {
      level: 'weak',
      score: 1,
      entropyBits,
    };
  }

  let score = 1;
  if (password.length >= 8) score += 1;
  if (password.length >= 12 && poolSize >= 52) score += 1;
  if (password.length >= 16 && entropyBits >= 80) score += 1;
  if (password.length < 8) score = 1;

  // Penalize trivial repeated single character
  if (/^(.)\1+$/.test(password)) {
    score = 1;
  }

  const clamped = Math.max(1, Math.min(4, score));
  const level: PasswordStrengthLevel =
    clamped === 1 ? 'weak' : clamped === 2 ? 'fair' : clamped === 3 ? 'good' : 'strong';

  return { level, score: clamped, entropyBits };
}

export type WifiEvaluation = {
  valid: boolean;
  payload: string;
  byteLength: number;
  maxBytes: number;
  errors: WifiValidationErrorCode[];
  warnings: WifiWarningCode[];
  strength: PasswordStrength;
  matrix: QrMatrix | null;
};

export function evaluateWifiCard(input: WifiNetworkInput): WifiEvaluation {
  const errors: WifiValidationErrorCode[] = [];
  const warnings: WifiWarningCode[] = [];
  const ecc: ErrorCorrectionLevel = input.ecc;
  const maxBytes = getMaxByteCapacity(ecc);

  const ssid = input.ssid;
  const password = input.password;

  if (ssid.trim().length === 0) {
    errors.push('empty-ssid');
  } else if (getUtf8ByteLength(ssid) > 32) {
    warnings.push('ssid-over-32-bytes');
  }

  if (input.auth === 'nopass') {
    warnings.push('open-network-warning');
  } else if (password.length === 0) {
    errors.push('empty-password');
  } else if (input.auth === 'WPA') {
    if (password.length < 8) {
      warnings.push('wpa-too-short');
    } else if (password.length > 63) {
      warnings.push('wpa-too-long');
    }
  } else if (input.auth === 'WEP') {
    if (!isValidWepKey(password)) {
      warnings.push('wep-invalid-length');
    }
  }

  if (input.hidden) {
    warnings.push('hidden-network-note');
  }

  const payload =
    errors.includes('empty-ssid') || errors.includes('empty-password')
      ? ''
      : buildWifiPayload({ ssid, password, auth: input.auth, hidden: input.hidden });

  const byteLength = payload ? getUtf8ByteLength(payload) : 0;
  let matrix: QrMatrix | null = null;

  if (payload) {
    const encoded = encodeQr(payload, ecc);
    if (encoded.ok) {
      matrix = encoded.matrix;
    } else if (encoded.error === 'payload-too-long') {
      errors.push('payload-too-long');
    }
  }

  const strength = evaluatePasswordStrength(password, input.auth);

  return {
    valid: errors.length === 0 && matrix !== null,
    payload,
    byteLength,
    maxBytes,
    errors,
    warnings,
    strength,
    matrix,
  };
}

export function getCardDimensions(template: CardTemplateId): { width: number; height: number } {
  if (template === 'tent') {
    return { width: DEFAULT_TENT_WIDTH, height: DEFAULT_TENT_HEIGHT };
  }
  return { width: DEFAULT_CARD_WIDTH, height: DEFAULT_CARD_HEIGHT };
}

export function getLayoutCount(layout: PrintLayoutId): number {
  if (layout === 'half') return 2;
  if (layout === 'quad') return 4;
  return 1;
}

function fitLine(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

// Wrap plain text into at most maxLines lines for crisp fixed-width SVG typography.
// The last line takes all remaining words and ends in an ellipsis only when they do not fit.
export function wrapSvgText(text: string, maxCharsPerLine: number, maxLines = 2): string[] {
  const lines: string[] = [];
  let rest = text.trim().replace(/\s+/g, ' ');

  while (rest && lines.length < maxLines) {
    if (lines.length === maxLines - 1 || rest.length <= maxCharsPerLine) {
      return [...lines, fitLine(rest, maxCharsPerLine)];
    }
    const breakAt = rest.lastIndexOf(' ', maxCharsPerLine);
    if (breakAt > 0) {
      lines.push(rest.slice(0, breakAt));
      rest = rest.slice(breakAt + 1);
    } else {
      // A single word longer than the line continues on the next one.
      lines.push(rest.slice(0, maxCharsPerLine));
      rest = rest.slice(maxCharsPerLine);
    }
  }
  return lines;
}

export function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function sanitizeFilenameSegment(value: string, fallback = 'guest-wifi'): string {
  const slug = value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || fallback;
}

// Compute SVG path data string for QR modules. Rounded mode keeps finder corners
// sharp while gently rounding data modules for reliable camera scanning.
export function buildQrModulesPath(
  matrix: QrMatrix,
  originX: number,
  originY: number,
  moduleSize: number,
  rounded: boolean,
): string {
  const size = matrix.size;
  const parts: string[] = [];
  const r = rounded ? Math.min(moduleSize * 0.28, moduleSize * 0.45) : 0;

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (!matrix.modules[row][col]) continue;
      const x = originX + col * moduleSize;
      const y = originY + row * moduleSize;
      const w = moduleSize + (rounded ? 0 : 0.04); // slight overlap removes anti-alias hairline gaps
      const h = moduleSize + (rounded ? 0 : 0.04);

      if (!rounded || matrix.isFinder[row][col]) {
        parts.push(
          `M${x.toFixed(2)},${y.toFixed(2)}h${w.toFixed(2)}v${h.toFixed(2)}h-${w.toFixed(2)}z`,
        );
      } else {
        const s = moduleSize * 0.92;
        const pad = (moduleSize - s) / 2;
        const rx = x + pad;
        const ry = y + pad;
        const cr = Math.min(r, s / 2);
        parts.push(
          `M${(rx + cr).toFixed(2)},${ry.toFixed(2)}` +
            `h${(s - 2 * cr).toFixed(2)}` +
            `a${cr.toFixed(2)},${cr.toFixed(2)} 0 0 1 ${cr.toFixed(2)},${cr.toFixed(2)}` +
            `v${(s - 2 * cr).toFixed(2)}` +
            `a${cr.toFixed(2)},${cr.toFixed(2)} 0 0 1 -${cr.toFixed(2)},${cr.toFixed(2)}` +
            `h-${(s - 2 * cr).toFixed(2)}` +
            `a${cr.toFixed(2)},${cr.toFixed(2)} 0 0 1 -${cr.toFixed(2)},-${cr.toFixed(2)}` +
            `v-${(s - 2 * cr).toFixed(2)}` +
            `a${cr.toFixed(2)},${cr.toFixed(2)} 0 0 1 ${cr.toFixed(2)},-${cr.toFixed(2)}z`,
        );
      }
    }
  }
  return parts.join('');
}

function buildWifiIconSvg(cx: number, cy: number, color: string, scale = 1): string {
  const s = scale;
  return [
    `<g transform="translate(${cx.toFixed(2)},${cy.toFixed(2)}) scale(${s.toFixed(3)})" fill="none" stroke="${xmlEscape(color)}" stroke-width="2.4" stroke-linecap="round">`,
    `<path d="M-15 -6 A22 22 0 0 1 15 -6" />`,
    `<path d="M-10 -0.5 A14.5 14.5 0 0 1 10 -0.5" />`,
    `<path d="M-5 5 A7 7 0 0 1 5 5" />`,
    `<circle cx="0" cy="10.5" r="2" fill="${xmlEscape(color)}" stroke="none" />`,
    `</g>`,
  ].join('');
}

export function getCardHeaderSpacing(compact: boolean): {
  venueToHeading: number;
  headingLineStep: number;
  headingToQr: number;
  emptyHeadingToQr: number;
} {
  // Extra vertical clearance keeps stacked diacritics (e.g. Vietnamese "ễ") clear of venue/prior lines.
  return compact
    ? { venueToHeading: 26, headingLineStep: 27, headingToQr: 18, emptyHeadingToQr: 6 }
    : { venueToHeading: 38, headingLineStep: 38, headingToQr: 26, emptyHeadingToQr: 12 };
}

function buildCardFaceMarkup(params: {
  x: number;
  y: number;
  w: number;
  h: number;
  matrix: QrMatrix;
  input: WifiNetworkInput;
  design: WifiCardDesign;
  labels: CardLabels;
  compact?: boolean;
}): string {
  const { x, y, w, h, matrix, input, design, labels, compact = false } = params;
  const palette = TEMPLATE_PALETTES[design.template];
  const accent = normalizeHexColor(design.accentColor, palette.defaultAccent);
  const pad = compact ? 18 : 28;
  const innerW = w - pad * 2;
  const cx = x + w / 2;

  const lines: string[] = [];

  // Card background
  lines.push(
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${compact ? 10 : 16}" fill="${palette.bg}" stroke="${palette.border}" stroke-width="1.2" />`,
  );

  // Subtle decorative framing per template
  if (design.template === 'hotel') {
    lines.push(
      `<rect x="${x + 12}" y="${y + 12}" width="${w - 24}" height="${h - 24}" rx="10" fill="none" stroke="${accent}" stroke-width="1.2" stroke-opacity="0.7" />`,
    );
    lines.push(
      `<line x1="${cx - 42}" y1="${y + 24}" x2="${cx + 42}" y2="${y + 24}" stroke="${accent}" stroke-width="1.5" />`,
    );
  } else if (design.template === 'cafe') {
    lines.push(
      `<rect x="${x}" y="${y}" width="${w}" height="10" rx="4" fill="${accent}" />`,
    );
    lines.push(
      `<rect x="${x + 12}" y="${y + 18}" width="${w - 24}" height="${h - 30}" rx="12" fill="none" stroke="${palette.divider}" stroke-width="1" stroke-dasharray="4 3" />`,
    );
  } else if (design.template === 'minimal') {
    lines.push(
      `<line x1="${x + pad}" y1="${y + (compact ? 14 : 20)}" x2="${x + w - pad}" y2="${y + (compact ? 14 : 20)}" stroke="${accent}" stroke-width="3" />`,
    );
  } else if (design.template === 'dark') {
    lines.push(
      `<rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="6" rx="3" fill="${accent}" />`,
    );
  } else if (design.template === 'tent') {
    lines.push(
      `<rect x="${x + 14}" y="${y + 14}" width="${w - 28}" height="${h - 28}" rx="8" fill="none" stroke="${accent}" stroke-width="1" stroke-opacity="0.35" />`,
    );
  }

  let cursorY = y + (compact ? 30 : 48);

  // Wi-Fi badge icon
  const iconBadgeR = compact ? 16 : 22;
  lines.push(
    `<circle cx="${cx}" cy="${cursorY + iconBadgeR - 4}" r="${iconBadgeR}" fill="${accent}" fill-opacity="${palette.darkSurface ? '0.2' : '0.1'}" stroke="${accent}" stroke-opacity="0.3" stroke-width="1" />`,
  );
  lines.push(buildWifiIconSvg(cx, cursorY + iconBadgeR - 6, accent, compact ? 0.78 : 1));
  cursorY += iconBadgeR * 2 + (compact ? 8 : 14);

  const headerSpacing = getCardHeaderSpacing(compact);

  // Venue subtitle (above heading for hotel/cafe editorial feel)
  const venueText = design.venue.trim();
  if (venueText) {
    lines.push(
      `<text x="${cx}" y="${cursorY}" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="${compact ? 10 : 12}" font-weight="700" letter-spacing="1.8" fill="${accent}">${xmlEscape(venueText.toUpperCase().slice(0, 38))}</text>`,
    );
    cursorY += headerSpacing.venueToHeading;
  }

  // Heading (extra vertical clearance for stacked diacritics such as Vietnamese "ễ")
  const headingLines = wrapSvgText(design.heading, compact ? 22 : 24, 2);
  headingLines.forEach((hLine, i) => {
    lines.push(
      `<text x="${cx}" y="${cursorY}" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="${compact ? 20 : 28}" font-weight="800" fill="${palette.text}">${xmlEscape(hLine)}</text>`,
    );
    if (i < headingLines.length - 1) {
      cursorY += headerSpacing.headingLineStep;
    }
  });

  // Space before QR box
  cursorY += headingLines.length > 0 ? headerSpacing.headingToQr : headerSpacing.emptyHeadingToQr;

  // Compute remaining vertical space for QR + credentials + footer
  const showSsidRow = design.showSsid;
  const showPwdRow = design.showPassword;
  const credentialRows = (showSsidRow ? 1 : 0) + (showPwdRow ? 1 : 0);
  const credentialH = credentialRows > 0 ? credentialRows * (compact ? 38 : 48) + (compact ? 12 : 16) : 0;
  const footerLines = wrapSvgText(design.footer, compact ? 36 : 42, 2);
  const footerH = footerLines.length > 0 ? footerLines.length * (compact ? 14 : 18) + (compact ? 14 : 20) : 12;
  const bottomReserve = credentialH + footerH + (compact ? 14 : 22);
  const availQrH = Math.max(96, y + h - bottomReserve - cursorY);
  const qrBoxSize = Math.min(innerW - (compact ? 24 : 44), availQrH, compact ? 184 : 268);

  const qrBoxX = cx - qrBoxSize / 2;
  const qrBoxY = cursorY;

  // Always render a crisp white quiet-zone container so dark themes scan cleanly
  lines.push(
    `<rect x="${qrBoxX.toFixed(2)}" y="${qrBoxY.toFixed(2)}" width="${qrBoxSize.toFixed(2)}" height="${qrBoxSize.toFixed(2)}" rx="${compact ? 10 : 14}" fill="${palette.qrPanelBg}" stroke="${palette.darkSurface ? '#e2e8f0' : palette.border}" stroke-width="1" />`,
  );

  // ISO quiet zone: 4 modules on each side
  const quietModules = 4;
  const totalUnits = matrix.size + quietModules * 2;
  const innerQrPad = compact ? 8 : 12;
  const drawSize = qrBoxSize - innerQrPad * 2;
  const moduleSize = drawSize / totalUnits;
  const qrOriginX = qrBoxX + innerQrPad + quietModules * moduleSize;
  const qrOriginY = qrBoxY + innerQrPad + quietModules * moduleSize;

  const qrPath = buildQrModulesPath(matrix, qrOriginX, qrOriginY, moduleSize, design.roundedModules);
  lines.push(`<path d="${qrPath}" fill="${palette.qrFg}" />`);

  cursorY = qrBoxY + qrBoxSize + (compact ? 12 : 18);

  // Credentials panel
  if (credentialRows > 0) {
    const panelX = x + pad;
    const panelW = innerW;
    const rowH = compact ? 38 : 48;
    const panelH = credentialRows * rowH;

    lines.push(
      `<rect x="${panelX}" y="${cursorY}" width="${panelW}" height="${panelH}" rx="${compact ? 8 : 10}" fill="${palette.pillBg}" stroke="${palette.pillBorder}" stroke-width="1" />`,
    );

    let rowY = cursorY;
    if (showSsidRow) {
      const displaySsid =
        input.ssid.length > 28 ? input.ssid.slice(0, 27) + '…' : input.ssid;
      lines.push(
        `<text x="${panelX + 14}" y="${rowY + (compact ? 15 : 18)}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="${compact ? 9 : 10}" font-weight="700" letter-spacing="0.8" fill="${palette.muted}">${xmlEscape(labels.networkLabel.toUpperCase())}</text>`,
      );
      if (input.hidden) {
        lines.push(
          `<text x="${panelX + panelW - 14}" y="${rowY + (compact ? 15 : 18)}" text-anchor="end" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="${compact ? 8.5 : 9.5}" font-weight="700" fill="${accent}">${xmlEscape(labels.hiddenBadge)}</text>`,
        );
      }
      lines.push(
        `<text x="${panelX + 14}" y="${rowY + (compact ? 30 : 37)}" font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" font-size="${compact ? 12 : 14.5}" font-weight="700" fill="${palette.text}">${xmlEscape(displaySsid)}</text>`,
      );
      rowY += rowH;
      if (showPwdRow) {
        lines.push(
          `<line x1="${panelX + 12}" y1="${rowY}" x2="${panelX + panelW - 12}" y2="${rowY}" stroke="${palette.divider}" stroke-width="1" />`,
        );
      }
    }

    if (showPwdRow) {
      const pwdDisplay =
        input.auth === 'nopass'
          ? labels.openLabel
          : input.password.length > 28
            ? input.password.slice(0, 27) + '…'
            : input.password;
      lines.push(
        `<text x="${panelX + 14}" y="${rowY + (compact ? 15 : 18)}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="${compact ? 9 : 10}" font-weight="700" letter-spacing="0.8" fill="${palette.muted}">${xmlEscape(labels.passwordLabel.toUpperCase())}</text>`,
      );
      lines.push(
        `<text x="${panelX + 14}" y="${rowY + (compact ? 30 : 37)}" font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" font-size="${compact ? 12 : 14.5}" font-weight="700" fill="${input.auth === 'nopass' ? accent : palette.text}">${xmlEscape(pwdDisplay)}</text>`,
      );
    }

    cursorY += panelH + (compact ? 12 : 16);
  }

  // Footer instructions
  if (footerLines.length > 0) {
    let fY = cursorY + (compact ? 6 : 8);
    for (const fLine of footerLines) {
      lines.push(
        `<text x="${cx}" y="${fY}" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="${compact ? 10.5 : 12.5}" fill="${palette.muted}">${xmlEscape(fLine)}</text>`,
      );
      fY += compact ? 14 : 18;
    }
  }

  return lines.join('\n');
}

function buildCutGuideRect(
  x: number,
  y: number,
  w: number,
  h: number,
  label?: string,
): string {
  const parts: string[] = [
    `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="none" stroke="#94a3b8" stroke-width="1" stroke-dasharray="6 5" />`,
  ];
  if (label) {
    parts.push(
      `<text x="${(x + 8).toFixed(2)}" y="${(y - 5).toFixed(2)}" font-family="system-ui, sans-serif" font-size="9" font-weight="600" fill="#64748b">${xmlEscape(label)}</text>`,
    );
  }
  return parts.join('\n');
}

export function buildCardSvg(params: {
  matrix: QrMatrix;
  input: WifiNetworkInput;
  design: WifiCardDesign;
  labels: CardLabels;
}): string {
  const { matrix, input, design, labels } = params;
  const margin = design.showCutGuides ? 18 : 0;

  if (design.template === 'tent') {
    const faceW = DEFAULT_TENT_WIDTH;
    const faceH = 460;
    const gap = 0;
    const totalW = faceW + margin * 2;
    const totalH = faceH * 2 + gap + margin * 2;
    const foldY = margin + faceH;

    const topFace = buildCardFaceMarkup({
      x: margin,
      y: margin,
      w: faceW,
      h: faceH,
      matrix,
      input,
      design,
      labels,
      compact: true,
    });

    const bottomFace = buildCardFaceMarkup({
      x: margin,
      y: foldY,
      w: faceW,
      h: faceH,
      matrix,
      input,
      design,
      labels,
      compact: true,
    });

    const body: string[] = [
      `<rect width="${totalW}" height="${totalH}" fill="#ffffff" />`,
      `<g transform="rotate(180 ${(margin + faceW / 2).toFixed(2)} ${(margin + faceH / 2).toFixed(2)})">${topFace}</g>`,
      bottomFace,
    ];

    if (design.showCutGuides) {
      body.push(buildCutGuideRect(margin - 4, margin - 4, faceW + 8, faceH * 2 + 8, labels.cutHereLabel));
      body.push(
        `<line x1="${margin - 12}" y1="${foldY}" x2="${margin + faceW + 12}" y2="${foldY}" stroke="#0f766e" stroke-width="1.4" stroke-dasharray="8 5" />`,
      );
      body.push(
        `<rect x="${margin + faceW / 2 - 48}" y="${foldY - 9}" width="96" height="18" rx="9" fill="#ffffff" stroke="#0f766e" stroke-width="1" />`,
      );
      body.push(
        `<text x="${margin + faceW / 2}" y="${foldY + 3.5}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="9" font-weight="700" fill="#0f766e">${xmlEscape(labels.foldHereLabel)}</text>`,
      );
    }

    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}" role="img" aria-label="${xmlEscape(labels.scanToJoinAria)}">`,
      ...body,
      `</svg>`,
    ].join('\n');
  }

  const cardW = DEFAULT_CARD_WIDTH;
  const cardH = DEFAULT_CARD_HEIGHT;
  const totalW = cardW + margin * 2;
  const totalH = cardH + margin * 2;

  const body: string[] = [
    `<rect width="${totalW}" height="${totalH}" fill="#ffffff" />`,
    buildCardFaceMarkup({
      x: margin,
      y: margin,
      w: cardW,
      h: cardH,
      matrix,
      input,
      design,
      labels,
    }),
  ];

  if (design.showCutGuides) {
    body.push(buildCutGuideRect(margin - 5, margin - 5, cardW + 10, cardH + 10, labels.cutHereLabel));
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}" role="img" aria-label="${xmlEscape(labels.scanToJoinAria)}">`,
    ...body,
    `</svg>`,
  ].join('\n');
}

export function buildSheetSvg(params: {
  matrix: QrMatrix;
  input: WifiNetworkInput;
  design: WifiCardDesign;
  labels: CardLabels;
}): string {
  const { matrix, input, design, labels } = params;
  if (design.layout === 'single' || design.template === 'tent') {
    return buildCardSvg(params);
  }

  // A4-proportioned sheet (840 x 1188 user units)
  const sheetW = 840;
  const sheetH = 1188;
  const pad = 28;
  const gap = 24;
  const parts: string[] = [`<rect width="${sheetW}" height="${sheetH}" fill="#ffffff" />`];

  if (design.layout === 'half') {
    // 2x side-by-side landscape-ish half-sheet cards
    const cardW = (sheetW - pad * 2 - gap) / 2;
    const cardH = 560;
    const startY = (sheetH - cardH) / 2;
    for (let i = 0; i < 2; i++) {
      const cx = pad + i * (cardW + gap);
      parts.push(
        buildCardFaceMarkup({
          x: cx,
          y: startY,
          w: cardW,
          h: cardH,
          matrix,
          input,
          design,
          labels,
          compact: true,
        }),
      );
      if (design.showCutGuides) {
        parts.push(buildCutGuideRect(cx - 5, startY - 5, cardW + 10, cardH + 10));
      }
    }
    if (design.showCutGuides) {
      parts.push(
        `<line x1="${sheetW / 2}" y1="${pad}" x2="${sheetW / 2}" y2="${sheetH - pad}" stroke="#94a3b8" stroke-width="1" stroke-dasharray="8 6" />`,
      );
    }
  } else {
    // 4x table cards (2x2 grid)
    const cardW = (sheetW - pad * 2 - gap) / 2;
    const cardH = (sheetH - pad * 2 - gap) / 2;
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const cx = pad + col * (cardW + gap);
        const cy = pad + row * (cardH + gap);
        parts.push(
          buildCardFaceMarkup({
            x: cx,
            y: cy,
            w: cardW,
            h: cardH,
            matrix,
            input,
            design,
            labels,
            compact: true,
          }),
        );
        if (design.showCutGuides) {
          parts.push(buildCutGuideRect(cx - 4, cy - 4, cardW + 8, cardH + 8));
        }
      }
    }
    if (design.showCutGuides) {
      parts.push(
        `<line x1="${sheetW / 2}" y1="${pad / 2}" x2="${sheetW / 2}" y2="${sheetH - pad / 2}" stroke="#94a3b8" stroke-width="1" stroke-dasharray="8 6" />`,
      );
      parts.push(
        `<line x1="${pad / 2}" y1="${sheetH / 2}" x2="${sheetW - pad / 2}" y2="${sheetH / 2}" stroke="#94a3b8" stroke-width="1" stroke-dasharray="8 6" />`,
      );
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sheetW} ${sheetH}" width="${sheetW}" height="${sheetH}" role="img" aria-label="${xmlEscape(labels.scanToJoinAria)}">`,
    ...parts,
    `</svg>`,
  ].join('\n');
}
