export type PaperSizeId = 'a4' | 'letter';
export type OrientationId = 'portrait' | 'landscape';
export type MarginPresetId = 'narrow' | 'normal' | 'wide' | 'custom';
export type ThemeId = 'editorial_serif' | 'modern_sans' | 'academic_clean' | 'technical_spec';
export type SampleId = 'release_memo' | 'quarterly_report' | 'api_quickstart';
export type FontFamilyKind = 'serif' | 'sans';

export interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

export interface AccentSwatch {
  id: string;
  hex: string;
  rgb: RgbTuple;
}

export interface ThemeConfig {
  id: ThemeId;
  headingFont: FontFamilyKind;
  bodyFont: FontFamilyKind;
  headingCss: string;
  bodyCss: string;
  monoCss: string;
  inkHex: string;
  inkRgb: RgbTuple;
  mutedHex: string;
  mutedRgb: RgbTuple;
  borderHex: string;
  borderRgb: RgbTuple;
  surfaceTintHex: string;
  surfaceTintRgb: RgbTuple;
  codeBgHex: string;
  codeBgRgb: RgbTuple;
  codeBorderHex: string;
  codeBorderRgb: RgbTuple;
  codeTextHex: string;
  codeTextRgb: RgbTuple;
  quoteBgHex: string;
  quoteBgRgb: RgbTuple;
  tableZebraHex: string;
  tableZebraRgb: RgbTuple;
  headingUnderline: boolean;
  coverStyle: 'rule' | 'bar' | 'centered' | 'spec';
  lineHeight: number;
  baseFontPt: number;
}

export type InlineRun =
  | { type: 'text'; value: string }
  | { type: 'bold'; children: InlineRun[] }
  | { type: 'italic'; children: InlineRun[] }
  | { type: 'code'; value: string }
  | { type: 'link'; href: string; children: InlineRun[] };

export type BlockNode =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; children: InlineRun[] }
  | { type: 'paragraph'; children: InlineRun[] }
  | { type: 'list'; ordered: boolean; items: InlineRun[][] }
  | { type: 'blockquote'; blocks: BlockNode[] }
  | { type: 'code'; language: string; value: string }
  | { type: 'table'; headers: InlineRun[][]; rows: InlineRun[][][]; hasHeader: boolean }
  | { type: 'hr' };

export interface SanitizeStats {
  strippedScriptCount: number;
  strippedStyleCount: number;
  strippedIframeCount: number;
  strippedSvgCount: number;
  strippedOtherCount: number;
  strippedEventHandlerCount: number;
  strippedUnsafeUrlCount: number;
  totalUnsafeTagsStripped: number;
}

export interface ParsedHtmlDocument {
  title: string;
  blocks: BlockNode[];
  sanitize: SanitizeStats;
}

export interface PrintExportOptions {
  theme: ThemeId;
  paperSize: PaperSizeId;
  orientation: OrientationId;
  marginPreset: MarginPresetId;
  customMarginMm: number;
  fontScalePercent: number;
  accentHex: string;
  headerTitle: string;
  footerNote: string;
  showPageNumbers: boolean;
  filename: string;
}

export interface DocumentStats {
  words: number;
  chars: number;
  readingTimeMinutes: number;
  headings: number;
  paragraphs: number;
  tables: number;
  codeBlocks: number;
  listItems: number;
  links: number;
  estimatedPages: number;
  unsafeTagsStripped: number;
  eventHandlersStripped: number;
  unsafeUrlsStripped: number;
}

export type ValidationErrorCode =
  | 'empty_html'
  | 'too_long'
  | 'margin_range'
  | 'font_scale_range'
  | 'accent_invalid';

export const MAX_HTML_CHARS = 200_000;
export const MAX_UPLOAD_BYTES = 1_048_576;
export const MAX_HEADER_LENGTH = 120;
export const MAX_FOOTER_LENGTH = 160;
export const MAX_FILENAME_LENGTH = 80;
export const MIN_MARGIN_MM = 5;
export const MAX_MARGIN_MM = 45;
export const MIN_FONT_SCALE = 85;
export const MAX_FONT_SCALE = 120;

export const PAPER_SIZE_IDS: readonly PaperSizeId[] = ['a4', 'letter'];
export const ORIENTATION_IDS: readonly OrientationId[] = ['portrait', 'landscape'];
export const MARGIN_PRESET_IDS: readonly MarginPresetId[] = ['narrow', 'normal', 'wide', 'custom'];
export const THEME_IDS: readonly ThemeId[] = [
  'editorial_serif',
  'modern_sans',
  'academic_clean',
  'technical_spec',
];
export const SAMPLE_IDS: readonly SampleId[] = [
  'release_memo',
  'quarterly_report',
  'api_quickstart',
];

export const MARGIN_PRESET_MM: Record<Exclude<MarginPresetId, 'custom'>, number> = {
  narrow: 12,
  normal: 20,
  wide: 28,
};

export const PAPER_DIMENSIONS_MM: Record<PaperSizeId, { widthMm: number; heightMm: number }> = {
  a4: { widthMm: 210, heightMm: 297 },
  letter: { widthMm: 215.9, heightMm: 279.4 },
};

export const ACCENT_SWATCHES: readonly AccentSwatch[] = [
  { id: 'slate_blue', hex: '#1e40af', rgb: { r: 0.118, g: 0.251, b: 0.686 } },
  { id: 'forest_teal', hex: '#0f766e', rgb: { r: 0.059, g: 0.463, b: 0.431 } },
  { id: 'burgundy', hex: '#9f1239', rgb: { r: 0.624, g: 0.071, b: 0.224 } },
  { id: 'bronze', hex: '#b45309', rgb: { r: 0.706, g: 0.325, b: 0.035 } },
  { id: 'charcoal', hex: '#334155', rgb: { r: 0.2, g: 0.255, b: 0.333 } },
  { id: 'plum', hex: '#6d28d9', rgb: { r: 0.427, g: 0.157, b: 0.851 } },
];

export const THEME_CONFIGS: Record<ThemeId, ThemeConfig> = {
  editorial_serif: {
    id: 'editorial_serif',
    headingFont: 'serif',
    bodyFont: 'serif',
    headingCss: 'Georgia, "Times New Roman", Times, serif',
    bodyCss: 'Georgia, "Times New Roman", Times, serif',
    monoCss: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    inkHex: '#1c1917',
    inkRgb: { r: 0.11, g: 0.098, b: 0.09 },
    mutedHex: '#57534e',
    mutedRgb: { r: 0.341, g: 0.325, b: 0.306 },
    borderHex: '#d6d3d1',
    borderRgb: { r: 0.839, g: 0.827, b: 0.82 },
    surfaceTintHex: '#fafaf9',
    surfaceTintRgb: { r: 0.98, g: 0.98, b: 0.976 },
    codeBgHex: '#f5f5f4',
    codeBgRgb: { r: 0.961, g: 0.961, b: 0.957 },
    codeBorderHex: '#e7e5e4',
    codeBorderRgb: { r: 0.906, g: 0.898, b: 0.894 },
    codeTextHex: '#292524',
    codeTextRgb: { r: 0.161, g: 0.145, b: 0.141 },
    quoteBgHex: '#faf8f5',
    quoteBgRgb: { r: 0.98, g: 0.973, b: 0.961 },
    tableZebraHex: '#f8f7f5',
    tableZebraRgb: { r: 0.973, g: 0.969, b: 0.961 },
    headingUnderline: true,
    coverStyle: 'rule',
    lineHeight: 1.56,
    baseFontPt: 10.5,
  },
  modern_sans: {
    id: 'modern_sans',
    headingFont: 'sans',
    bodyFont: 'sans',
    headingCss: '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif',
    bodyCss: '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif',
    monoCss: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    inkHex: '#0f172a',
    inkRgb: { r: 0.059, g: 0.09, b: 0.165 },
    mutedHex: '#475569',
    mutedRgb: { r: 0.278, g: 0.333, b: 0.412 },
    borderHex: '#cbd5e1',
    borderRgb: { r: 0.796, g: 0.835, b: 0.882 },
    surfaceTintHex: '#f8fafc',
    surfaceTintRgb: { r: 0.973, g: 0.98, b: 0.988 },
    codeBgHex: '#f1f5f9',
    codeBgRgb: { r: 0.945, g: 0.961, b: 0.976 },
    codeBorderHex: '#cbd5e1',
    codeBorderRgb: { r: 0.796, g: 0.835, b: 0.882 },
    codeTextHex: '#0f172a',
    codeTextRgb: { r: 0.059, g: 0.09, b: 0.165 },
    quoteBgHex: '#f8fafc',
    quoteBgRgb: { r: 0.973, g: 0.98, b: 0.988 },
    tableZebraHex: '#f8fafc',
    tableZebraRgb: { r: 0.973, g: 0.98, b: 0.988 },
    headingUnderline: false,
    coverStyle: 'bar',
    lineHeight: 1.5,
    baseFontPt: 10,
  },
  academic_clean: {
    id: 'academic_clean',
    headingFont: 'serif',
    bodyFont: 'serif',
    headingCss: '"Times New Roman", Georgia, Cambria, Times, serif',
    bodyCss: '"Times New Roman", Georgia, Cambria, Times, serif',
    monoCss: 'ui-monospace, "Courier New", Courier, monospace',
    inkHex: '#111827',
    inkRgb: { r: 0.067, g: 0.094, b: 0.153 },
    mutedHex: '#4b5563',
    mutedRgb: { r: 0.294, g: 0.333, b: 0.388 },
    borderHex: '#d1d5db',
    borderRgb: { r: 0.82, g: 0.835, b: 0.859 },
    surfaceTintHex: '#f9fafb',
    surfaceTintRgb: { r: 0.976, g: 0.98, b: 0.984 },
    codeBgHex: '#f3f4f6',
    codeBgRgb: { r: 0.953, g: 0.957, b: 0.965 },
    codeBorderHex: '#d1d5db',
    codeBorderRgb: { r: 0.82, g: 0.835, b: 0.859 },
    codeTextHex: '#111827',
    codeTextRgb: { r: 0.067, g: 0.094, b: 0.153 },
    quoteBgHex: '#f9fafb',
    quoteBgRgb: { r: 0.976, g: 0.98, b: 0.984 },
    tableZebraHex: '#f3f4f6',
    tableZebraRgb: { r: 0.953, g: 0.957, b: 0.965 },
    headingUnderline: true,
    coverStyle: 'centered',
    lineHeight: 1.58,
    baseFontPt: 10.5,
  },
  technical_spec: {
    id: 'technical_spec',
    headingFont: 'sans',
    bodyFont: 'sans',
    headingCss: '"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif',
    bodyCss: '"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif',
    monoCss: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    inkHex: '#18181b',
    inkRgb: { r: 0.094, g: 0.094, b: 0.106 },
    mutedHex: '#52525b',
    mutedRgb: { r: 0.322, g: 0.322, b: 0.357 },
    borderHex: '#d4d4d8',
    borderRgb: { r: 0.831, g: 0.831, b: 0.847 },
    surfaceTintHex: '#f4f4f5',
    surfaceTintRgb: { r: 0.957, g: 0.957, b: 0.961 },
    codeBgHex: '#f4f4f5',
    codeBgRgb: { r: 0.957, g: 0.957, b: 0.961 },
    codeBorderHex: '#d4d4d8',
    codeBorderRgb: { r: 0.831, g: 0.831, b: 0.847 },
    codeTextHex: '#18181b',
    codeTextRgb: { r: 0.094, g: 0.094, b: 0.106 },
    quoteBgHex: '#fafafa',
    quoteBgRgb: { r: 0.98, g: 0.98, b: 0.98 },
    tableZebraHex: '#f4f4f5',
    tableZebraRgb: { r: 0.957, g: 0.957, b: 0.961 },
    headingUnderline: true,
    coverStyle: 'spec',
    lineHeight: 1.46,
    baseFontPt: 9.8,
  },
};

export const DEFAULT_EXPORT_OPTIONS: PrintExportOptions = {
  theme: 'editorial_serif',
  paperSize: 'a4',
  orientation: 'portrait',
  marginPreset: 'normal',
  customMarginMm: 20,
  fontScalePercent: 100,
  accentHex: ACCENT_SWATCHES[0].hex,
  headerTitle: 'Lumi Editorial Print Sheet',
  footerNote: 'Prepared locally in your browser — clean vector print edition',
  showPageNumbers: true,
  filename: 'product-release-memo.pdf',
};

const SAMPLE_HTML: Record<SampleId, string> = {
  release_memo: `<article>
  <h1>Product Release Memo: Print Studio v2.4</h1>
  <p><strong>Date:</strong> March 18, 2026 &nbsp;|&nbsp; <strong>Owner:</strong> Document Platform Team &nbsp;|&nbsp; <strong>Status:</strong> Ready for Rollout</p>
  <p>This release introduces a zero-server HTML sanitization and print pagination pipeline. Teams can paste exported reports, internal memos, or clean web articles and convert them directly into print-ready PDF sheets with predictable margins and balanced typography.</p>
  <blockquote>
    <p>Every rendered element passes through a strict declarative AST parser—scripts, inline styles, iframes, and event handlers are stripped before layout begins.</p>
  </blockquote>
  <h2>Key Improvements</h2>
  <ul>
    <li><strong>Four print themes:</strong> Editorial Serif, Modern Sans, Academic Clean, and Technical Spec.</li>
    <li><strong>Smart table pagination:</strong> Repeated header rows with subtle zebra striping across page breaks.</li>
    <li><strong>Custom layout presets:</strong> Switch between A4 and US Letter in portrait or landscape orientation with narrow, normal, wide, or custom millimeter margins.</li>
    <li><strong>Dual export workflow:</strong> Generate instant vector PDFs via <code>pdf-lib</code> or invoke browser Print-to-PDF for full Unicode scripts.</li>
  </ul>
  <hr />
  <h2>Rollout Checklist</h2>
  <ol>
    <li>Verify automated parser tests cover script, style, SVG, and <code>on*</code> attribute stripping.</li>
    <li>Confirm running headers and <code>Page X of Y</code> footers align inside custom margins.</li>
    <li>Publish internal documentation link: <a href="/docs/print-studio">Print Studio Reference Guide</a>.</li>
  </ol>
</article>`,

  quarterly_report: `<article>
  <h1>Q1 Operational Summary Report</h1>
  <p><strong>Reporting Period:</strong> January 1 – March 31, 2026 &nbsp;|&nbsp; <strong>Prepared By:</strong> Finance &amp; Operations</p>
  <p>First-quarter performance exceeded plan across all regional units. Disciplined cloud spend and self-service tooling lifted operating margin while support ticket response time dropped by 24 percent.</p>
  <h2>Regional Performance Breakdown</h2>
  <table>
    <thead>
      <tr>
        <th>Region</th>
        <th>Revenue ($K)</th>
        <th>Target ($K)</th>
        <th>Attainment</th>
        <th>Margin</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>North America</td>
        <td>1,420</td>
        <td>1,350</td>
        <td>105.2%</td>
        <td>31.4%</td>
      </tr>
      <tr>
        <td>Europe (EMEA)</td>
        <td>980</td>
        <td>940</td>
        <td>104.3%</td>
        <td>28.8%</td>
      </tr>
      <tr>
        <td>Asia-Pacific</td>
        <td>760</td>
        <td>720</td>
        <td>105.6%</td>
        <td>27.1%</td>
      </tr>
      <tr>
        <td>Latin America</td>
        <td>310</td>
        <td>320</td>
        <td>96.9%</td>
        <td>22.5%</td>
      </tr>
    </tbody>
  </table>
  <h2>Executive Highlights</h2>
  <ul>
    <li><strong>Total revenue:</strong> $3,470K versus $3,330K plan (+4.2% variance).</li>
    <li><strong>Customer retention:</strong> Net dollar retention reached 114% driven by team tier renewals.</li>
    <li><strong>Cost discipline:</strong> Infrastructure unit cost declined 11% after moving document rendering client-side.</li>
  </ul>
  <blockquote>
    <p><em>Outlook for Q2:</em> Focus shifts to enterprise onboarding templates, batch PDF print styles, and localized reporting packs.</p>
  </blockquote>
  <p>For reconciliation notes, contact <a href="mailto:finance@runlumi.app">finance@runlumi.app</a>.</p>
</article>`,

  api_quickstart: `<article>
  <h1>API Quickstart Guide: Webhook Delivery</h1>
  <p>Use signed webhooks to receive real-time job notifications when PDF conversion pipelines finish processing. All webhook payloads are delivered over HTTPS with an HMAC-SHA256 signature header.</p>
  <h2>1. Subscribe an Endpoint</h2>
  <p>Create a POST endpoint on your server and verify the <code>X-Signature-256</code> header before parsing JSON payloads.</p>
  <pre><code class="language-ts">import { createHmac, timingSafeEqual } from 'node:crypto';

export function verifySignature(rawBody: string, header: string, secret: string): boolean {
  const expected = 'sha256=' + createHmac('sha256', secret).update(rawBody).digest('hex');
  return timingSafeEqual(Buffer.from(expected), Buffer.from(header));
}</code></pre>
  <h2>2. Supported Event Types</h2>
  <table>
    <thead>
      <tr>
        <th>Event</th>
        <th>Trigger Condition</th>
        <th>Retry Window</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>job.queued</code></td>
        <td>Document accepted into rendering queue</td>
        <td>Up to 15 min</td>
      </tr>
      <tr>
        <td><code>job.completed</code></td>
        <td>Clean print-ready PDF archive finalized</td>
        <td>Up to 24 hours</td>
      </tr>
      <tr>
        <td><code>job.failed</code></td>
        <td>Input exceeded parser bounds or timeout</td>
        <td>Up to 6 hours</td>
      </tr>
    </tbody>
  </table>
  <h2>3. Best Practices</h2>
  <ol>
    <li>Return HTTP <code>200</code> within 5 seconds before running downstream database writes.</li>
    <li>Deduplicate deliveries using the unique <code>event_id</code> field in each payload.</li>
    <li>Rotate signing secrets quarterly using the <a href="/docs/security/webhooks">webhook rotation guide</a>.</li>
  </ol>
</article>`,
};

export function getSampleDocument(id: SampleId): string {
  return SAMPLE_HTML[id];
}

export function mmToPt(mm: number): number {
  return (mm * 72) / 25.4;
}

export function resolveMarginMm(options: Pick<PrintExportOptions, 'marginPreset' | 'customMarginMm'>): number {
  if (options.marginPreset === 'custom') {
    const val = Number.isFinite(options.customMarginMm) ? options.customMarginMm : MARGIN_PRESET_MM.normal;
    return Math.min(MAX_MARGIN_MM, Math.max(MIN_MARGIN_MM, Math.round(val)));
  }
  return MARGIN_PRESET_MM[options.marginPreset];
}

export function computePageDimensionsPt(
  paperSize: PaperSizeId,
  orientation: OrientationId,
): { widthPt: number; heightPt: number; widthMm: number; heightMm: number } {
  const spec = PAPER_DIMENSIONS_MM[paperSize];
  const widthMm = orientation === 'landscape' ? spec.heightMm : spec.widthMm;
  const heightMm = orientation === 'landscape' ? spec.widthMm : spec.heightMm;
  return {
    widthMm,
    heightMm,
    widthPt: mmToPt(widthMm),
    heightPt: mmToPt(heightMm),
  };
}

export function isValidHexColor(hex: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(hex.trim());
}

export function hexToRgbTuple(hex: string, fallback: RgbTuple = ACCENT_SWATCHES[0].rgb): RgbTuple {
  const trimmed = hex.trim();
  if (!isValidHexColor(trimmed)) return fallback;
  const r = parseInt(trimmed.slice(1, 3), 16) / 255;
  const g = parseInt(trimmed.slice(3, 5), 16) / 255;
  const b = parseInt(trimmed.slice(5, 7), 16) / 255;
  return { r, g, b };
}

export function darkenRgb(rgb: RgbTuple, factor = 0.72): RgbTuple {
  return {
    r: Math.max(0, Math.min(1, rgb.r * factor)),
    g: Math.max(0, Math.min(1, rgb.g * factor)),
    b: Math.max(0, Math.min(1, rgb.b * factor)),
  };
}

export function sanitizePdfFilename(raw: string, fallback = 'print-document.pdf'): string {
  const cleaned = raw
    .trim()
    .replace(/[/\\:*?"<>|\x00-\x1f]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, MAX_FILENAME_LENGTH);
  if (!cleaned) return fallback;
  const lower = cleaned.toLowerCase();
  if (lower.endsWith('.pdf')) return cleaned;
  return `${cleaned}.pdf`;
}

export function validateExportOptions(
  html: string,
  options: PrintExportOptions,
): ValidationErrorCode[] {
  const errors: ValidationErrorCode[] = [];
  if (!html.trim()) {
    errors.push('empty_html');
  } else if (html.length > MAX_HTML_CHARS) {
    errors.push('too_long');
  }
  if (options.marginPreset === 'custom') {
    if (
      !Number.isFinite(options.customMarginMm) ||
      options.customMarginMm < MIN_MARGIN_MM ||
      options.customMarginMm > MAX_MARGIN_MM
    ) {
      errors.push('margin_range');
    }
  }
  if (
    !Number.isFinite(options.fontScalePercent) ||
    options.fontScalePercent < MIN_FONT_SCALE ||
    options.fontScalePercent > MAX_FONT_SCALE
  ) {
    errors.push('font_scale_range');
  }
  if (!isValidHexColor(options.accentHex)) {
    errors.push('accent_invalid');
  }
  return errors;
}

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  copy: '©',
  reg: '®',
  trade: '™',
  times: '×',
  divide: '÷',
  euro: '€',
  pound: '£',
  yen: '¥',
  cent: '¢',
  sect: '§',
  para: '¶',
  bull: '•',
  middot: '·',
  laquo: '«',
  raquo: '»',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  deg: '°',
  plusmn: '±',
  ne: '≠',
  le: '≤',
  ge: '≥',
  rarr: '→',
  larr: '←',
  uarr: '↑',
  darr: '↓',
  check: '✓',
};

export function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x[0-9a-fA-F]{1,6}|#[0-9]{1,7}|[a-zA-Z]{2,12});/g, (full, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = parseInt(entity.slice(2), 16);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch {
          return '';
        }
      }
      return full;
    }
    if (entity.startsWith('#')) {
      const code = parseInt(entity.slice(1), 10);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch {
          return '';
        }
      }
      return full;
    }
    const lower = entity.toLowerCase();
    return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, lower)
      ? NAMED_ENTITIES[lower]
      : full;
  });
}

const VOID_TAGS: ReadonlySet<string> = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

const UNSAFE_RAW_TAGS: ReadonlySet<string> = new Set([
  'script',
  'style',
  'iframe',
  'svg',
  'object',
  'embed',
  'noscript',
  'template',
  'canvas',
  'math',
]);

const SAFE_URL_PROTOCOLS: readonly string[] = ['http:', 'https:', 'mailto:', 'tel:'];

function sanitizeHref(rawHref: string): { href: string; unsafe: boolean } {
  const trimmed = decodeHtmlEntities(rawHref).replace(/[\x00-\x1f\s]+/g, '').trim();
  if (!trimmed) return { href: '', unsafe: false };
  // Allow fragment & relative paths
  if (trimmed.startsWith('#') || trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('../')) {
    return { href: decodeHtmlEntities(rawHref).trim(), unsafe: false };
  }
  const lower = trimmed.toLowerCase();
  if (SAFE_URL_PROTOCOLS.some((proto) => lower.startsWith(proto))) {
    return { href: decodeHtmlEntities(rawHref).trim(), unsafe: false };
  }
  // Any explicit scheme (javascript:, vbscript:, data:, file:, etc.) is unsafe
  if (/^[a-z][a-z0-9+.-]*:/i.test(lower)) {
    return { href: '', unsafe: true };
  }
  // Plain relative path like "docs/guide.html"
  return { href: decodeHtmlEntities(rawHref).trim(), unsafe: false };
}

interface ParsedTagAttrs {
  attrs: Record<string, string>;
  eventHandlerCount: number;
}

function parseTagAttributes(attrString: string): ParsedTagAttrs {
  const attrs: Record<string, string> = {};
  let eventHandlerCount = 0;
  const re = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null = re.exec(attrString);
  while (match !== null) {
    const rawName = match[1].toLowerCase();
    const rawVal = match[2] ?? match[3] ?? match[4] ?? '';
    if (rawName.startsWith('on')) {
      eventHandlerCount += 1;
    } else if (rawName === 'href' || rawName === 'class' || rawName === 'lang') {
      attrs[rawName] = rawVal;
    } else if (rawName === 'srcdoc' || rawName === 'formaction' || rawName === 'xlink:href') {
      // Strip potentially dangerous attributes silently
    } else {
      attrs[rawName] = rawVal;
    }
    match = re.exec(attrString);
  }
  return { attrs, eventHandlerCount };
}

type HtmlToken =
  | { kind: 'text'; value: string }
  | { kind: 'open'; tag: string; attrs: Record<string, string>; selfClosing: boolean }
  | { kind: 'close'; tag: string };

function tokenizeAndSanitize(html: string): {
  tokens: HtmlToken[];
  extractedTitle: string;
  sanitize: SanitizeStats;
} {
  const sanitize: SanitizeStats = {
    strippedScriptCount: 0,
    strippedStyleCount: 0,
    strippedIframeCount: 0,
    strippedSvgCount: 0,
    strippedOtherCount: 0,
    strippedEventHandlerCount: 0,
    strippedUnsafeUrlCount: 0,
    totalUnsafeTagsStripped: 0,
  };

  let extractedTitle = '';
  const tokens: HtmlToken[] = [];

  const recordUnsafeTag = (tag: string) => {
    if (tag === 'script') sanitize.strippedScriptCount += 1;
    else if (tag === 'style') sanitize.strippedStyleCount += 1;
    else if (tag === 'iframe') sanitize.strippedIframeCount += 1;
    else if (tag === 'svg') sanitize.strippedSvgCount += 1;
    else sanitize.strippedOtherCount += 1;
  };

  // Strip HTML comments safely first
  const withoutComments = html.replace(/<!--[\s\S]*?-->/g, '');
  let i = 0;
  const len = withoutComments.length;

  const findClosingTagEnd = (startIdx: number, tagName: string): number => {
    const closeRe = new RegExp(`</\\s*${tagName}\\s*>`, 'gi');
    closeRe.lastIndex = startIdx;
    const found = closeRe.exec(withoutComments);
    if (!found) return len;
    return found.index + found[0].length;
  };

  while (i < len) {
    const lt = withoutComments.indexOf('<', i);
    if (lt === -1) {
      const rest = withoutComments.slice(i);
      if (rest) tokens.push({ kind: 'text', value: rest });
      break;
    }

    if (lt > i) {
      tokens.push({ kind: 'text', value: withoutComments.slice(i, lt) });
    }

    // Handle doctype / processing instructions
    if (withoutComments.startsWith('<!', lt) || withoutComments.startsWith('<?', lt)) {
      const gt = withoutComments.indexOf('>', lt + 2);
      i = gt === -1 ? len : gt + 1;
      continue;
    }

    // Match closing tag
    const closeMatch = /^<\/\s*([a-zA-Z][a-zA-Z0-9-]*)\s*>/.exec(withoutComments.slice(lt));
    if (closeMatch) {
      const tag = closeMatch[1].toLowerCase();
      tokens.push({ kind: 'close', tag });
      i = lt + closeMatch[0].length;
      continue;
    }

    // Match opening tag
    const openMatch = /^<\s*([a-zA-Z][a-zA-Z0-9-]*)(\s+(?:[^"'<>]|"[^"]*"|'[^']*')*)?\s*(\/?)>/.exec(
      withoutComments.slice(lt),
    );
    if (openMatch) {
      const tag = openMatch[1].toLowerCase();
      const attrRaw = openMatch[2] ?? '';
      const selfClosing = openMatch[3] === '/' || VOID_TAGS.has(tag);
      const parsedAttrs = parseTagAttributes(attrRaw);
      sanitize.strippedEventHandlerCount += parsedAttrs.eventHandlerCount;

      const afterOpen = lt + openMatch[0].length;

      // Capture <title> text from <head> without rendering it as body text
      if (tag === 'title' && !selfClosing) {
        const closeRe = /<\/\s*title\s*>/gi;
        closeRe.lastIndex = afterOpen;
        const found = closeRe.exec(withoutComments);
        if (found) {
          const titleRaw = withoutComments.slice(afterOpen, found.index);
          if (!extractedTitle) {
            extractedTitle = decodeHtmlEntities(titleRaw).replace(/\s+/g, ' ').trim();
          }
          i = found.index + found[0].length;
        } else {
          i = len;
        }
        continue;
      }

      // Strip unsafe raw elements and their entire inner subtree
      if (UNSAFE_RAW_TAGS.has(tag)) {
        recordUnsafeTag(tag);
        if (selfClosing) {
          i = afterOpen;
        } else {
          i = findClosingTagEnd(afterOpen, tag);
        }
        continue;
      }

      // Ignore <head> metadata blocks except extracting <title> inside
      if (tag === 'head' && !selfClosing) {
        const headEnd = findClosingTagEnd(afterOpen, 'head');
        const headInner = withoutComments.slice(afterOpen, headEnd);
        const titleMatch = /<\s*title[^>]*>([\s\S]*?)<\/\s*title\s*>/i.exec(headInner);
        if (titleMatch && !extractedTitle) {
          extractedTitle = decodeHtmlEntities(titleMatch[1]).replace(/\s+/g, ' ').trim();
        }
        // Also count any <script>/<style> stripped inside <head>
        const scriptMatches = headInner.match(/<\s*script\b/gi);
        const styleMatches = headInner.match(/<\s*style\b/gi);
        if (scriptMatches) sanitize.strippedScriptCount += scriptMatches.length;
        if (styleMatches) sanitize.strippedStyleCount += styleMatches.length;
        i = headEnd;
        continue;
      }

      tokens.push({
        kind: 'open',
        tag,
        attrs: parsedAttrs.attrs,
        selfClosing,
      });
      i = afterOpen;
      continue;
    }

    // Stray '<' treated as literal text
    tokens.push({ kind: 'text', value: '<' });
    i = lt + 1;
  }

  sanitize.totalUnsafeTagsStripped =
    sanitize.strippedScriptCount +
    sanitize.strippedStyleCount +
    sanitize.strippedIframeCount +
    sanitize.strippedSvgCount +
    sanitize.strippedOtherCount;

  return { tokens, extractedTitle, sanitize };
}

function normalizeInlineWhitespace(raw: string): string {
  return decodeHtmlEntities(raw).replace(/\s+/g, ' ');
}

function trimInlineRuns(runs: InlineRun[]): InlineRun[] {
  const result: InlineRun[] = [];
  for (const run of runs) {
    if (run.type === 'text') {
      if (!run.value) continue;
      const prev = result[result.length - 1];
      if (prev && prev.type === 'text') {
        prev.value += run.value;
      } else {
        result.push({ type: 'text', value: run.value });
      }
    } else if (run.type === 'code') {
      if (run.value) result.push(run);
    } else {
      const inner = trimInlineRuns(run.children);
      if (inner.length > 0) {
        if (run.type === 'link') {
          result.push({ type: 'link', href: run.href, children: inner });
        } else {
          result.push({ type: run.type, children: inner });
        }
      }
    }
  }
  while (result.length > 0 && result[0].type === 'text') {
    const trimmed = result[0].value.replace(/^\s+/, '');
    if (!trimmed) result.shift();
    else {
      result[0] = { type: 'text', value: trimmed };
      break;
    }
  }
  while (result.length > 0 && result[result.length - 1].type === 'text') {
    const lastIdx = result.length - 1;
    const trimmed = (result[lastIdx] as { type: 'text'; value: string }).value.replace(/\s+$/, '');
    if (!trimmed) result.pop();
    else {
      result[lastIdx] = { type: 'text', value: trimmed };
      break;
    }
  }
  return result;
}

const BLOCK_TAGS: ReadonlySet<string> = new Set([
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'hr',
  'div',
  'section',
  'article',
  'main',
  'header',
  'footer',
  'aside',
  'nav',
  'figure',
  'figcaption',
]);

function extractRawText(tokens: readonly HtmlToken[], startIdx: number, closeTag: string): {
  text: string;
  nextIdx: number;
} {
  let text = '';
  let idx = startIdx;
  while (idx < tokens.length) {
    const tok = tokens[idx];
    if (tok.kind === 'close' && tok.tag === closeTag) {
      return { text, nextIdx: idx + 1 };
    }
    if (tok.kind === 'text') {
      text += decodeHtmlEntities(tok.value);
    } else if (tok.kind === 'open' && tok.tag === 'br') {
      text += '\n';
    }
    idx += 1;
  }
  return { text, nextIdx: idx };
}

function parseCodeLanguage(attrs: Record<string, string>): string {
  const cls = attrs.class ?? '';
  const match = /(?:^|\s)(?:language|lang)-([a-zA-Z0-9_+-]+)/.exec(cls);
  return match ? match[1].toLowerCase() : '';
}

export function parseHtmlDocument(rawHtml: string): ParsedHtmlDocument {
  const bounded = rawHtml.slice(0, MAX_HTML_CHARS + 100);
  const { tokens, extractedTitle, sanitize } = tokenizeAndSanitize(bounded);

  let pos = 0;

  const parseInlineUntil = (
    stopTags: ReadonlySet<string>,
    insideLink = false,
    consumeStop = true,
  ): InlineRun[] => {
    const runs: InlineRun[] = [];
    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.kind === 'close' && stopTags.has(tok.tag)) {
        if (consumeStop) pos += 1;
        break;
      }
      if (tok.kind === 'open' && BLOCK_TAGS.has(tok.tag) && !stopTags.has(tok.tag)) {
        // Stop implicit inline sequence before a block tag starts
        break;
      }
      if (tok.kind === 'close' && BLOCK_TAGS.has(tok.tag)) {
        break;
      }
      if (tok.kind === 'text') {
        pos += 1;
        const txt = normalizeInlineWhitespace(tok.value);
        if (txt) runs.push({ type: 'text', value: txt });
        continue;
      }
      if (tok.kind === 'open') {
        const tag = tok.tag;
        pos += 1;
        if (tag === 'br') {
          runs.push({ type: 'text', value: ' ' });
          continue;
        }
        if (tag === 'strong' || tag === 'b') {
          const inner = parseInlineUntil(new Set([tag, ...stopTags]), insideLink, true);
          if (inner.length > 0) runs.push({ type: 'bold', children: inner });
          continue;
        }
        if (tag === 'em' || tag === 'i') {
          const inner = parseInlineUntil(new Set([tag, ...stopTags]), insideLink, true);
          if (inner.length > 0) runs.push({ type: 'italic', children: inner });
          continue;
        }
        if (tag === 'code' || tag === 'kbd' || tag === 'samp') {
          const extracted = extractRawText(tokens, pos, tag);
          pos = extracted.nextIdx;
          if (extracted.text) {
            runs.push({ type: 'code', value: extracted.text.replace(/\s+/g, ' ').trim() });
          }
          continue;
        }
        if (tag === 'a' && !insideLink) {
          const hrefResult = sanitizeHref(tok.attrs.href ?? '');
          if (hrefResult.unsafe) sanitize.strippedUnsafeUrlCount += 1;
          const inner = parseInlineUntil(new Set(['a', ...stopTags]), true, true);
          if (inner.length > 0) {
            if (hrefResult.href) {
              runs.push({ type: 'link', href: hrefResult.href, children: inner });
            } else {
              runs.push(...inner);
            }
          }
          continue;
        }
        // Unwrap other inline tags (span, small, mark, sup, sub, etc.)
        if (!tok.selfClosing) {
          const inner = parseInlineUntil(new Set([tag, ...stopTags]), insideLink, true);
          runs.push(...inner);
        }
        continue;
      }
      // Stray close tag
      pos += 1;
    }
    return trimInlineRuns(runs);
  };

  const parseListBlock = (ordered: boolean, listTag: string): BlockNode => {
    const items: InlineRun[][] = [];
    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.kind === 'close' && tok.tag === listTag) {
        pos += 1;
        break;
      }
      if (tok.kind === 'open' && tok.tag === 'li') {
        pos += 1;
        const itemRuns: InlineRun[] = [];
        while (pos < tokens.length) {
          const cur = tokens[pos];
          if (cur.kind === 'close' && (cur.tag === 'li' || cur.tag === listTag)) {
            if (cur.tag === 'li') pos += 1;
            break;
          }
          if (cur.kind === 'open' && (cur.tag === 'li' || cur.tag === 'ul' || cur.tag === 'ol')) {
            break;
          }
          if (cur.kind === 'open' && (cur.tag === 'p' || cur.tag === 'div')) {
            pos += 1;
            continue;
          }
          if (cur.kind === 'close' && (cur.tag === 'p' || cur.tag === 'div')) {
            pos += 1;
            if (itemRuns.length > 0) itemRuns.push({ type: 'text', value: ' ' });
            continue;
          }
          const beforePos = pos;
          const chunk = parseInlineUntil(new Set(['li', listTag, 'p', 'div']), false, false);
          if (chunk.length > 0) {
            itemRuns.push(...chunk);
          }
          if (pos === beforePos) {
            // Break if hitting an unexpected block close tag outside this list
            if (cur.kind === 'close' && BLOCK_TAGS.has(cur.tag)) {
              break;
            }
            pos += 1;
          }
        }
        const trimmed = trimInlineRuns(itemRuns);
        if (trimmed.length > 0) {
          items.push(trimmed);
        }
        continue;
      }
      if (tok.kind === 'close' && tok.tag === 'li') {
        pos += 1;
        continue;
      }
      if (tok.kind === 'close' && BLOCK_TAGS.has(tok.tag)) {
        break;
      }
      pos += 1;
    }
    return { type: 'list', ordered, items };
  };

  const parseTableBlock = (): BlockNode => {
    const headers: InlineRun[][] = [];
    const rows: InlineRun[][][] = [];
    let inHead = false;
    let hasHeader = false;

    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.kind === 'close' && tok.tag === 'table') {
        pos += 1;
        break;
      }
      if (tok.kind === 'open' && tok.tag === 'thead') {
        inHead = true;
        pos += 1;
        continue;
      }
      if (tok.kind === 'close' && tok.tag === 'thead') {
        inHead = false;
        pos += 1;
        continue;
      }
      if (tok.kind === 'open' && tok.tag === 'tr') {
        pos += 1;
        const rowCells: InlineRun[][] = [];
        let sawTh = false;
        while (pos < tokens.length) {
          const inner = tokens[pos];
          if (inner.kind === 'close' && (inner.tag === 'tr' || inner.tag === 'table')) {
            if (inner.tag === 'tr') pos += 1;
            break;
          }
          if (inner.kind === 'open' && (inner.tag === 'th' || inner.tag === 'td')) {
            const cellTag = inner.tag;
            if (cellTag === 'th') sawTh = true;
            pos += 1;
            const cellRuns: InlineRun[] = [];
            while (pos < tokens.length) {
              const ct = tokens[pos];
              if (ct.kind === 'close' && (ct.tag === cellTag || ct.tag === 'tr' || ct.tag === 'table')) {
                if (ct.tag === cellTag) pos += 1;
                break;
              }
              if (ct.kind === 'open' && (ct.tag === 'th' || ct.tag === 'td' || ct.tag === 'tr')) {
                break;
              }
              if (ct.kind === 'open' && (ct.tag === 'p' || ct.tag === 'div')) {
                pos += 1;
                continue;
              }
              if (ct.kind === 'close' && (ct.tag === 'p' || ct.tag === 'div')) {
                pos += 1;
                if (cellRuns.length > 0) cellRuns.push({ type: 'text', value: ' ' });
                continue;
              }
              const beforePos = pos;
              const chunk = parseInlineUntil(new Set([cellTag, 'tr', 'table', 'p', 'div']), false, false);
              if (chunk.length > 0) {
                cellRuns.push(...chunk);
              }
              if (pos === beforePos) {
                if (ct.kind === 'close' && BLOCK_TAGS.has(ct.tag)) {
                  break;
                }
                pos += 1;
              }
            }
            rowCells.push(trimInlineRuns(cellRuns));
            continue;
          }
          pos += 1;
        }
        if (rowCells.length > 0) {
          if ((inHead || (sawTh && headers.length === 0)) && headers.length === 0) {
            headers.push(...rowCells);
            hasHeader = true;
          } else {
            rows.push(rowCells);
          }
        }
        continue;
      }
      pos += 1;
    }

    // Normalize column count across header and rows
    const colCount = Math.max(
      headers.length,
      ...rows.map((r) => r.length),
      0,
    );
    const paddedHeaders: InlineRun[][] = hasHeader
      ? Array.from({ length: colCount }, (_, idx) => headers[idx] ?? [])
      : [];
    const paddedRows: InlineRun[][][] = rows.map((r) =>
      Array.from({ length: colCount }, (_, idx) => r[idx] ?? []),
    );

    return {
      type: 'table',
      headers: paddedHeaders,
      rows: paddedRows,
      hasHeader,
    };
  };

  const parseBlocksUntil = (stopTags: ReadonlySet<string>): BlockNode[] => {
    const blocks: BlockNode[] = [];
    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.kind === 'close' && stopTags.has(tok.tag)) {
        pos += 1;
        break;
      }
      if (tok.kind === 'text') {
        if (!tok.value.trim()) {
          pos += 1;
          continue;
        }
        const runs = parseInlineUntil(stopTags);
        if (runs.length > 0) {
          blocks.push({ type: 'paragraph', children: runs });
        }
        continue;
      }
      if (tok.kind === 'open') {
        const tag = tok.tag;
        if (tag === 'hr') {
          pos += 1;
          blocks.push({ type: 'hr' });
          continue;
        }
        if (/^h[1-6]$/.test(tag)) {
          const level = parseInt(tag[1], 10) as 1 | 2 | 3 | 4 | 5 | 6;
          pos += 1;
          const runs = parseInlineUntil(new Set([tag]));
          if (runs.length > 0) {
            blocks.push({ type: 'heading', level, children: runs });
          }
          continue;
        }
        if (tag === 'p') {
          pos += 1;
          const runs = parseInlineUntil(new Set(['p']));
          if (runs.length > 0) {
            blocks.push({ type: 'paragraph', children: runs });
          }
          continue;
        }
        if (tag === 'ul' || tag === 'ol') {
          pos += 1;
          const listBlock = parseListBlock(tag === 'ol', tag);
          if (listBlock.type === 'list' && listBlock.items.length > 0) {
            blocks.push(listBlock);
          }
          continue;
        }
        if (tag === 'blockquote') {
          pos += 1;
          const innerBlocks = parseBlocksUntil(new Set(['blockquote']));
          if (innerBlocks.length > 0) {
            blocks.push({ type: 'blockquote', blocks: innerBlocks });
          }
          continue;
        }
        if (tag === 'pre') {
          pos += 1;
          let language = parseCodeLanguage(tok.attrs);
          // Unwrap optional immediate <code> child to read its language class
          if (pos < tokens.length) {
            const nextTok = tokens[pos];
            if (nextTok.kind === 'open' && nextTok.tag === 'code') {
              if (!language) language = parseCodeLanguage(nextTok.attrs);
              pos += 1;
            }
          }
          const extracted = extractRawText(tokens, pos, 'pre');
          pos = extracted.nextIdx;
          const cleaned = extracted.text.replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '');
          if (cleaned) {
            blocks.push({ type: 'code', language, value: cleaned });
          }
          continue;
        }
        if (tag === 'table') {
          pos += 1;
          const tbl = parseTableBlock();
          if (
            tbl.type === 'table' &&
            (tbl.headers.length > 0 || tbl.rows.length > 0)
          ) {
            blocks.push(tbl);
          }
          continue;
        }
        if (tag === 'br') {
          pos += 1;
          continue;
        }
        if (BLOCK_TAGS.has(tag) || tag === 'body' || tag === 'html') {
          pos += 1;
          if (!tok.selfClosing) {
            const nested = parseBlocksUntil(new Set([tag, ...stopTags]));
            blocks.push(...nested);
          }
          continue;
        }
        // Inline element at top-level -> wrap in paragraph
        const runs = parseInlineUntil(stopTags);
        if (runs.length > 0) {
          blocks.push({ type: 'paragraph', children: runs });
        }
        continue;
      }
      pos += 1;
    }
    return blocks;
  };

  const blocks = parseBlocksUntil(new Set());
  const title = extractedTitle || extractFirstHeading(blocks) || 'Print Document';

  return { title, blocks, sanitize };
}

export function flattenInlineToText(runs: readonly InlineRun[]): string {
  return runs
    .map((run) => {
      if (run.type === 'text' || run.type === 'code') return run.value;
      return flattenInlineToText(run.children);
    })
    .join('');
}

export function extractFirstHeading(blocks: readonly BlockNode[]): string {
  for (const block of blocks) {
    if (block.type === 'heading') {
      const txt = flattenInlineToText(block.children).trim();
      if (txt) return txt;
    }
  }
  return '';
}

function countLinksInRuns(runs: readonly InlineRun[]): number {
  let count = 0;
  for (const run of runs) {
    if (run.type === 'link') {
      count += 1;
      count += countLinksInRuns(run.children);
    } else if (run.type === 'bold' || run.type === 'italic') {
      count += countLinksInRuns(run.children);
    }
  }
  return count;
}

export function buildPlainTextSummary(blocks: readonly BlockNode[]): string {
  const parts: string[] = [];
  const visit = (nodes: readonly BlockNode[]) => {
    for (const block of nodes) {
      switch (block.type) {
        case 'heading':
          parts.push(flattenInlineToText(block.children));
          break;
        case 'paragraph':
          parts.push(flattenInlineToText(block.children));
          break;
        case 'list':
          block.items.forEach((item, idx) => {
            const prefix = block.ordered ? `${idx + 1}. ` : '- ';
            parts.push(`${prefix}${flattenInlineToText(item)}`);
          });
          break;
        case 'blockquote':
          visit(block.blocks);
          break;
        case 'code':
          parts.push(block.value);
          break;
        case 'table':
          if (block.hasHeader && block.headers.length > 0) {
            parts.push(block.headers.map((c) => flattenInlineToText(c)).join(' | '));
          }
          for (const row of block.rows) {
            parts.push(row.map((c) => flattenInlineToText(c)).join(' | '));
          }
          break;
        case 'hr':
          parts.push('---');
          break;
      }
    }
  };
  visit(blocks);
  return parts.join('\n\n').trim();
}

export function computeDocumentStats(
  doc: ParsedHtmlDocument,
  options: PrintExportOptions,
): DocumentStats {
  let headings = 0;
  let paragraphs = 0;
  let tables = 0;
  let codeBlocks = 0;
  let listItems = 0;
  let links = 0;

  const visit = (blocks: readonly BlockNode[]) => {
    for (const b of blocks) {
      switch (b.type) {
        case 'heading':
          headings += 1;
          links += countLinksInRuns(b.children);
          break;
        case 'paragraph':
          paragraphs += 1;
          links += countLinksInRuns(b.children);
          break;
        case 'table':
          tables += 1;
          for (const cell of b.headers) links += countLinksInRuns(cell);
          for (const row of b.rows) {
            for (const cell of row) links += countLinksInRuns(cell);
          }
          break;
        case 'code':
          codeBlocks += 1;
          break;
        case 'list':
          listItems += b.items.length;
          for (const item of b.items) links += countLinksInRuns(item);
          break;
        case 'blockquote':
          visit(b.blocks);
          break;
        case 'hr':
          break;
      }
    }
  };

  visit(doc.blocks);
  const plain = buildPlainTextSummary(doc.blocks);
  const wordList = plain.split(/\s+/).filter(Boolean);
  const words = wordList.length;
  const chars = plain.length;
  const readingTimeMinutes = Math.max(1, Math.ceil(words / 220));

  const pageDims = computePageDimensionsPt(options.paperSize, options.orientation);
  const marginPt = mmToPt(resolveMarginMm(options));
  const theme = THEME_CONFIGS[options.theme];
  const scale = Math.min(MAX_FONT_SCALE, Math.max(MIN_FONT_SCALE, options.fontScalePercent)) / 100;
  const usableW = Math.max(120, pageDims.widthPt - marginPt * 2);
  const usableH = Math.max(160, pageDims.heightPt - marginPt * 2 - 36);
  const bodySize = theme.baseFontPt * scale;
  const lineH = bodySize * theme.lineHeight;
  const avgCharsPerLine = Math.max(28, Math.floor(usableW / (bodySize * 0.52)));
  const linesPerPage = Math.max(10, Math.floor(usableH / lineH));

  let estLines = 0;
  const estimate = (blocks: readonly BlockNode[]) => {
    for (const b of blocks) {
      if (b.type === 'heading') {
        estLines += b.level <= 2 ? 3.2 : 2.2;
      } else if (b.type === 'paragraph') {
        const len = flattenInlineToText(b.children).length;
        estLines += Math.max(1, Math.ceil(len / avgCharsPerLine)) + 0.7;
      } else if (b.type === 'list') {
        for (const item of b.items) {
          estLines += Math.max(1, Math.ceil(flattenInlineToText(item).length / (avgCharsPerLine - 4))) + 0.25;
        }
        estLines += 0.5;
      } else if (b.type === 'code') {
        estLines += b.value.split('\n').length + 2.2;
      } else if (b.type === 'table') {
        estLines += (b.hasHeader ? 2 : 0) + b.rows.length * 1.65 + 1.5;
      } else if (b.type === 'blockquote') {
        estimate(b.blocks);
        estLines += 0.8;
      } else if (b.type === 'hr') {
        estLines += 1.2;
      }
    }
  };
  estimate(doc.blocks);
  const estimatedPages = Math.max(1, Math.ceil(estLines / linesPerPage));

  return {
    words,
    chars,
    readingTimeMinutes,
    headings,
    paragraphs,
    tables,
    codeBlocks,
    listItems,
    links,
    estimatedPages,
    unsafeTagsStripped: doc.sanitize.totalUnsafeTagsStripped,
    eventHandlersStripped: doc.sanitize.strippedEventHandlerCount,
    unsafeUrlsStripped: doc.sanitize.strippedUnsafeUrlCount,
  };
}

// --- WinAnsi sanitization for pdf-lib Type 1 fonts ---
const EXTRA_CHAR_MAP: Readonly<Record<string, string>> = {
  '—': '--',
  '–': '-',
  '―': '-',
  '…': '...',
  '‘': "'",
  '’': "'",
  '“': '"',
  '”': '"',
  '„': '"',
  '«': '<<',
  '»': '>>',
  '•': '-',
  '·': '.',
  '→': '->',
  '←': '<-',
  '↑': '^',
  '↓': 'v',
  '×': 'x',
  '÷': '/',
  '±': '+/-',
  '≠': '!=',
  '≤': '<=',
  '≥': '>=',
  '✓': '[x]',
  '✔': '[x]',
  '€': 'EUR',
  '£': 'GBP',
  '¥': 'JPY',
  '₫': 'VND',
  'đ': 'd',
  'Đ': 'D',
  'ł': 'l',
  'Ł': 'L',
  'ß': 'ss',
  'ı': 'i',
  '©': '(c)',
  '®': '(R)',
  '™': '(TM)',
  '§': 'S',
  '¶': 'P',
  '°': ' deg',
  '\u00a0': ' ',
};

function mapCharToWinAnsi(ch: string): string {
  const mapped = EXTRA_CHAR_MAP[ch];
  if (mapped !== undefined) return mapped;
  const code = ch.charCodeAt(0);
  if (code >= 0x20 && code <= 0x7e) return ch;
  if (code >= 0xa0 && code <= 0xff) return ch;
  // Strip combining marks after NFD normalization for Vietnamese / Latin Extended
  const normalized = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let out = '';
  for (const c of normalized) {
    const cc = c.charCodeAt(0);
    if (cc >= 0x20 && cc <= 0x7e) out += c;
    else if (c === 'đ') out += 'd';
    else if (c === 'Đ') out += 'D';
  }
  return out;
}

export function hasNonWinAnsi(text: string): boolean {
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code === 0x0a || code === 0x0d || code === 0x09) continue;
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) continue;
    return true;
  }
  return false;
}

export function sanitizeWinAnsiPreserveSpaces(text: string): string {
  let out = '';
  for (const ch of text) {
    if (ch === '\t') {
      out += '  ';
    } else if (ch === '\n' || ch === '\r') {
      out += ' ';
    } else {
      out += mapCharToWinAnsi(ch);
    }
  }
  return out;
}

export function sanitizeWinAnsi(text: string): string {
  return sanitizeWinAnsiPreserveSpaces(text).replace(/\s+/g, ' ').trim();
}
