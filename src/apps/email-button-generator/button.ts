export type ExportMode = 'bulletproof' | 'table' | 'border';
export type Alignment = 'left' | 'center' | 'right';
export type WidthMode = 'auto' | 'fixed' | 'full';
export type FontWeight = 'normal' | 'bold';
export type FontStackId =
  | 'arial'
  | 'helvetica'
  | 'system'
  | 'georgia'
  | 'verdana'
  | 'tahoma'
  | 'courier';

export type ErrorCode =
  | 'emptyLabel'
  | 'invalidUrl'
  | 'invalidColor'
  | 'invalidBorderWidth'
  | 'invalidRadius'
  | 'invalidFontSize'
  | 'invalidPadding'
  | 'invalidWidth';

export type PresetId = 'primary' | 'outline' | 'pill';

export type ContrastLevel = 'aaa' | 'aa' | 'aaLarge' | 'fail';

export type ContrastResult = {
  ratio: number;
  formatted: string;
  level: ContrastLevel;
  passesAA: boolean;
  passesAAA: boolean;
  passesAALarge: boolean;
};

export type ButtonConfig = {
  label: string;
  url: string;
  bgColor: string;
  textColor: string;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  fontStack: FontStackId;
  fontSize: number;
  fontWeight: FontWeight;
  paddingX: number;
  paddingY: number;
  widthMode: WidthMode;
  fixedWidth: number;
  align: Alignment;
  includeVml: boolean;
  exportMode: ExportMode;
};

export type GenerateMetrics = {
  buttonHeight: number;
  vmlWidth: number;
  arcSizePercent: number;
  contrast: ContrastResult;
};

export type GenerateResult =
  | {
      ok: true;
      html: string;
      metrics: GenerateMetrics;
    }
  | {
      ok: false;
      error: ErrorCode;
    };

export const FONT_STACKS: Record<FontStackId, string> = {
  arial: 'Arial, Helvetica, sans-serif',
  helvetica: "'Helvetica Neue', Helvetica, Arial, sans-serif",
  system: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  georgia: "Georgia, 'Times New Roman', Times, serif",
  verdana: 'Verdana, Geneva, sans-serif',
  tahoma: 'Tahoma, Verdana, Segoe, sans-serif',
  courier: "'Courier New', Courier, monospace",
};

export const FONT_STACK_IDS: readonly FontStackId[] = [
  'arial',
  'helvetica',
  'system',
  'georgia',
  'verdana',
  'tahoma',
  'courier',
];

export const LIMITS = {
  maxLabelLength: 120,
  maxUrlLength: 2048,
  borderWidth: [0, 8] as const,
  borderRadius: [0, 60] as const,
  fontSize: [12, 32] as const,
  paddingX: [8, 80] as const,
  paddingY: [4, 40] as const,
  fixedWidth: [80, 600] as const,
  fullEmailWidth: 600,
};

export const PRESETS: Record<PresetId, ButtonConfig> = {
  primary: {
    label: 'Get started',
    url: 'https://example.com/start',
    bgColor: '#2563eb',
    textColor: '#ffffff',
    borderColor: '#2563eb',
    borderWidth: 0,
    borderRadius: 8,
    fontStack: 'arial',
    fontSize: 16,
    fontWeight: 'bold',
    paddingX: 28,
    paddingY: 14,
    widthMode: 'auto',
    fixedWidth: 220,
    align: 'left',
    includeVml: true,
    exportMode: 'bulletproof',
  },
  outline: {
    label: 'Read documentation',
    url: 'https://example.com/docs',
    bgColor: '#ffffff',
    textColor: '#1d4ed8',
    borderColor: '#1d4ed8',
    borderWidth: 2,
    borderRadius: 6,
    fontStack: 'arial',
    fontSize: 15,
    fontWeight: 'bold',
    paddingX: 24,
    paddingY: 12,
    widthMode: 'auto',
    fixedWidth: 220,
    align: 'left',
    includeVml: true,
    exportMode: 'bulletproof',
  },
  pill: {
    label: 'Claim offer',
    url: 'https://example.com/offer',
    bgColor: '#0f172a',
    textColor: '#ffffff',
    borderColor: '#0f172a',
    borderWidth: 0,
    borderRadius: 32,
    fontStack: 'helvetica',
    fontSize: 16,
    fontWeight: 'bold',
    paddingX: 32,
    paddingY: 14,
    widthMode: 'auto',
    fixedWidth: 240,
    align: 'center',
    includeVml: true,
    exportMode: 'bulletproof',
  },
};

export const INITIAL_CONFIG: ButtonConfig = { ...PRESETS.primary };

const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function normalizeHexColor(value: string): string | null {
  const trimmed = value.trim();
  const match = HEX_COLOR_RE.exec(trimmed);
  if (!match) return null;
  const raw = match[1].toLowerCase();
  if (raw.length === 3) {
    return `#${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`;
  }
  return `#${raw}`;
}

export function validateUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > LIMITS.maxUrlLength) return null;
  if (CONTROL_CHAR_RE.test(trimmed)) return null;

  if (trimmed.startsWith('#')) {
    return /^#[^\s"<>]*$/.test(trimmed) ? trimmed : null;
  }

  const colonIdx = trimmed.indexOf(':');
  if (colonIdx <= 0) return null;
  const scheme = trimmed.slice(0, colonIdx).toLowerCase();

  if (scheme === 'http' || scheme === 'https') {
    // Apostrophes are legal in URLs, and escapeHtml() makes them safe inside the href.
    if (!/^https?:\/\/[^\s"<>]+$/i.test(trimmed)) return null;
    try {
      const parsed = new URL(trimmed);
      if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname) {
        return null;
      }
      return trimmed;
    } catch {
      return null;
    }
  }

  if (scheme === 'mailto') {
    const rest = trimmed.slice(7);
    if (!rest || /\s/.test(rest) || !/[^@?=&,]@[^@?=&,]/.test(rest)) return null;
    return trimmed;
  }

  if (scheme === 'tel') {
    const rest = trimmed.slice(4);
    if (!rest || !/^[+()\d.\-\s]+$/.test(rest) || !/\d/.test(rest)) return null;
    return trimmed;
  }

  return null;
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHexColor(hex) ?? '#000000';
  const r = Number.parseInt(normalized.slice(1, 3), 16);
  const g = Number.parseInt(normalized.slice(3, 5), 16);
  const b = Number.parseInt(normalized.slice(5, 7), 16);
  return [r, g, b];
}

function channelToLinear(channel: number): number {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = relativeLuminance(foregroundHex);
  const l2 = relativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function evaluateContrast(foregroundHex: string, backgroundHex: string): ContrastResult {
  const raw = contrastRatio(foregroundHex, backgroundHex);
  // Never round a ratio up onto a WCAG threshold it does not reach.
  const rounded = Math.round(raw * 100) / 100;
  const roundsUpToPass = [3, 4.5, 7].some((min) => raw < min && rounded >= min);
  const ratio = roundsUpToPass ? Math.floor(raw * 100) / 100 : rounded;
  const passesAAA = raw >= 7;
  const passesAA = raw >= 4.5;
  const passesAALarge = raw >= 3;
  const level: ContrastLevel = passesAAA ? 'aaa' : passesAA ? 'aa' : passesAALarge ? 'aaLarge' : 'fail';
  return {
    ratio,
    formatted: `${ratio.toFixed(2)}:1`,
    level,
    passesAA,
    passesAAA,
    passesAALarge,
  };
}

function inRange(value: number, [min, max]: readonly [number, number]): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

export function computeButtonHeight(
  config: Pick<ButtonConfig, 'fontSize' | 'paddingY' | 'borderWidth'>,
  lines = 1,
): number {
  const lineHeight = Math.round(config.fontSize * 1.2);
  return config.paddingY * 2 + lineHeight * lines + config.borderWidth * 2;
}

export function computeArcSizePercent(borderRadius: number, buttonHeight: number): number {
  if (borderRadius <= 0 || buttonHeight <= 0) return 0;
  return Math.min(50, Math.max(1, Math.round((borderRadius / buttonHeight) * 100)));
}

// CJK, kana, Hangul, full-width forms and emoji are about 1em wide.
const WIDE_CHAR_RE =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Emoji_Presentation}\u3000-\u30ff\uff01-\uff60]/u;

function estimateTextWidth(text: string, config: ButtonConfig): number {
  const factor = config.fontWeight === 'bold' ? 0.62 : 0.56;
  let textWidth = 0;
  for (const char of text) {
    textWidth += config.fontSize * (WIDE_CHAR_RE.test(char) ? 1 : factor);
  }
  return textWidth;
}

/**
 * Estimated number of label lines in a button `width` px wide. Outlook clips text that
 * does not fit the VML shape, so the shape has to grow when the label wraps.
 */
export function estimateLabelLines(config: ButtonConfig, width: number): number {
  const shapeWidth = width - config.borderWidth * 2;
  const textWidth = shapeWidth - config.paddingX * 2;
  let lines = 1;
  let used = 0;
  let space = 0;
  // Lines break at spaces and between full-width characters.
  const wide = WIDE_CHAR_RE.source;
  const tokenRe = new RegExp(`\\s+|${wide}|(?:(?!${wide})\\S)+`, 'gu');
  const tokens = config.label.trim().match(tokenRe);
  for (const token of tokens ?? []) {
    if (/^\s+$/.test(token)) {
      space = estimateTextWidth(' ', config);
      continue;
    }
    const tokenWidth = estimateTextWidth(token, config);
    // One pixel of slack absorbs the rounding of the automatic width.
    if (used > 0 && used + space + tokenWidth > textWidth + 1) {
      lines += 1;
      used = 0;
    }
    // A word wider than the whole shape is broken inside the word.
    const extra = used === 0 ? Math.max(0, Math.ceil(tokenWidth / shapeWidth) - 1) : 0;
    lines += extra;
    used += (used > 0 ? space : 0) + tokenWidth - extra * shapeWidth;
    space = 0;
  }
  return lines;
}

export function estimateVmlWidth(config: ButtonConfig): number {
  if (config.widthMode === 'fixed') return Math.round(config.fixedWidth);
  if (config.widthMode === 'full') return LIMITS.fullEmailWidth;
  const textWidth = estimateTextWidth(config.label.trim(), config);
  const raw = Math.round(textWidth + config.paddingX * 2 + config.borderWidth * 2);
  return Math.max(120, Math.min(LIMITS.fullEmailWidth, raw));
}

function buildVmlBlock(
  config: ButtonConfig,
  safeUrl: string,
  safeLabel: string,
  bgColor: string,
  textColor: string,
  borderColor: string,
  fontStack: string,
  height: number,
  width: number,
  arcSizePercent: number,
): string {
  const hasBorder = config.borderWidth > 0;
  const strokeAttr = hasBorder
    ? `strokecolor="${borderColor}" strokeweight="${config.borderWidth}px"`
    : 'stroke="f"';
  const vmlFont = fontStack.replaceAll('"', "'");
  const inner = [
    `  <w:anchorlock/>`,
    `  <center style="color:${textColor};font-family:${vmlFont};font-size:${config.fontSize}px;font-weight:${config.fontWeight};">${safeLabel}</center>`,
  ].join('\n');

  if (config.borderRadius <= 0) {
    return [
      '<!--[if mso]>',
      `<v:rect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${safeUrl}" style="height:${height}px;v-text-anchor:middle;width:${width}px;" ${strokeAttr} fillcolor="${bgColor}">`,
      inner,
      '</v:rect>',
      '<![endif]-->',
    ].join('\n');
  }

  return [
    '<!--[if mso]>',
    `<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${safeUrl}" style="height:${height}px;v-text-anchor:middle;width:${width}px;" arcsize="${arcSizePercent}%" ${strokeAttr} fillcolor="${bgColor}">`,
    inner,
    '</v:roundrect>',
    '<![endif]-->',
  ].join('\n');
}

export type InputField = 'label' | 'url' | 'bgColor' | 'textColor' | 'borderColor';

/** Typed fields that currently fail validation, so the form can mark each one. */
export function invalidFields(config: ButtonConfig): InputField[] {
  const fields: InputField[] = [];
  const label = config.label.trim();
  if (!label || label.length > LIMITS.maxLabelLength) fields.push('label');
  if (!validateUrl(config.url)) fields.push('url');
  for (const key of ['bgColor', 'textColor', 'borderColor'] as const) {
    if (!normalizeHexColor(config[key])) fields.push(key);
  }
  return fields;
}

/** Whether the single message shown for `error` is about `field`. */
export function errorDescribes(error: ErrorCode, field: InputField): boolean {
  if (error === 'emptyLabel') return field === 'label';
  if (error === 'invalidUrl') return field === 'url';
  return error === 'invalidColor' && field.endsWith('Color');
}

export function generateEmailButton(config: ButtonConfig): GenerateResult {
  const trimmedLabel = config.label.trim();
  if (!trimmedLabel || trimmedLabel.length > LIMITS.maxLabelLength) {
    return { ok: false, error: 'emptyLabel' };
  }

  const validUrl = validateUrl(config.url);
  if (!validUrl) {
    return { ok: false, error: 'invalidUrl' };
  }

  const bgColor = normalizeHexColor(config.bgColor);
  const textColor = normalizeHexColor(config.textColor);
  const borderColor = normalizeHexColor(config.borderColor);
  if (!bgColor || !textColor || !borderColor) {
    return { ok: false, error: 'invalidColor' };
  }

  if (!inRange(config.borderWidth, LIMITS.borderWidth)) {
    return { ok: false, error: 'invalidBorderWidth' };
  }
  if (!inRange(config.borderRadius, LIMITS.borderRadius)) {
    return { ok: false, error: 'invalidRadius' };
  }
  if (!inRange(config.fontSize, LIMITS.fontSize)) {
    return { ok: false, error: 'invalidFontSize' };
  }
  if (!inRange(config.paddingX, LIMITS.paddingX) || !inRange(config.paddingY, LIMITS.paddingY)) {
    return { ok: false, error: 'invalidPadding' };
  }
  if (config.widthMode === 'fixed' && !inRange(config.fixedWidth, LIMITS.fixedWidth)) {
    return { ok: false, error: 'invalidWidth' };
  }

  const safeLabel = escapeHtml(trimmedLabel);
  const safeUrl = escapeHtml(validUrl);
  const fontStack = FONT_STACKS[config.fontStack] ?? FONT_STACKS.arial;
  const lineHeight = Math.round(config.fontSize * 1.2);
  const borderWidth = Math.round(config.borderWidth);
  const borderRadius = Math.round(config.borderRadius);
  const fontSize = Math.round(config.fontSize);
  const paddingX = Math.round(config.paddingX);
  const paddingY = Math.round(config.paddingY);
  const fixedWidth = Math.round(config.fixedWidth);

  const normalizedConfig: ButtonConfig = {
    ...config,
    label: trimmedLabel,
    url: validUrl,
    bgColor,
    textColor,
    borderColor,
    borderWidth,
    borderRadius,
    fontSize,
    paddingX,
    paddingY,
    fixedWidth,
  };

  const vmlWidth = estimateVmlWidth(normalizedConfig);
  const labelLines = estimateLabelLines(normalizedConfig, vmlWidth);
  const buttonHeight = computeButtonHeight(normalizedConfig, labelLines);
  // VML arcsize is a share of the shorter side, which is the width on a narrow, tall button.
  const arcSizePercent = computeArcSizePercent(borderRadius, Math.min(buttonHeight, vmlWidth));
  const contrast = evaluateContrast(textColor, bgColor);

  const borderRule = borderWidth > 0 ? `border:${borderWidth}px solid ${borderColor};` : '';
  const radiusRule = borderRadius > 0 ? `border-radius:${borderRadius}px;` : '';

  if (config.exportMode === 'border') {
    const isFull = config.widthMode === 'full';
    const isFixed = config.widthMode === 'fixed';
    const widthStyle = isFull
      ? 'display:block;width:100%;box-sizing:border-box;text-align:center;'
      : isFixed
        ? `display:inline-block;width:${fixedWidth}px;box-sizing:border-box;text-align:center;`
        : 'display:inline-block;text-align:center;';

    const anchorStyle = [
      `background-color:${bgColor};`,
      borderWidth > 0 ? borderRule : `border-top:${paddingY}px solid ${bgColor};border-right:${paddingX}px solid ${bgColor};border-bottom:${paddingY}px solid ${bgColor};border-left:${paddingX}px solid ${bgColor};`,
      borderWidth > 0 ? `padding:${paddingY}px ${paddingX}px;` : '',
      radiusRule,
      `color:${textColor};`,
      widthStyle,
      `font-family:${fontStack};`,
      `font-size:${fontSize}px;`,
      `font-weight:${config.fontWeight};`,
      `line-height:${lineHeight}px;`,
      'text-decoration:none;',
      '-webkit-text-size-adjust:none;',
    ]
      .filter(Boolean)
      .join('');

    const html = [
      '<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="border-collapse:collapse;">',
      '  <tr>',
      `    <td align="${config.align}" style="padding:0;">`,
      `      <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="${anchorStyle}">${safeLabel}</a>`,
      '    </td>',
      '  </tr>',
      '</table>',
    ].join('\n');

    return {
      ok: true,
      html,
      metrics: { buttonHeight, vmlWidth, arcSizePercent, contrast },
    };
  }

  const useVml = config.exportMode === 'bulletproof' && config.includeVml;
  const innerTableWidthAttr =
    config.widthMode === 'full'
      ? ' width="100%"'
      : config.widthMode === 'fixed'
        ? ` width="${fixedWidth}"`
        : '';
  const innerTableWidthStyle =
    config.widthMode === 'full'
      ? 'width:100%;'
      : config.widthMode === 'fixed'
        ? `width:${fixedWidth}px;`
        : '';

  const tdStyle = [
    `background-color:${bgColor};`,
    radiusRule,
    borderRule,
    'text-align:center;',
  ]
    .filter(Boolean)
    .join('');

  const linkDisplay =
    config.widthMode === 'auto'
      ? 'display:inline-block;'
      : 'display:block;width:100%;box-sizing:border-box;';

  const anchorStyle = [
    linkDisplay,
    `padding:${paddingY}px ${paddingX}px;`,
    radiusRule,
    `font-family:${fontStack};`,
    `font-size:${fontSize}px;`,
    `font-weight:${config.fontWeight};`,
    `line-height:${lineHeight}px;`,
    `color:${textColor};`,
    'text-decoration:none;',
    'text-align:center;',
    '-webkit-text-size-adjust:none;',
  ]
    .filter(Boolean)
    .join('');

  const tableButton = [
    `<table role="presentation" cellspacing="0" cellpadding="0" border="0"${innerTableWidthAttr} style="border-collapse:separate;${innerTableWidthStyle}">`,
    '  <tr>',
    `    <td align="center" bgcolor="${bgColor}" style="${tdStyle}">`,
    `      <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="${anchorStyle}">${safeLabel}</a>`,
    '    </td>',
    '  </tr>',
    '</table>',
  ]
    .map((line) => `      ${line}`)
    .join('\n');

  const lines: string[] = [
    '<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="border-collapse:collapse;">',
    '  <tr>',
    `    <td align="${config.align}" style="padding:0;">`,
  ];

  if (useVml) {
    const vml = buildVmlBlock(
      normalizedConfig,
      safeUrl,
      safeLabel,
      bgColor,
      textColor,
      borderColor,
      fontStack,
      buttonHeight,
      vmlWidth,
      arcSizePercent,
    )
      .split('\n')
      .map((line) => `      ${line}`)
      .join('\n');
    lines.push(vml);
    lines.push('      <!--[if !mso]><!-->');
    lines.push(tableButton);
    lines.push('      <!--<![endif]-->');
  } else {
    lines.push(tableButton);
  }

  lines.push('    </td>');
  lines.push('  </tr>');
  lines.push('</table>');

  return {
    ok: true,
    html: lines.join('\n'),
    metrics: { buttonHeight, vmlWidth, arcSizePercent, contrast },
  };
}
