export type ComponentMode = 'accordion' | 'tabs';
export type AccordionIconStyle = 'chevron' | 'plus-minus' | 'arrow' | 'none';
export type IconPosition = 'end' | 'start';
export type TabStyle = 'pill' | 'underline' | 'segmented' | 'boxed';
export type TabOrientation = 'horizontal' | 'vertical';
export type TabWidth = 'auto' | 'full';
export type PaddingDensity = 'compact' | 'comfortable' | 'spacious';
export type PalettePresetId = 'clean-light' | 'slate-dark' | 'warm-paper' | 'ocean-mint';
export type CodeTab = 'html' | 'css' | 'combined';
export type ContentPresetId = 'saas-faq' | 'product-specs' | 'pricing-comparison';
export type WcagLevel = 'AAA' | 'AA' | 'AA Large' | 'Fail';

export interface ContentItem {
  id: string;
  title: string;
  body: string;
}

export interface PalettePreset {
  id: PalettePresetId;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  mutedText: string;
  accent: string;
}

export interface DensitySpec {
  padBlock: number;
  padInline: number;
  tabPadBlock: number;
  tabPadInline: number;
}

export interface GeneratorConfig {
  mode: ComponentMode;
  prefix: string;
  items: ContentItem[];
  // Accordion options
  exclusive: boolean;
  defaultOpenIndex: number;
  smoothAnimation: boolean;
  iconStyle: AccordionIconStyle;
  iconPosition: IconPosition;
  // Tabs options
  tabStyle: TabStyle;
  tabOrientation: TabOrientation;
  tabWidth: TabWidth;
  fadeIn: boolean;
  // Design system options
  paletteId: PalettePresetId | 'custom';
  accent: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  mutedText: string;
  radius: number;
  density: PaddingDensity;
  gap: number;
  fontScale: number;
  reducedMotion: boolean;
}

export interface ContrastCheck {
  fg: string;
  bg: string;
  ratio: number;
  level: WcagLevel;
}

export interface ContrastReport {
  accentOnSurface: ContrastCheck;
  onAccent: ContrastCheck;
  bodyOnSurface: ContrastCheck;
  recommendedOnAccent: '#ffffff' | '#0f172a';
}

export interface CodeMetrics {
  htmlBytes: number;
  cssBytes: number;
  combinedBytes: number;
  htmlGzipBytes: number;
  cssGzipBytes: number;
  combinedGzipBytes: number;
}

export interface GeneratedOutput {
  html: string;
  css: string;
  combined: string;
  metrics: CodeMetrics;
  contrast: ContrastReport;
}

export type ValidationErrorField = 'prefix' | 'accent' | 'surface' | 'surfaceAlt' | 'border' | 'text' | 'items';

export interface ValidationError {
  field: ValidationErrorField;
  code: 'invalid-prefix' | 'invalid-hex' | 'items-bounds';
}

export const BOUNDS = {
  minItems: 2,
  maxItems: 8,
  maxTitleLength: 120,
  maxBodyLength: 1200,
  maxPrefixLength: 24,
  minRadius: 0,
  maxRadius: 28,
  minGap: 0,
  maxGap: 24,
  minFontScale: 0.85,
  maxFontScale: 1.35,
} as const;

export const DENSITY_SPECS: Record<PaddingDensity, DensitySpec> = {
  compact: { padBlock: 10, padInline: 14, tabPadBlock: 7, tabPadInline: 12 },
  comfortable: { padBlock: 14, padInline: 18, tabPadBlock: 10, tabPadInline: 16 },
  spacious: { padBlock: 20, padInline: 24, tabPadBlock: 13, tabPadInline: 22 },
};

export const PALETTE_PRESETS: readonly PalettePreset[] = [
  {
    id: 'clean-light',
    surface: '#ffffff',
    surfaceAlt: '#f4f6f8',
    border: '#d9e2ec',
    text: '#102a43',
    mutedText: '#486581',
    accent: '#1d4ed8',
  },
  {
    id: 'slate-dark',
    surface: '#0f172a',
    surfaceAlt: '#1e293b',
    border: '#334155',
    text: '#f1f5f9',
    mutedText: '#cbd5e1',
    accent: '#38bdf8',
  },
  {
    id: 'warm-paper',
    surface: '#faf7f2',
    surfaceAlt: '#efe9dd',
    border: '#d6cfc2',
    text: '#2c241b',
    mutedText: '#5c5042',
    accent: '#9a3412',
  },
  {
    id: 'ocean-mint',
    surface: '#f2faf8',
    surfaceAlt: '#e0f2ee',
    border: '#b4dbd2',
    text: '#0b2e2a',
    mutedText: '#325a54',
    accent: '#0f766e',
  },
] as const;

export const DEFAULT_ITEMS: readonly ContentItem[] = [
  {
    id: 'item-1',
    title: 'How does zero-JavaScript interaction work?',
    body: 'Accordions use native HTML5 <details> and <summary> elements with optional name grouping. Tabs pair visually hidden radio inputs with CSS :checked and :has() selectors for instant switching.',
  },
  {
    id: 'item-2',
    title: 'Are these components accessible by keyboard?',
    body: 'Yes. Native <summary> handles Enter and Space automatically, while radio groups support arrow-key navigation with visible :focus-visible outlines on labels.',
  },
  {
    id: 'item-3',
    title: 'Do they work smoothly in right-to-left (RTL) layouts?',
    body: 'Every generated rule uses CSS logical properties like padding-inline, border-inline-start, and inset-inline-end so spacing and indicators flip automatically in RTL documents.',
  },
];

export const DEFAULT_CONTENT_PRESETS: Record<ContentPresetId, readonly ContentItem[]> = {
  'saas-faq': DEFAULT_ITEMS,
  'product-specs': [
    {
      id: 'spec-1',
      title: 'Display & Optics',
      body: '14.2-inch Liquid Retina XDR panel with 3024 x 1964 native resolution, 120 Hz adaptive refresh rate, and 1,000,000:1 contrast ratio.',
    },
    {
      id: 'spec-2',
      title: 'Battery & Charging',
      body: '72.4 Wh lithium-polymer cell rated for up to 18 hours of video playback. Fast charges to 50% in 30 minutes over USB-C.',
    },
    {
      id: 'spec-3',
      title: 'Ports & Connectivity',
      body: 'Three Thunderbolt 4 ports, HDMI 2.1, SDXC card slot, 3.5 mm high-impedance audio jack, Wi-Fi 6E, and Bluetooth 5.3.',
    },
  ],
  'pricing-comparison': [
    {
      id: 'plan-1',
      title: 'Starter — $0 / month',
      body: 'Includes 3 active projects, community support, basic analytics, and static export with zero usage limits.',
    },
    {
      id: 'plan-2',
      title: 'Pro — $19 / month',
      body: 'Unlimited projects, custom domains, priority email support, version history for 90 days, and team review links.',
    },
    {
      id: 'plan-3',
      title: 'Team — $49 / seat / month',
      body: 'Shared design token libraries, SSO/SAML authentication, audit logs, role-based access control, and 99.9% uptime SLA.',
    },
  ],
};

export function getPalettePreset(id: PalettePresetId): PalettePreset {
  return PALETTE_PRESETS.find((p) => p.id === id) ?? PALETTE_PRESETS[0];
}

export function createDefaultConfig(items?: readonly ContentItem[]): GeneratorConfig {
  const palette = PALETTE_PRESETS[0];
  const seed = (items && items.length >= BOUNDS.minItems ? items : DEFAULT_ITEMS).slice(0, BOUNDS.maxItems);
  return {
    mode: 'accordion',
    prefix: 'ui',
    items: seed.map((item) => ({ ...item })),
    exclusive: true,
    defaultOpenIndex: 0,
    smoothAnimation: true,
    iconStyle: 'chevron',
    iconPosition: 'end',
    tabStyle: 'pill',
    tabOrientation: 'horizontal',
    tabWidth: 'auto',
    fadeIn: true,
    paletteId: palette.id,
    accent: palette.accent,
    surface: palette.surface,
    surfaceAlt: palette.surfaceAlt,
    border: palette.border,
    text: palette.text,
    mutedText: palette.mutedText,
    radius: 10,
    density: 'comfortable',
    gap: 10,
    fontScale: 1,
    reducedMotion: true,
  };
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function isValidHexColor(value: string): boolean {
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim());
}

export function normalizeHex6(value: string, fallback: string): string {
  const trimmed = value.trim();
  if (!isValidHexColor(trimmed)) return fallback.toLowerCase();
  const hex = trimmed.slice(1).toLowerCase();
  if (hex.length === 3) {
    return `#${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`;
  }
  return `#${hex}`;
}

export function isValidPrefix(raw: string): boolean {
  return /^[a-z][a-z0-9_-]{0,23}$/.test(raw.trim());
}

export function sanitizePrefix(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^[^a-z]+/, '')
    .replace(/-+/g, '-')
    .slice(0, BOUNDS.maxPrefixLength);
  return isValidPrefix(cleaned) ? cleaned : 'ui';
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const norm = normalizeHex6(hex, '#000000');
  return {
    r: parseInt(norm.slice(1, 3), 16),
    g: parseInt(norm.slice(3, 5), 16),
    b: parseInt(norm.slice(5, 7), 16),
  };
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (channel: number): number => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function getWcagLevel(ratio: number): WcagLevel {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA Large';
  return 'Fail';
}

export function getBestOnColor(bgHex: string): '#ffffff' | '#0f172a' {
  const whiteRatio = contrastRatio('#ffffff', bgHex);
  const darkRatio = contrastRatio('#0f172a', bgHex);
  return whiteRatio >= darkRatio ? '#ffffff' : '#0f172a';
}

export function evaluateContrast(config: GeneratorConfig): ContrastReport {
  const surface = normalizeHex6(config.surface, '#ffffff');
  const accent = normalizeHex6(config.accent, '#1d4ed8');
  const text = normalizeHex6(config.text, '#102a43');
  const recommendedOnAccent = getBestOnColor(accent);

  const accentRatio = contrastRatio(accent, surface);
  const onAccentRatio = contrastRatio(recommendedOnAccent, accent);
  const bodyRatio = contrastRatio(text, surface);

  return {
    accentOnSurface: {
      fg: accent,
      bg: surface,
      ratio: Number(accentRatio.toFixed(2)),
      level: getWcagLevel(accentRatio),
    },
    onAccent: {
      fg: recommendedOnAccent,
      bg: accent,
      ratio: Number(onAccentRatio.toFixed(2)),
      level: getWcagLevel(onAccentRatio),
    },
    bodyOnSurface: {
      fg: text,
      bg: surface,
      ratio: Number(bodyRatio.toFixed(2)),
      level: getWcagLevel(bodyRatio),
    },
    recommendedOnAccent,
  };
}

export function validateConfig(config: GeneratorConfig): ValidationError[] {
  const errors: ValidationError[] = [];
  if (!isValidPrefix(config.prefix)) {
    errors.push({ field: 'prefix', code: 'invalid-prefix' });
  }
  if (!isValidHexColor(config.accent)) {
    errors.push({ field: 'accent', code: 'invalid-hex' });
  }
  if (!isValidHexColor(config.surface)) {
    errors.push({ field: 'surface', code: 'invalid-hex' });
  }
  if (!isValidHexColor(config.surfaceAlt)) {
    errors.push({ field: 'surfaceAlt', code: 'invalid-hex' });
  }
  if (!isValidHexColor(config.border)) {
    errors.push({ field: 'border', code: 'invalid-hex' });
  }
  if (!isValidHexColor(config.text)) {
    errors.push({ field: 'text', code: 'invalid-hex' });
  }
  if (config.items.length < BOUNDS.minItems || config.items.length > BOUNDS.maxItems) {
    errors.push({ field: 'items', code: 'items-bounds' });
  }
  return errors;
}

export function buildAccordionHtml(config: GeneratorConfig): string {
  const p = sanitizePrefix(config.prefix);
  const items = config.items.slice(0, BOUNDS.maxItems);
  const groupAttr = config.exclusive ? ` name="${p}-accordion"` : '';

  const blocks = items.map((item, index) => {
    const isOpen = config.defaultOpenIndex === index;
    const openAttr = isOpen ? ' open' : '';
    const title = escapeHtml(item.title.trim() || `Item ${index + 1}`);
    const body = escapeHtml(item.body.trim() || '');
    return [
      `  <details class="${p}-accordion__item"${groupAttr}${openAttr}>`,
      `    <summary class="${p}-accordion__trigger">${title}</summary>`,
      `    <div class="${p}-accordion__panel">`,
      `      <p>${body}</p>`,
      `    </div>`,
      `  </details>`,
    ].join('\n');
  });

  return `<div class="${p}-accordion">\n${blocks.join('\n')}\n</div>`;
}

export function buildAccordionCss(config: GeneratorConfig): string {
  const p = sanitizePrefix(config.prefix);
  const d = DENSITY_SPECS[config.density];
  const radius = clampNumber(Math.round(config.radius), BOUNDS.minRadius, BOUNDS.maxRadius);
  const gap = clampNumber(Math.round(config.gap), BOUNDS.minGap, BOUNDS.maxGap);
  const scale = clampNumber(config.fontScale, BOUNDS.minFontScale, BOUNDS.maxFontScale);
  const surface = normalizeHex6(config.surface, '#ffffff');
  const surfaceAlt = normalizeHex6(config.surfaceAlt, '#f4f6f8');
  const border = normalizeHex6(config.border, '#d9e2ec');
  const text = normalizeHex6(config.text, '#102a43');
  const mutedText = normalizeHex6(config.mutedText, '#486581');
  const accent = normalizeHex6(config.accent, '#1d4ed8');
  const fontSizeRem = Number(scale.toFixed(2));

  const lines: string[] = [
    `.${p}-accordion {`,
    `  --${p}-surface: ${surface};`,
    `  --${p}-surface-alt: ${surfaceAlt};`,
    `  --${p}-border: ${border};`,
    `  --${p}-text: ${text};`,
    `  --${p}-muted: ${mutedText};`,
    `  --${p}-accent: ${accent};`,
    `  --${p}-radius: ${radius}px;`,
    `  --${p}-gap: ${gap}px;`,
    `  --${p}-pad-block: ${d.padBlock}px;`,
    `  --${p}-pad-inline: ${d.padInline}px;`,
    `  display: flex;`,
    `  flex-direction: column;`,
    `  gap: var(--${p}-gap);`,
    `  color: var(--${p}-text);`,
    `  font-size: ${fontSizeRem}rem;`,
    `  line-height: 1.55;`,
  ];

  if (config.smoothAnimation) {
    lines.push(`  interpolate-size: allow-keywords;`);
  }
  lines.push(`}`);
  lines.push(``);

  lines.push(
    `.${p}-accordion__item {`,
    `  background: var(--${p}-surface);`,
    `  border: 1px solid var(--${p}-border);`,
    `  border-radius: var(--${p}-radius);`,
    `  overflow: hidden;`,
    `  transition: border-color 0.2s ease;`,
    `}`,
    ``,
    `.${p}-accordion__item[open] {`,
    `  border-color: var(--${p}-accent);`,
    `}`,
    ``,
    `.${p}-accordion__trigger {`,
    `  list-style: none;`,
    `  display: flex;`,
    `  align-items: center;`,
    `  justify-content: ${config.iconPosition === 'start' ? 'flex-start' : 'space-between'};`,
    `  gap: 12px;`,
    `  padding-block: var(--${p}-pad-block);`,
    `  padding-inline: var(--${p}-pad-inline);`,
    `  font-weight: 600;`,
    `  cursor: pointer;`,
    `  user-select: none;`,
    `  transition: background-color 0.18s ease, color 0.18s ease;`,
    `}`,
    ``,
    `.${p}-accordion__trigger::-webkit-details-marker {`,
    `  display: none;`,
    `}`,
    ``,
    `.${p}-accordion__trigger:hover {`,
    `  background: var(--${p}-surface-alt);`,
    `}`,
    ``,
    `.${p}-accordion__trigger:focus-visible {`,
    `  outline: 2px solid var(--${p}-accent);`,
    `  outline-offset: -2px;`,
    `}`,
    ``,
    `.${p}-accordion__item[open] > .${p}-accordion__trigger {`,
    `  color: var(--${p}-accent);`,
    `}`,
  );

  if (config.iconStyle !== 'none') {
    const pseudo = config.iconPosition === 'start' ? '::before' : '::after';
    lines.push(``);
    if (config.iconStyle === 'chevron') {
      lines.push(
        `.${p}-accordion__trigger${pseudo} {`,
        `  content: "";`,
        `  inline-size: 0.55em;`,
        `  block-size: 0.55em;`,
        `  flex-shrink: 0;`,
        `  border-inline-end: 2px solid currentColor;`,
        `  border-block-end: 2px solid currentColor;`,
        `  transform: rotate(45deg);`,
        `  transition: transform 0.22s ease;`,
        `}`,
        ``,
        `.${p}-accordion__item[open] > .${p}-accordion__trigger${pseudo} {`,
        `  transform: rotate(225deg);`,
        `}`,
      );
    } else if (config.iconStyle === 'plus-minus') {
      lines.push(
        `.${p}-accordion__trigger${pseudo} {`,
        `  content: "+";`,
        `  flex-shrink: 0;`,
        `  font-size: 1.25em;`,
        `  line-height: 1;`,
        `  font-weight: 500;`,
        `}`,
        ``,
        `.${p}-accordion__item[open] > .${p}-accordion__trigger${pseudo} {`,
        `  content: "\\2212";`,
        `}`,
      );
    } else if (config.iconStyle === 'arrow') {
      lines.push(
        `.${p}-accordion__trigger${pseudo} {`,
        `  content: "\\2192";`,
        `  flex-shrink: 0;`,
        `  line-height: 1;`,
        `  transition: transform 0.22s ease;`,
        `}`,
        ``,
        `.${p}-accordion__item[open] > .${p}-accordion__trigger${pseudo} {`,
        `  transform: rotate(90deg);`,
        `}`,
      );
    }
  }

  lines.push(
    ``,
    `.${p}-accordion__panel {`,
    `  padding-block: 0 var(--${p}-pad-block);`,
    `  padding-inline: var(--${p}-pad-inline);`,
    `  color: var(--${p}-muted);`,
    `}`,
    ``,
    `.${p}-accordion__panel > p {`,
    `  margin: 0;`,
    `}`,
  );

  if (config.smoothAnimation) {
    lines.push(
      ``,
      `/* Smooth height transition for modern browsers supporting ::details-content */`,
      `.${p}-accordion__item::details-content {`,
      `  display: block;`,
      `  block-size: 0;`,
      `  overflow: hidden;`,
      `  opacity: 0;`,
      `  transition: block-size 0.28s ease, opacity 0.22s ease, content-visibility 0.28s allow-discrete;`,
      `}`,
      ``,
      `.${p}-accordion__item[open]::details-content {`,
      `  block-size: auto;`,
      `  opacity: 1;`,
      `}`,
    );
  }

  if (config.reducedMotion) {
    const rmSelectors = [
      `  .${p}-accordion__item,`,
      `  .${p}-accordion__trigger,`,
      `  .${p}-accordion__trigger::before,`,
      config.smoothAnimation
        ? `  .${p}-accordion__trigger::after,`
        : `  .${p}-accordion__trigger::after {`,
    ];
    if (config.smoothAnimation) {
      rmSelectors.push(`  .${p}-accordion__item::details-content {`);
    }
    lines.push(
      ``,
      `@media (prefers-reduced-motion: reduce) {`,
      ...rmSelectors,
      `    transition: none;`,
      `    animation: none;`,
      `  }`,
      `}`,
    );
  }

  return lines.join('\n');
}

export function buildTabsHtml(config: GeneratorConfig): string {
  const p = sanitizePrefix(config.prefix);
  const items = config.items.slice(0, BOUNDS.maxItems);

  const radios = items.map((_, index) => {
    const n = index + 1;
    const checked = index === 0 ? ' checked' : '';
    return `  <input class="${p}-tabs__input" type="radio" name="${p}-tabs" id="${p}-tab-${n}"${checked} />`;
  });

  const labels = items.map((item, index) => {
    const n = index + 1;
    const title = escapeHtml(item.title.trim() || `Tab ${n}`);
    return `    <label class="${p}-tabs__tab" for="${p}-tab-${n}" role="tab">${title}</label>`;
  });

  const panels = items.map((item) => {
    const body = escapeHtml(item.body.trim() || '');
    return `    <div class="${p}-tabs__panel" role="tabpanel">\n      <p>${body}</p>\n    </div>`;
  });

  return [
    `<div class="${p}-tabs" data-style="${config.tabStyle}" data-orientation="${config.tabOrientation}">`,
    ...radios,
    `  <div class="${p}-tabs__list" role="tablist">`,
    ...labels,
    `  </div>`,
    `  <div class="${p}-tabs__panels">`,
    ...panels,
    `  </div>`,
    `</div>`,
  ].join('\n');
}

export function buildTabsCss(config: GeneratorConfig): string {
  const p = sanitizePrefix(config.prefix);
  const d = DENSITY_SPECS[config.density];
  const radius = clampNumber(Math.round(config.radius), BOUNDS.minRadius, BOUNDS.maxRadius);
  const gap = clampNumber(Math.round(config.gap), BOUNDS.minGap, BOUNDS.maxGap);
  const scale = clampNumber(config.fontScale, BOUNDS.minFontScale, BOUNDS.maxFontScale);
  const surface = normalizeHex6(config.surface, '#ffffff');
  const surfaceAlt = normalizeHex6(config.surfaceAlt, '#f4f6f8');
  const border = normalizeHex6(config.border, '#d9e2ec');
  const text = normalizeHex6(config.text, '#102a43');
  const mutedText = normalizeHex6(config.mutedText, '#486581');
  const accent = normalizeHex6(config.accent, '#1d4ed8');
  const onAccent = getBestOnColor(accent);
  const fontSizeRem = Number(scale.toFixed(2));
  const isVertical = config.tabOrientation === 'vertical';
  const count = clampNumber(config.items.length, BOUNDS.minItems, BOUNDS.maxItems);

  const lines: string[] = [
    `.${p}-tabs {`,
    `  --${p}-surface: ${surface};`,
    `  --${p}-surface-alt: ${surfaceAlt};`,
    `  --${p}-border: ${border};`,
    `  --${p}-text: ${text};`,
    `  --${p}-muted: ${mutedText};`,
    `  --${p}-accent: ${accent};`,
    `  --${p}-on-accent: ${onAccent};`,
    `  --${p}-radius: ${radius}px;`,
    `  --${p}-gap: ${gap}px;`,
    `  --${p}-pad-block: ${d.padBlock}px;`,
    `  --${p}-pad-inline: ${d.padInline}px;`,
    `  --${p}-tab-block: ${d.tabPadBlock}px;`,
    `  --${p}-tab-inline: ${d.tabPadInline}px;`,
    `  position: relative;`,
    `  color: var(--${p}-text);`,
    `  font-size: ${fontSizeRem}rem;`,
    `  line-height: 1.55;`,
    isVertical
      ? `  display: grid;\n  grid-template-columns: minmax(150px, 230px) minmax(0, 1fr);\n  gap: var(--${p}-gap);\n  align-items: start;`
      : `  display: flex;\n  flex-direction: column;\n  gap: ${config.tabStyle === 'boxed' ? '0px' : `var(--${p}-gap)`};`,
    `}`,
    ``,
    `.${p}-tabs__input {`,
    `  position: absolute;`,
    `  inline-size: 1px;`,
    `  block-size: 1px;`,
    `  margin: 0;`,
    `  opacity: 0;`,
    `  pointer-events: none;`,
    `}`,
    ``,
    `.${p}-tabs__list {`,
    `  display: flex;`,
    `  flex-direction: ${isVertical ? 'column' : 'row'};`,
    `  flex-wrap: ${isVertical ? 'nowrap' : 'wrap'};`,
  ];

  if (config.tabStyle === 'segmented') {
    lines.push(
      `  gap: 4px;`,
      `  padding: 4px;`,
      `  background: var(--${p}-surface-alt);`,
      `  border-radius: var(--${p}-radius);`,
    );
  } else if (config.tabStyle === 'underline') {
    lines.push(
      `  gap: 4px;`,
      isVertical
        ? `  border-inline-end: 1px solid var(--${p}-border);`
        : `  border-block-end: 1px solid var(--${p}-border);`,
    );
  } else if (config.tabStyle === 'boxed') {
    lines.push(
      `  gap: 4px;`,
      isVertical ? `  margin-inline-end: -1px;` : `  margin-block-end: -1px;`,
      `  position: relative;`,
      `  z-index: 1;`,
    );
  } else {
    lines.push(`  gap: 8px;`);
  }

  lines.push(
    `}`,
    ``,
    `.${p}-tabs__tab {`,
    `  display: inline-flex;`,
    `  align-items: center;`,
    `  justify-content: ${isVertical ? 'flex-start' : 'center'};`,
    `  padding-block: var(--${p}-tab-block);`,
    `  padding-inline: var(--${p}-tab-inline);`,
    `  font-weight: 550;`,
    `  color: var(--${p}-muted);`,
    `  cursor: pointer;`,
    `  user-select: none;`,
    `  transition: background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease;`,
  );

  if (config.tabWidth === 'full' && !isVertical) {
    lines.push(`  flex: 1 1 0;`, `  text-align: center;`);
  } else if (isVertical) {
    lines.push(`  inline-size: 100%;`);
  }

  if (config.tabStyle === 'pill') {
    lines.push(`  border-radius: 999px;`, `  background: var(--${p}-surface-alt);`);
  } else if (config.tabStyle === 'segmented') {
    lines.push(`  border-radius: max(0px, calc(var(--${p}-radius) - 3px));`);
  } else if (config.tabStyle === 'underline') {
    lines.push(
      isVertical
        ? `  border-inline-end: 2px solid transparent;\n  margin-inline-end: -1px;`
        : `  border-block-end: 2px solid transparent;\n  margin-block-end: -1px;`,
    );
  } else if (config.tabStyle === 'boxed') {
    lines.push(
      `  border: 1px solid transparent;`,
      isVertical
        ? `  border-start-start-radius: var(--${p}-radius);\n  border-end-start-radius: var(--${p}-radius);`
        : `  border-start-start-radius: var(--${p}-radius);\n  border-start-end-radius: var(--${p}-radius);`,
    );
  }

  lines.push(
    `}`,
    ``,
    `.${p}-tabs__tab:hover {`,
    `  color: var(--${p}-text);`,
    `}`,
    ``,
    `.${p}-tabs__panels {`,
    `  background: var(--${p}-surface);`,
    `  border: 1px solid var(--${p}-border);`,
    `  border-radius: var(--${p}-radius);`,
    `  padding-block: var(--${p}-pad-block);`,
    `  padding-inline: var(--${p}-pad-inline);`,
    `  min-inline-size: 0;`,
    `}`,
    ``,
    `.${p}-tabs__panel {`,
    `  display: none;`,
    `  color: var(--${p}-muted);`,
    `}`,
    ``,
    `.${p}-tabs__panel > p {`,
    `  margin: 0;`,
    `}`,
    ``,
    `/* Active tab state via :has() (supports keyboard arrows natively) */`,
  );

  for (let i = 1; i <= count; i++) {
    let activeTabRule: string;
    if (config.tabStyle === 'pill') {
      activeTabRule = `  background: var(--${p}-accent);\n  color: var(--${p}-on-accent);`;
    } else if (config.tabStyle === 'segmented') {
      activeTabRule = `  background: var(--${p}-surface);\n  color: var(--${p}-text);\n  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.14);`;
    } else if (config.tabStyle === 'underline') {
      activeTabRule = isVertical
        ? `  border-inline-end-color: var(--${p}-accent);\n  color: var(--${p}-accent);`
        : `  border-block-end-color: var(--${p}-accent);\n  color: var(--${p}-accent);`;
    } else {
      activeTabRule = isVertical
        ? `  background: var(--${p}-surface);\n  color: var(--${p}-accent);\n  border-color: var(--${p}-border);\n  border-inline-end-color: var(--${p}-surface);`
        : `  background: var(--${p}-surface);\n  color: var(--${p}-accent);\n  border-color: var(--${p}-border);\n  border-block-end-color: var(--${p}-surface);`;
    }

    lines.push(
      `.${p}-tabs:has(#${p}-tab-${i}:checked) .${p}-tabs__tab[for="${p}-tab-${i}"] {`,
      activeTabRule,
      `}`,
      `.${p}-tabs:has(#${p}-tab-${i}:focus-visible) .${p}-tabs__tab[for="${p}-tab-${i}"] {`,
      `  outline: 2px solid var(--${p}-accent);`,
      `  outline-offset: 2px;`,
      `}`,
      `.${p}-tabs:has(#${p}-tab-${i}:checked) .${p}-tabs__panel:nth-child(${i}) {`,
      `  display: block;`,
      ...(config.fadeIn ? [`  animation: ${p}-tab-fade 0.22s ease;`] : []),
      `}`,
    );
  }

  if (config.fadeIn) {
    lines.push(
      ``,
      `@keyframes ${p}-tab-fade {`,
      `  from {`,
      `    opacity: 0;`,
      `    transform: translateY(4px);`,
      `  }`,
      `  to {`,
      `    opacity: 1;`,
      `    transform: translateY(0);`,
      `  }`,
      `}`,
    );
  }

  if (isVertical) {
    lines.push(
      ``,
      `@media (max-width: 640px) {`,
      `  .${p}-tabs {`,
      `    grid-template-columns: minmax(0, 1fr);`,
      `  }`,
      `  .${p}-tabs__list {`,
      `    flex-direction: row;`,
      `    flex-wrap: wrap;`,
      `  }`,
      `}`,
    );
  }

  if (config.reducedMotion) {
    lines.push(
      ``,
      `@media (prefers-reduced-motion: reduce) {`,
      `  .${p}-tabs__tab,`,
      `  .${p}-tabs__panel {`,
      `    transition: none;`,
      `    animation: none;`,
      `  }`,
      `}`,
    );
  }

  return lines.join('\n');
}

export function buildCombinedDocument(config: GeneratorConfig, html: string, css: string): string {
  const title = config.mode === 'accordion' ? 'Zero-JS CSS Accordion' : 'Zero-JS Pure-CSS Tabs';
  const surface = normalizeHex6(config.surfaceAlt, '#f4f6f8');
  const text = normalizeHex6(config.text, '#102a43');

  return [
    `<!doctype html>`,
    `<html lang="en">`,
    `<head>`,
    `  <meta charset="utf-8" />`,
    `  <meta name="viewport" content="width=device-width, initial-scale=1" />`,
    `  <title>${escapeHtml(title)}</title>`,
    `  <style>`,
    `    *, *::before, *::after { box-sizing: border-box; }`,
    `    body {`,
    `      margin: 0;`,
    `      padding: 32px 16px;`,
    `      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;`,
    `      background: ${surface};`,
    `      color: ${text};`,
    `    }`,
    `    main { max-inline-size: 760px; margin-inline: auto; }`,
    ``,
    css
      .split('\n')
      .map((line) => (line ? `    ${line}` : ''))
      .join('\n'),
    `  </style>`,
    `</head>`,
    `<body>`,
    `  <main>`,
    html
      .split('\n')
      .map((line) => (line ? `    ${line}` : ''))
      .join('\n'),
    `  </main>`,
    `</body>`,
    `</html>`,
  ].join('\n');
}

export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

/**
 * Deterministic pure-TS LZ77-style gzip size estimate (works identically in browser & Node).
 * Counts matched back-references (>= 3 bytes) over a 4 kB sliding window plus 18-byte gzip framing.
 */
export function estimateGzipBytes(text: string): number {
  if (!text) return 0;
  const bytes = new TextEncoder().encode(text);
  const n = bytes.length;
  if (n <= 32) return n + 18;

  const windowSize = 4096;
  const minMatch = 3;
  const lastSeen = new Map<number, number>();
  let estimatedPayload = 0;
  let i = 0;

  while (i < n) {
    if (i + minMatch <= n) {
      const key = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
      const prev = lastSeen.get(key);
      lastSeen.set(key, i);

      if (prev !== undefined && i - prev <= windowSize) {
        let len = minMatch;
        while (i + len < n && len < 64 && bytes[prev + len] === bytes[i + len]) {
          len++;
        }
        estimatedPayload += 1.6;
        i += len;
        continue;
      }
    }
    estimatedPayload += 0.92;
    i++;
  }

  return Math.max(20, Math.round(estimatedPayload) + 18);
}

export function generateOutput(config: GeneratorConfig): GeneratedOutput {
  const html = config.mode === 'accordion' ? buildAccordionHtml(config) : buildTabsHtml(config);
  const css = config.mode === 'accordion' ? buildAccordionCss(config) : buildTabsCss(config);
  const combined = buildCombinedDocument(config, html, css);

  return {
    html,
    css,
    combined,
    contrast: evaluateContrast(config),
    metrics: {
      htmlBytes: utf8ByteLength(html),
      cssBytes: utf8ByteLength(css),
      combinedBytes: utf8ByteLength(combined),
      htmlGzipBytes: estimateGzipBytes(html),
      cssGzipBytes: estimateGzipBytes(css),
      combinedGzipBytes: estimateGzipBytes(combined),
    },
  };
}
