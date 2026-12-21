export type CardStrategy = 'stacked' | 'grid-kv' | 'header-banner';
export type CssTriggerMode = 'container' | 'media';
export type CodeTab = 'html' | 'css' | 'combined';
export type PresetId = 'saas-orders' | 'team-directory' | 'pricing-matrix' | 'server-metrics';

export type TableCell = {
  text: string;
  isHeader: boolean;
  colspan: number;
  rowspan: number;
};

export type TableRow = {
  cells: TableCell[];
  section: 'thead' | 'tbody' | 'tfoot';
};

export type TableAdvisoryCode =
  | 'no-thead'
  | 'no-caption'
  | 'colspan-detected'
  | 'rowspan-detected'
  | 'stripped-dangerous'
  | 'header-count-mismatch'
  | 'aria-role-reminder'
  | 'truncated-rows'
  | 'truncated-cols';

export type TableAdvisory = {
  code: TableAdvisoryCode;
  count?: number;
};

export type ParsedTable = {
  caption: string;
  headers: string[];
  bodyRows: TableRow[];
  footRows: TableRow[];
  columnCount: number;
  advisories: TableAdvisory[];
  strippedTagCount: number;
  hasExplicitThead: boolean;
  hasColspan: boolean;
  hasRowspan: boolean;
  tableFound: boolean;
};

export type ConverterConfig = {
  strategy: CardStrategy;
  triggerMode: CssTriggerMode;
  breakpoint: number;
  logicalProperties: boolean;
  preserveAriaRoles: boolean;
  classPrefix: string;
  accentColor: string;
  borderWidth: number;
  borderRadius: number;
  zebraOnDesktop: boolean;
  cardShadow: boolean;
};

export type ConversionErrorCode =
  | 'empty-input'
  | 'input-too-large'
  | 'no-table-found'
  | 'no-rows-found'
  | 'invalid-prefix'
  | 'invalid-accent';

export type ConversionMetrics = {
  rowCount: number;
  columnCount: number;
  htmlBytes: number;
  cssBytes: number;
  combinedBytes: number;
  injectedLabels: number;
  strippedTagCount: number;
};

export type ConversionResult = {
  ok: boolean;
  errors: ConversionErrorCode[];
  parsed: ParsedTable | null;
  html: string;
  css: string;
  combined: string;
  metrics: ConversionMetrics;
};

export type TablePreset = {
  id: PresetId;
  html: string;
};

export const BOUNDS = {
  maxInputLength: 60000,
  minBreakpoint: 480,
  maxBreakpoint: 900,
  defaultBreakpoint: 640,
  minPreviewWidth: 320,
  maxPreviewWidth: 900,
  defaultPreviewWidth: 420,
  minRadius: 0,
  maxRadius: 24,
  defaultRadius: 12,
  minBorderWidth: 1,
  maxBorderWidth: 4,
  defaultBorderWidth: 1,
  maxPrefixLength: 24,
  defaultPrefix: 'rc',
  defaultAccent: '#1d4ed8',
  maxRows: 100,
  maxColumns: 24,
} as const;

export const TABLE_PRESETS: readonly TablePreset[] = [
  {
    id: 'saas-orders',
    html: `<table>
  <caption>Recent SaaS Subscriptions</caption>
  <thead>
    <tr>
      <th>Order ID</th>
      <th>Customer</th>
      <th>Plan</th>
      <th>Status</th>
      <th>Amount</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>ORD-4821</td>
      <td>Northstar Labs</td>
      <td>Team Annual</td>
      <td>Paid</td>
      <td>$1,440.00</td>
    </tr>
    <tr>
      <td>ORD-4822</td>
      <td>Harbor &amp; Co.</td>
      <td>Pro Monthly</td>
      <td>Pending</td>
      <td>$49.00</td>
    </tr>
    <tr>
      <td>ORD-4823</td>
      <td>Cedar Analytics</td>
      <td>Enterprise</td>
      <td>Paid</td>
      <td>$4,800.00</td>
    </tr>
    <tr>
      <td>ORD-4824</td>
      <td>Lumen Studio</td>
      <td>Starter</td>
      <td>Refunded</td>
      <td>$19.00</td>
    </tr>
  </tbody>
</table>`,
  },
  {
    id: 'team-directory',
    html: `<table>
  <caption>Product Engineering Directory</caption>
  <thead>
    <tr>
      <th>Name</th>
      <th>Role</th>
      <th>Department</th>
      <th>Location</th>
      <th>Availability</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Maya Patel</td>
      <td>Staff Frontend Engineer</td>
      <td>Design Systems</td>
      <td>Toronto</td>
      <td>Online</td>
    </tr>
    <tr>
      <td>Lucas Meyer</td>
      <td>Accessibility Lead</td>
      <td>Platform</td>
      <td>Berlin</td>
      <td>In Review</td>
    </tr>
    <tr>
      <td>Hana Sato</td>
      <td>Product Designer</td>
      <td>Growth</td>
      <td>Tokyo</td>
      <td>Focus Time</td>
    </tr>
    <tr>
      <td>Devon Brooks</td>
      <td>Backend Architect</td>
      <td>Infrastructure</td>
      <td>Austin</td>
      <td>Online</td>
    </tr>
  </tbody>
</table>`,
  },
  {
    id: 'pricing-matrix',
    html: `<table>
  <caption>Cloud Workspace Plan Matrix</caption>
  <thead>
    <tr>
      <th>Feature</th>
      <th>Starter</th>
      <th>Pro</th>
      <th>Enterprise</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Monthly Price</td>
      <td>$0</td>
      <td>$29 / seat</td>
      <td>Custom</td>
    </tr>
    <tr>
      <td>Active Projects</td>
      <td>3</td>
      <td>Unlimited</td>
      <td>Unlimited</td>
    </tr>
    <tr>
      <td>Audit Retention</td>
      <td>7 days</td>
      <td>90 days</td>
      <td>5 years</td>
    </tr>
    <tr>
      <td>SSO / SAML</td>
      <td>Not included</td>
      <td>Add-on</td>
      <td>Included</td>
    </tr>
    <tr>
      <td>Uptime SLA</td>
      <td>Best effort</td>
      <td>99.9%</td>
      <td>99.99%</td>
    </tr>
  </tbody>
</table>`,
  },
  {
    id: 'server-metrics',
    html: `<table>
  <caption>Production Cluster Health</caption>
  <thead>
    <tr>
      <th>Node</th>
      <th>Region</th>
      <th>CPU Load</th>
      <th>Memory</th>
      <th>Status</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>api-edge-01</td>
      <td>us-east-1</td>
      <td>34%</td>
      <td>5.2 / 8 GiB</td>
      <td>Healthy</td>
    </tr>
    <tr>
      <td>api-edge-02</td>
      <td>eu-central-1</td>
      <td>62%</td>
      <td>6.4 / 8 GiB</td>
      <td>Healthy</td>
    </tr>
    <tr>
      <td>worker-batch-04</td>
      <td>ap-southeast-1</td>
      <td>89%</td>
      <td>14.1 / 16 GiB</td>
      <td>Warning</td>
    </tr>
    <tr>
      <td>db-replica-03</td>
      <td>us-west-2</td>
      <td>27%</td>
      <td>21.8 / 32 GiB</td>
      <td>Healthy</td>
    </tr>
  </tbody>
</table>`,
  },
];

export function createDefaultConfig(): ConverterConfig {
  return {
    strategy: 'stacked',
    triggerMode: 'container',
    breakpoint: BOUNDS.defaultBreakpoint,
    logicalProperties: true,
    preserveAriaRoles: true,
    classPrefix: BOUNDS.defaultPrefix,
    accentColor: BOUNDS.defaultAccent,
    borderWidth: BOUNDS.defaultBorderWidth,
    borderRadius: BOUNDS.defaultRadius,
    zebraOnDesktop: true,
    cardShadow: true,
  };
}

export function getPresetById(id: PresetId): TablePreset {
  return TABLE_PRESETS.find((preset) => preset.id === id) ?? TABLE_PRESETS[0];
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function isValidPrefix(prefix: string): boolean {
  return /^[a-z][a-z0-9_-]{0,23}$/.test(prefix.trim());
}

export function sanitizePrefix(prefix: string): string {
  const cleaned = prefix
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  if (/^[a-z][a-z0-9_-]{0,23}$/.test(cleaned)) {
    return cleaned;
  }
  return BOUNDS.defaultPrefix;
}

export function isValidHexColor(hex: string): boolean {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex.trim());
}

export function normalizeHex6(hex: string, fallback: string = BOUNDS.defaultAccent): string {
  const trimmed = hex.trim();
  if (!isValidHexColor(trimmed)) return fallback;
  if (trimmed.length === 4) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return trimmed.toLowerCase();
}

export function computeByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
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
  euro: '€',
  pound: '£',
  yen: '¥',
  cent: '¢',
  times: '×',
  divide: '÷',
  plusmn: '±',
  deg: '°',
  bull: '•',
  middot: '·',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  rarr: '→',
  larr: '←',
  uarr: '↑',
  darr: '↓',
  check: '✓',
};

export function decodeHtmlEntities(input: string): string {
  if (!input.includes('&')) return input;
  return input.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z][a-zA-Z0-9]*);/g, (match, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const codePoint = Number.parseInt(entity.slice(2), 16);
      if (Number.isInteger(codePoint) && codePoint > 0 && codePoint <= 0x10ffff) {
        return String.fromCodePoint(codePoint);
      }
      return match;
    }
    if (entity.startsWith('#')) {
      const codePoint = Number.parseInt(entity.slice(1), 10);
      if (Number.isInteger(codePoint) && codePoint > 0 && codePoint <= 0x10ffff) {
        return String.fromCodePoint(codePoint);
      }
      return match;
    }
    const named = NAMED_ENTITIES[entity.toLowerCase()];
    return named !== undefined ? named : match;
  });
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeAttr(input: string): string {
  const collapsed = input.replace(/\s+/g, ' ').trim();
  return escapeHtml(collapsed);
}

type HtmlToken =
  | { kind: 'open'; tag: string; attrs: Record<string, string>; selfClosing: boolean }
  | { kind: 'close'; tag: string }
  | { kind: 'text'; value: string };

const DANGEROUS_CONTAINER_TAGS: ReadonlySet<string> = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'applet',
  'noscript',
  'template',
  'svg',
  'math',
]);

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

type LexState =
  | 'DATA'
  | 'TAG_OPEN'
  | 'END_TAG_OPEN'
  | 'TAG_NAME'
  | 'BEFORE_ATTR_NAME'
  | 'ATTR_NAME'
  | 'AFTER_ATTR_NAME'
  | 'BEFORE_ATTR_VALUE'
  | 'ATTR_VALUE_DOUBLE'
  | 'ATTR_VALUE_SINGLE'
  | 'ATTR_VALUE_UNQUOTED'
  | 'RAW_SKIP';

/**
 * Pure character-by-character state-machine HTML tokenizer.
 * Runs identically in Node and browsers with zero browser DOM API dependency.
 */
function tokenizeHtml(input: string): { tokens: HtmlToken[]; strippedTagCount: number } {
  const tokens: HtmlToken[] = [];
  let strippedTagCount = 0;

  let state: LexState = 'DATA';
  let textBuf = '';
  let tagName = '';
  let isEndTag = false;
  let attrs: Record<string, string> = {};
  let attrName = '';
  let attrValue = '';
  let selfClosing = false;
  let rawSkipTag = '';
  let i = 0;
  const len = input.length;

  const flushText = () => {
    if (textBuf.length > 0) {
      tokens.push({ kind: 'text', value: textBuf });
      textBuf = '';
    }
  };

  const commitAttr = () => {
    const key = attrName.toLowerCase();
    if (!key) return;
    const val = decodeHtmlEntities(attrValue);
    if (key.startsWith('on') || /^\s*javascript:/i.test(val) || /^\s*vbscript:/i.test(val)) {
      strippedTagCount += 1;
    } else {
      attrs[key] = val;
    }
    attrName = '';
    attrValue = '';
  };

  const emitTag = () => {
    const normalized = tagName.toLowerCase();
    if (!normalized) return;

    if (isEndTag) {
      tokens.push({ kind: 'close', tag: normalized });
    } else if (DANGEROUS_CONTAINER_TAGS.has(normalized)) {
      strippedTagCount += 1;
      if (!selfClosing && !VOID_TAGS.has(normalized)) {
        rawSkipTag = normalized;
        state = 'RAW_SKIP';
        tagName = '';
        attrs = {};
        selfClosing = false;
        return;
      }
    } else {
      tokens.push({
        kind: 'open',
        tag: normalized,
        attrs,
        selfClosing: selfClosing || VOID_TAGS.has(normalized),
      });
    }

    tagName = '';
    attrs = {};
    selfClosing = false;
    isEndTag = false;
    state = 'DATA';
  };

  while (i < len) {
    const ch = input[i];

    if (state === 'RAW_SKIP') {
      if (ch === '<' && input[i + 1] === '/') {
        const closePrefix = `</${rawSkipTag}`;
        const slice = input.slice(i, i + closePrefix.length).toLowerCase();
        if (slice === closePrefix) {
          const nextCh = input[i + closePrefix.length];
          if (nextCh === '>' || nextCh === ' ' || nextCh === '\t' || nextCh === '\n' || nextCh === '\r' || nextCh === '/') {
            const closeIdx = input.indexOf('>', i + closePrefix.length);
            i = closeIdx === -1 ? len : closeIdx + 1;
            rawSkipTag = '';
            state = 'DATA';
            continue;
          }
        }
      }
      i += 1;
      continue;
    }

    if (state === 'DATA') {
      if (ch === '<') {
        if (input.startsWith('<!--', i)) {
          flushText();
          const endComment = input.indexOf('-->', i + 4);
          i = endComment === -1 ? len : endComment + 3;
          continue;
        }
        if (input.startsWith('<!', i) || input.startsWith('<?', i)) {
          flushText();
          const endDecl = input.indexOf('>', i + 2);
          i = endDecl === -1 ? len : endDecl + 1;
          continue;
        }
        flushText();
        state = 'TAG_OPEN';
      } else {
        textBuf += ch;
      }
      i += 1;
      continue;
    }

    if (state === 'TAG_OPEN') {
      if (ch === '/') {
        isEndTag = true;
        tagName = '';
        state = 'END_TAG_OPEN';
        i += 1;
      } else if (/[a-zA-Z]/.test(ch)) {
        isEndTag = false;
        tagName = ch;
        attrs = {};
        selfClosing = false;
        state = 'TAG_NAME';
        i += 1;
      } else {
        textBuf += '<';
        state = 'DATA';
      }
      continue;
    }

    if (state === 'END_TAG_OPEN') {
      if (/[a-zA-Z]/.test(ch)) {
        tagName = ch;
        state = 'TAG_NAME';
        i += 1;
      } else if (ch === '>') {
        state = 'DATA';
        i += 1;
      } else {
        i += 1;
      }
      continue;
    }

    if (state === 'TAG_NAME') {
      if (/[a-zA-Z0-9:-]/.test(ch)) {
        tagName += ch;
      } else if (ch === '>') {
        emitTag();
      } else if (ch === '/') {
        selfClosing = true;
        state = 'BEFORE_ATTR_NAME';
      } else if (/\s/.test(ch)) {
        state = 'BEFORE_ATTR_NAME';
      }
      i += 1;
      continue;
    }

    if (state === 'BEFORE_ATTR_NAME') {
      if (ch === '>') {
        emitTag();
      } else if (ch === '/') {
        selfClosing = true;
      } else if (!/\s/.test(ch)) {
        attrName = ch;
        attrValue = '';
        state = 'ATTR_NAME';
      }
      i += 1;
      continue;
    }

    if (state === 'ATTR_NAME') {
      if (ch === '=') {
        state = 'BEFORE_ATTR_VALUE';
      } else if (ch === '>') {
        commitAttr();
        emitTag();
      } else if (ch === '/') {
        commitAttr();
        selfClosing = true;
        state = 'BEFORE_ATTR_NAME';
      } else if (/\s/.test(ch)) {
        state = 'AFTER_ATTR_NAME';
      } else {
        attrName += ch;
      }
      i += 1;
      continue;
    }

    if (state === 'AFTER_ATTR_NAME') {
      if (ch === '=') {
        state = 'BEFORE_ATTR_VALUE';
      } else if (ch === '>') {
        commitAttr();
        emitTag();
      } else if (ch === '/') {
        commitAttr();
        selfClosing = true;
        state = 'BEFORE_ATTR_NAME';
      } else if (!/\s/.test(ch)) {
        commitAttr();
        attrName = ch;
        attrValue = '';
        state = 'ATTR_NAME';
      }
      i += 1;
      continue;
    }

    if (state === 'BEFORE_ATTR_VALUE') {
      if (ch === '"') {
        state = 'ATTR_VALUE_DOUBLE';
      } else if (ch === "'") {
        state = 'ATTR_VALUE_SINGLE';
      } else if (ch === '>') {
        commitAttr();
        emitTag();
      } else if (!/\s/.test(ch)) {
        attrValue = ch;
        state = 'ATTR_VALUE_UNQUOTED';
      }
      i += 1;
      continue;
    }

    if (state === 'ATTR_VALUE_DOUBLE') {
      if (ch === '"') {
        commitAttr();
        state = 'BEFORE_ATTR_NAME';
      } else {
        attrValue += ch;
      }
      i += 1;
      continue;
    }

    if (state === 'ATTR_VALUE_SINGLE') {
      if (ch === "'") {
        commitAttr();
        state = 'BEFORE_ATTR_NAME';
      } else {
        attrValue += ch;
      }
      i += 1;
      continue;
    }

    if (state === 'ATTR_VALUE_UNQUOTED') {
      if (ch === '>') {
        commitAttr();
        emitTag();
      } else if (/\s/.test(ch)) {
        commitAttr();
        state = 'BEFORE_ATTR_NAME';
      } else {
        attrValue += ch;
      }
      i += 1;
      continue;
    }
  }

  flushText();
  return { tokens, strippedTagCount };
}

function parseSpanAttr(value: string | undefined): number {
  if (!value) return 1;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(BOUNDS.maxColumns, parsed);
}

function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function parseHtmlTable(rawHtml: string): ParsedTable {
  const { tokens, strippedTagCount } = tokenizeHtml(rawHtml);

  let tableDepth = 0;
  let tableFound = false;
  let finishedFirstTable = false;

  let section: 'thead' | 'tbody' | 'tfoot' = 'tbody';
  let hasExplicitThead = false;
  let inCaption = false;
  let captionBuf = '';

  let inRow = false;
  let currentRow: TableRow | null = null;

  let inCell = false;
  let currentCell: TableCell | null = null;
  let cellBuf = '';

  const theadRows: TableRow[] = [];
  const tbodyRows: TableRow[] = [];
  const tfootRows: TableRow[] = [];

  let colspanCount = 0;
  let rowspanCount = 0;
  let truncatedRows = false;
  let truncatedCols = false;

  const commitCell = () => {
    if (!inCell || !currentCell || !currentRow) return;
    currentCell.text = collapseWhitespace(decodeHtmlEntities(cellBuf));
    if (currentRow.cells.length < BOUNDS.maxColumns) {
      currentRow.cells.push(currentCell);
    } else {
      truncatedCols = true;
    }
    inCell = false;
    currentCell = null;
    cellBuf = '';
  };

  const commitRow = () => {
    commitCell();
    if (!inRow || !currentRow) return;
    if (currentRow.cells.length > 0) {
      if (currentRow.section === 'thead') {
        theadRows.push(currentRow);
      } else if (currentRow.section === 'tfoot') {
        tfootRows.push(currentRow);
      } else if (tbodyRows.length < BOUNDS.maxRows) {
        tbodyRows.push(currentRow);
      } else {
        truncatedRows = true;
      }
    }
    inRow = false;
    currentRow = null;
  };

  for (const token of tokens) {
    if (finishedFirstTable) break;

    if (token.kind === 'open' && token.tag === 'table') {
      tableDepth += 1;
      if (tableDepth === 1) {
        tableFound = true;
        section = 'tbody';
      }
      continue;
    }

    if (token.kind === 'close' && token.tag === 'table') {
      if (tableDepth === 1) {
        commitRow();
        finishedFirstTable = true;
      }
      tableDepth = Math.max(0, tableDepth - 1);
      continue;
    }

    if (tableDepth === 0) continue;

    if (tableDepth > 1) {
      // Flatten nested table text inside the outer cell rather than breaking structure.
      if (token.kind === 'text' && inCell) {
        cellBuf += ` ${token.value} `;
      }
      continue;
    }

    if (token.kind === 'open') {
      if (token.tag === 'caption' && !inCell) {
        inCaption = true;
        captionBuf = '';
      } else if (token.tag === 'thead') {
        commitRow();
        section = 'thead';
        hasExplicitThead = true;
      } else if (token.tag === 'tbody') {
        commitRow();
        section = 'tbody';
      } else if (token.tag === 'tfoot') {
        commitRow();
        section = 'tfoot';
      } else if (token.tag === 'tr') {
        commitRow();
        inRow = true;
        currentRow = { cells: [], section };
      } else if (token.tag === 'th' || token.tag === 'td') {
        if (!inRow) {
          inRow = true;
          currentRow = { cells: [], section };
        }
        commitCell();
        const colspan = parseSpanAttr(token.attrs.colspan);
        const rowspan = parseSpanAttr(token.attrs.rowspan);
        if (colspan > 1) colspanCount += 1;
        if (rowspan > 1) rowspanCount += 1;
        inCell = true;
        currentCell = {
          text: '',
          isHeader: token.tag === 'th',
          colspan,
          rowspan,
        };
        cellBuf = '';
      } else if (token.tag === 'br' && inCell) {
        cellBuf += ' ';
      }
      continue;
    }

    if (token.kind === 'close') {
      if (token.tag === 'caption' && inCaption) {
        inCaption = false;
      } else if (token.tag === 'th' || token.tag === 'td') {
        commitCell();
      } else if (token.tag === 'tr') {
        commitRow();
      } else if (token.tag === 'thead' || token.tag === 'tbody' || token.tag === 'tfoot') {
        commitRow();
        section = 'tbody';
      }
      continue;
    }

    if (token.kind === 'text') {
      if (inCaption) {
        captionBuf += token.value;
      } else if (inCell) {
        cellBuf += token.value;
      }
    }
  }

  // Handle unclosed table gracefully
  if (tableFound && !finishedFirstTable) {
    commitRow();
  }

  const caption = collapseWhitespace(decodeHtmlEntities(captionBuf));

  let headers: string[] = [];
  let effectiveBodyRows = tbodyRows;

  if (theadRows.length > 0) {
    const headerRow = theadRows[theadRows.length - 1];
    headers = expandRowLabels(headerRow);
  } else if (tbodyRows.length > 0 && tbodyRows[0].cells.every((cell) => cell.isHeader)) {
    headers = expandRowLabels(tbodyRows[0]);
    effectiveBodyRows = tbodyRows.slice(1);
  }

  let maxCols = headers.length;
  for (const row of effectiveBodyRows) {
    const spanSum = row.cells.reduce((sum, c) => sum + c.colspan, 0);
    if (spanSum > maxCols) maxCols = spanSum;
  }
  for (const row of tfootRows) {
    const spanSum = row.cells.reduce((sum, c) => sum + c.colspan, 0);
    if (spanSum > maxCols) maxCols = spanSum;
  }
  maxCols = Math.min(BOUNDS.maxColumns, maxCols);

  if (headers.length === 0 && maxCols > 0) {
    headers = Array.from({ length: maxCols }, (_, idx) => `Column ${idx + 1}`);
  } else if (headers.length < maxCols) {
    for (let idx = headers.length; idx < maxCols; idx += 1) {
      headers.push(`Column ${idx + 1}`);
    }
  }

  const hasMismatch = effectiveBodyRows.some(
    (row) => row.cells.reduce((sum, c) => sum + c.colspan, 0) !== headers.length,
  );

  const advisories: TableAdvisory[] = [];
  if (tableFound && !hasExplicitThead) {
    advisories.push({ code: 'no-thead' });
  }
  if (tableFound && !caption) {
    advisories.push({ code: 'no-caption' });
  }
  if (colspanCount > 0) {
    advisories.push({ code: 'colspan-detected', count: colspanCount });
  }
  if (rowspanCount > 0) {
    advisories.push({ code: 'rowspan-detected', count: rowspanCount });
  }
  if (strippedTagCount > 0) {
    advisories.push({ code: 'stripped-dangerous', count: strippedTagCount });
  }
  if (hasMismatch) {
    advisories.push({ code: 'header-count-mismatch' });
  }
  if (truncatedRows) {
    advisories.push({ code: 'truncated-rows', count: BOUNDS.maxRows });
  }
  if (truncatedCols) {
    advisories.push({ code: 'truncated-cols', count: BOUNDS.maxColumns });
  }
  if (tableFound) {
    advisories.push({ code: 'aria-role-reminder' });
  }

  return {
    caption,
    headers,
    bodyRows: effectiveBodyRows,
    footRows: tfootRows,
    columnCount: maxCols,
    advisories,
    strippedTagCount,
    hasExplicitThead,
    hasColspan: colspanCount > 0,
    hasRowspan: rowspanCount > 0,
    tableFound,
  };
}

function expandRowLabels(row: TableRow): string[] {
  const labels: string[] = [];
  for (const cell of row.cells) {
    const base = cell.text || `Column ${labels.length + 1}`;
    for (let s = 0; s < cell.colspan; s += 1) {
      if (labels.length >= BOUNDS.maxColumns) break;
      labels.push(cell.colspan > 1 ? `${base} (${s + 1})` : base);
    }
  }
  return labels;
}

export function buildTransformedHtml(
  parsed: ParsedTable,
  config: ConverterConfig,
): { html: string; injectedLabels: number } {
  const prefix = sanitizePrefix(config.classPrefix);
  const aria = config.preserveAriaRoles;
  const roleAttr = (role: string) => (aria ? ` role="${role}"` : '');

  const lines: string[] = [];
  let injectedLabels = 0;

  lines.push(`<div class="${prefix}-table-wrap">`);
  lines.push(`  <table class="${prefix}-table"${roleAttr('table')}>`);

  if (parsed.caption) {
    lines.push(`    <caption>${escapeHtml(parsed.caption)}</caption>`);
  }

  if (parsed.headers.length > 0) {
    lines.push(`    <thead${roleAttr('rowgroup')}>`);
    lines.push(`      <tr${roleAttr('row')}>`);
    for (const header of parsed.headers) {
      lines.push(`        <th scope="col"${roleAttr('columnheader')}>${escapeHtml(header)}</th>`);
    }
    lines.push('      </tr>');
    lines.push('    </thead>');
  }

  const renderSection = (rows: TableRow[], tag: 'tbody' | 'tfoot') => {
    if (rows.length === 0) return;
    lines.push(`    <${tag}${roleAttr('rowgroup')}>`);
    for (const row of rows) {
      lines.push(`      <tr${roleAttr('row')}>`);
      let colIdx = 0;
      for (const cell of row.cells) {
        const label = parsed.headers[colIdx] ?? `Column ${colIdx + 1}`;
        const colspanAttr = cell.colspan > 1 ? ` colspan="${cell.colspan}"` : '';
        const rowspanAttr = cell.rowspan > 1 ? ` rowspan="${cell.rowspan}"` : '';
        const safeLabel = escapeAttr(label);
        const safeText = escapeHtml(cell.text);
        injectedLabels += 1;
        if (cell.isHeader) {
          lines.push(
            `        <th scope="row"${roleAttr('rowheader')} data-label="${safeLabel}"${colspanAttr}${rowspanAttr}>${safeText}</th>`,
          );
        } else {
          lines.push(
            `        <td${roleAttr('cell')} data-label="${safeLabel}"${colspanAttr}${rowspanAttr}>${safeText}</td>`,
          );
        }
        colIdx += cell.colspan;
      }
      lines.push('      </tr>');
    }
    lines.push(`    </${tag}>`);
  };

  renderSection(parsed.bodyRows, 'tbody');
  renderSection(parsed.footRows, 'tfoot');

  lines.push('  </table>');
  lines.push('</div>');

  return { html: lines.join('\n'), injectedLabels };
}

export function buildResponsiveCss(config: ConverterConfig): string {
  const prefix = sanitizePrefix(config.classPrefix);
  const bp = Math.round(clampNumber(config.breakpoint, BOUNDS.minBreakpoint, BOUNDS.maxBreakpoint));
  const radius = Math.round(clampNumber(config.borderRadius, BOUNDS.minRadius, BOUNDS.maxRadius));
  const borderWidth = Math.round(clampNumber(config.borderWidth, BOUNDS.minBorderWidth, BOUNDS.maxBorderWidth));
  const accent = normalizeHex6(config.accentColor, BOUNDS.defaultAccent);
  const logical = config.logicalProperties;

  const wFull = logical ? 'inline-size: 100%;' : 'width: 100%;';
  const alignStart = logical ? 'text-align: start;' : 'text-align: left;';
  const alignEnd = logical ? 'text-align: end;' : 'text-align: right;';
  const padHeader = logical
    ? 'padding-block: 0.75rem;\n  padding-inline: 1rem;'
    : 'padding: 12px 16px;';
  const padCell = logical
    ? 'padding-block: 0.75rem;\n  padding-inline: 1rem;'
    : 'padding: 12px 16px;';
  const padCardCell = logical
    ? 'padding-block: 0.65rem;\n    padding-inline: 0.9rem;'
    : 'padding: 10px 14px;';
  const borderBottom = logical ? 'border-block-end' : 'border-bottom';
  const borderTop = logical ? 'border-block-start' : 'border-top';
  const marginBottomCaption = logical ? 'margin-block-end: 0.75rem;' : 'margin-bottom: 12px;';
  const marginBottomRow = logical ? 'margin-block-end: 0.9rem;' : 'margin-bottom: 14px;';
  const marginCardWrap = logical ? 'margin-block: 0;\n  margin-inline: 0;' : 'margin: 0;';

  const lines: string[] = [];
  lines.push(`/* Responsive HTML Table -> Card CSS (${config.strategy}, @${config.triggerMode} <= ${bp}px) */`);
  if (config.preserveAriaRoles) {
    lines.push('/* ARIA role="table/rowgroup/row/columnheader/cell" preserved for Safari/VoiceOver semantics. */');
  }
  lines.push('');

  lines.push(`.${prefix}-table-wrap {`);
  lines.push(`  --${prefix}-accent: ${accent};`);
  lines.push(`  --${prefix}-border: #d5dce6;`);
  lines.push(`  --${prefix}-surface: #ffffff;`);
  lines.push(`  --${prefix}-surface-alt: #f8fafc;`);
  lines.push(`  --${prefix}-text: #0f172a;`);
  lines.push(`  --${prefix}-muted: #475569;`);
  lines.push(`  --${prefix}-radius: ${radius}px;`);
  lines.push(`  --${prefix}-border-w: ${borderWidth}px;`);
  lines.push(`  ${wFull}`);
  if (config.triggerMode === 'container') {
    lines.push(`  container-type: inline-size;`);
    lines.push(`  container-name: ${prefix}-table;`);
  }
  lines.push('}');
  lines.push('');

  lines.push(`.${prefix}-table {`);
  lines.push(`  ${wFull}`);
  lines.push('  border-collapse: collapse;');
  lines.push(`  background: var(--${prefix}-surface);`);
  lines.push(`  color: var(--${prefix}-text);`);
  lines.push(`  border: var(--${prefix}-border-w) solid var(--${prefix}-border);`);
  lines.push(`  border-radius: var(--${prefix}-radius);`);
  lines.push('  overflow: hidden;');
  lines.push('}');
  lines.push('');

  lines.push(`.${prefix}-table caption {`);
  lines.push(`  ${alignStart}`);
  lines.push('  font-weight: 700;');
  lines.push('  font-size: 1rem;');
  lines.push(`  ${marginBottomCaption}`);
  lines.push('}');
  lines.push('');

  lines.push(`.${prefix}-table thead th {`);
  lines.push(`  background: color-mix(in srgb, var(--${prefix}-accent) 8%, var(--${prefix}-surface));`);
  lines.push(`  color: var(--${prefix}-text);`);
  lines.push('  font-weight: 600;');
  lines.push(`  ${alignStart}`);
  lines.push(`  ${padHeader}`);
  lines.push(`  ${borderBottom}: var(--${prefix}-border-w) solid var(--${prefix}-border);`);
  lines.push('}');
  lines.push('');

  lines.push(`.${prefix}-table tbody td,`);
  lines.push(`.${prefix}-table tbody th,`);
  lines.push(`.${prefix}-table tfoot td,`);
  lines.push(`.${prefix}-table tfoot th {`);
  lines.push(`  ${padCell}`);
  lines.push(`  ${alignStart}`);
  lines.push(`  ${borderBottom}: 1px solid var(--${prefix}-border);`);
  lines.push('}');
  lines.push('');

  if (config.zebraOnDesktop) {
    lines.push(`.${prefix}-table tbody tr:nth-child(even) {`);
    lines.push(`  background: var(--${prefix}-surface-alt);`);
    lines.push('}');
    lines.push('');
  }

  lines.push(`.${prefix}-table tbody tr:last-child td,`);
  lines.push(`.${prefix}-table tbody tr:last-child th {`);
  lines.push(`  ${borderBottom}: 0;`);
  lines.push('}');
  lines.push('');

  const queryHeader =
    config.triggerMode === 'container'
      ? `@container ${prefix}-table (max-width: ${bp}px) {`
      : `@media (max-width: ${bp}px) {`;

  lines.push(queryHeader);
  lines.push(`  .${prefix}-table,`);
  lines.push(`  .${prefix}-table tbody,`);
  lines.push(`  .${prefix}-table tfoot,`);
  lines.push(`  .${prefix}-table tr,`);
  lines.push(`  .${prefix}-table td,`);
  lines.push(`  .${prefix}-table th {`);
  lines.push('    display: block;');
  lines.push(`    ${wFull}`);
  lines.push('  }');
  lines.push('');

  lines.push(`  .${prefix}-table {`);
  lines.push('    border: 0;');
  lines.push('    background: transparent;');
  lines.push('    overflow: visible;');
  lines.push('  }');
  lines.push('');

  // Visually hidden thead preserves accessibility better than display:none
  lines.push(`  .${prefix}-table thead {`);
  lines.push('    position: absolute;');
  lines.push(logical ? '    inline-size: 1px;' : '    width: 1px;');
  lines.push(logical ? '    block-size: 1px;' : '    height: 1px;');
  lines.push('    overflow: hidden;');
  lines.push('    clip-path: inset(50%);');
  lines.push('    white-space: nowrap;');
  lines.push('  }');
  lines.push('');

  lines.push(`  .${prefix}-table tbody tr,`);
  lines.push(`  .${prefix}-table tfoot tr {`);
  lines.push(`    ${marginCardWrap}`);
  lines.push(`    ${marginBottomRow}`);
  lines.push(`    background: var(--${prefix}-surface);`);
  lines.push(`    border: var(--${prefix}-border-w) solid var(--${prefix}-border);`);
  if (config.strategy === 'header-banner') {
    lines.push(`    border-radius: var(--${prefix}-radius);`);
    lines.push('    overflow: hidden;');
  } else {
    lines.push(`    border-radius: var(--${prefix}-radius);`);
    lines.push(
      logical
        ? `    border-inline-start: 4px solid var(--${prefix}-accent);`
        : `    border-left: 4px solid var(--${prefix}-accent);`,
    );
  }
  if (config.cardShadow) {
    lines.push('    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);');
  }
  lines.push('  }');
  lines.push('');

  if (config.strategy === 'stacked') {
    lines.push(`  .${prefix}-table tbody td,`);
    lines.push(`  .${prefix}-table tbody th,`);
    lines.push(`  .${prefix}-table tfoot td,`);
    lines.push(`  .${prefix}-table tfoot th {`);
    lines.push('    display: flex;');
    lines.push('    align-items: baseline;');
    lines.push('    justify-content: space-between;');
    lines.push('    gap: 1rem;');
    lines.push(`    ${padCardCell}`);
    lines.push(`    ${alignEnd}`);
    lines.push(`    ${borderBottom}: 1px solid var(--${prefix}-border);`);
    lines.push('  }');
    lines.push('');
    lines.push(`  .${prefix}-table td::before,`);
    lines.push(`  .${prefix}-table tbody th::before,`);
    lines.push(`  .${prefix}-table tfoot th::before {`);
    lines.push('    content: attr(data-label);');
    lines.push('    font-weight: 600;');
    lines.push(`    color: var(--${prefix}-muted);`);
    lines.push(`    ${alignStart}`);
    lines.push('    flex-shrink: 0;');
    lines.push('  }');
  } else if (config.strategy === 'grid-kv') {
    lines.push(`  .${prefix}-table tbody td,`);
    lines.push(`  .${prefix}-table tbody th,`);
    lines.push(`  .${prefix}-table tfoot td,`);
    lines.push(`  .${prefix}-table tfoot th {`);
    lines.push('    display: grid;');
    lines.push('    grid-template-columns: minmax(96px, 38%) minmax(0, 1fr);');
    lines.push('    align-items: start;');
    lines.push('    gap: 0.75rem;');
    lines.push(`    ${padCardCell}`);
    lines.push(`    ${alignStart}`);
    lines.push(`    ${borderBottom}: 1px solid var(--${prefix}-border);`);
    lines.push('  }');
    lines.push('');
    lines.push(`  .${prefix}-table td::before,`);
    lines.push(`  .${prefix}-table tbody th::before,`);
    lines.push(`  .${prefix}-table tfoot th::before {`);
    lines.push('    content: attr(data-label);');
    lines.push('    font-weight: 600;');
    lines.push(`    color: var(--${prefix}-muted);`);
    lines.push('  }');
  } else {
    // header-banner strategy
    lines.push(`  .${prefix}-table tbody td,`);
    lines.push(`  .${prefix}-table tbody th,`);
    lines.push(`  .${prefix}-table tfoot td,`);
    lines.push(`  .${prefix}-table tfoot th {`);
    lines.push('    display: flex;');
    lines.push('    align-items: baseline;');
    lines.push('    justify-content: space-between;');
    lines.push('    gap: 1rem;');
    lines.push(`    ${padCardCell}`);
    lines.push(`    ${alignEnd}`);
    lines.push(`    ${borderBottom}: 1px solid var(--${prefix}-border);`);
    lines.push('  }');
    lines.push('');
    lines.push(`  .${prefix}-table td::before,`);
    lines.push(`  .${prefix}-table tbody th::before,`);
    lines.push(`  .${prefix}-table tfoot th::before {`);
    lines.push('    content: attr(data-label);');
    lines.push('    font-weight: 600;');
    lines.push(`    color: var(--${prefix}-muted);`);
    lines.push(`    ${alignStart}`);
    lines.push('    flex-shrink: 0;');
    lines.push('  }');
    lines.push('');
    lines.push(`  .${prefix}-table tbody tr > :first-child {`);
    lines.push('    display: block;');
    lines.push(`    ${alignStart}`);
    lines.push('    font-weight: 700;');
    lines.push('    font-size: 1rem;');
    lines.push(`    background: color-mix(in srgb, var(--${prefix}-accent) 12%, var(--${prefix}-surface));`);
    lines.push(`    color: var(--${prefix}-text);`);
    lines.push(`    ${borderBottom}: var(--${prefix}-border-w) solid var(--${prefix}-border);`);
    lines.push(`    ${borderTop}: 0;`);
    lines.push('  }');
    lines.push('');
    lines.push(`  .${prefix}-table tbody tr > :first-child::before {`);
    lines.push('    content: attr(data-label);');
    lines.push('    display: block;');
    lines.push('    font-size: 0.72rem;');
    lines.push('    text-transform: uppercase;');
    lines.push('    letter-spacing: 0.04em;');
    lines.push(`    color: var(--${prefix}-accent);`);
    lines.push(logical ? '    margin-block-end: 0.2rem;' : '    margin-bottom: 3px;');
    lines.push('  }');
  }

  lines.push('');
  lines.push(`  .${prefix}-table tbody tr > :last-child,`);
  lines.push(`  .${prefix}-table tfoot tr > :last-child {`);
  lines.push(`    ${borderBottom}: 0;`);
  lines.push('  }');
  lines.push('}');

  return lines.join('\n');
}

export function buildCombinedHtml(
  html: string,
  css: string,
  title: string,
): string {
  const safeTitle = escapeHtml(title || 'Responsive CSS Card Table');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeTitle}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 1.5rem;
      font-family: system-ui, -apple-system, sans-serif;
      background: #f1f5f9;
      color: #0f172a;
    }
${css
  .split('\n')
  .map((line) => (line ? `    ${line}` : ''))
  .join('\n')}
  </style>
</head>
<body>
${html
  .split('\n')
  .map((line) => (line ? `  ${line}` : ''))
  .join('\n')}
</body>
</html>`;
}

export function convertTableToCards(rawHtml: string, config: ConverterConfig): ConversionResult {
  const errors: ConversionErrorCode[] = [];

  if (!isValidPrefix(config.classPrefix)) {
    errors.push('invalid-prefix');
  }
  if (!isValidHexColor(config.accentColor)) {
    errors.push('invalid-accent');
  }

  if (rawHtml.trim().length === 0) {
    errors.push('empty-input');
    return emptyFailure(errors);
  }

  if (rawHtml.length > BOUNDS.maxInputLength) {
    errors.push('input-too-large');
    return emptyFailure(errors);
  }

  const parsed = parseHtmlTable(rawHtml);

  if (!parsed.tableFound) {
    errors.push('no-table-found');
    return {
      ok: false,
      errors,
      parsed,
      html: '',
      css: '',
      combined: '',
      metrics: {
        rowCount: 0,
        columnCount: 0,
        htmlBytes: 0,
        cssBytes: 0,
        combinedBytes: 0,
        injectedLabels: 0,
        strippedTagCount: parsed.strippedTagCount,
      },
    };
  }

  const totalRows = parsed.bodyRows.length + parsed.footRows.length;
  if (totalRows === 0) {
    errors.push('no-rows-found');
    return {
      ok: false,
      errors,
      parsed,
      html: '',
      css: '',
      combined: '',
      metrics: {
        rowCount: 0,
        columnCount: parsed.columnCount,
        htmlBytes: 0,
        cssBytes: 0,
        combinedBytes: 0,
        injectedLabels: 0,
        strippedTagCount: parsed.strippedTagCount,
      },
    };
  }

  const { html, injectedLabels } = buildTransformedHtml(parsed, config);
  const css = buildResponsiveCss(config);
  const combined = buildCombinedHtml(html, css, parsed.caption);

  return {
    ok: errors.length === 0,
    errors,
    parsed,
    html,
    css,
    combined,
    metrics: {
      rowCount: totalRows,
      columnCount: parsed.columnCount,
      htmlBytes: computeByteLength(html),
      cssBytes: computeByteLength(css),
      combinedBytes: computeByteLength(combined),
      injectedLabels,
      strippedTagCount: parsed.strippedTagCount,
    },
  };
}

function emptyFailure(errors: ConversionErrorCode[]): ConversionResult {
  return {
    ok: false,
    errors,
    parsed: null,
    html: '',
    css: '',
    combined: '',
    metrics: {
      rowCount: 0,
      columnCount: 0,
      htmlBytes: 0,
      cssBytes: 0,
      combinedBytes: 0,
      injectedLabels: 0,
      strippedTagCount: 0,
    },
  };
}
