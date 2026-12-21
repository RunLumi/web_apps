export const MAX_INPUT_CHARS = 500_000;
export const MAX_DEPTH = 256;
export const MAX_FILE_BYTES = 2 * 1024 * 1024;

export type XmlErrorCode =
  | 'empty'
  | 'size-limit'
  | 'depth-limit'
  | 'unexpected-eof'
  | 'invalid-declaration'
  | 'invalid-pi'
  | 'invalid-comment'
  | 'invalid-cdata'
  | 'invalid-doctype'
  | 'invalid-tag-name'
  | 'mismatched-tag'
  | 'unclosed-tag'
  | 'unexpected-close-tag'
  | 'multiple-roots'
  | 'missing-root'
  | 'content-outside-root'
  | 'duplicate-attribute'
  | 'unquoted-attribute'
  | 'missing-attribute-value'
  | 'invalid-attribute-name'
  | 'invalid-attribute-value'
  | 'expected-tag-end'
  | 'invalid-entity'
  | 'invalid-char'
  | 'invalid-json'
  | 'invalid-json-root'
  | 'invalid-option-name';

export interface XmlError {
  code: XmlErrorCode;
  line: number;
  column: number;
  offset: number;
  detail?: string;
}

export interface XmlAttribute {
  name: string;
  value: string;
}

export interface XmlTextNode {
  type: 'text';
  value: string;
}

export interface XmlCdataNode {
  type: 'cdata';
  value: string;
}

export interface XmlCommentNode {
  type: 'comment';
  value: string;
}

export interface XmlPiNode {
  type: 'pi';
  target: string;
  data: string;
}

export interface XmlElementNode {
  type: 'element';
  name: string;
  attributes: XmlAttribute[];
  children: XmlChildNode[];
  selfClosing: boolean;
}

export type XmlChildNode =
  | XmlElementNode
  | XmlTextNode
  | XmlCdataNode
  | XmlCommentNode
  | XmlPiNode;

export interface XmlDeclaration {
  version: string;
  encoding?: string;
  standalone?: string;
}

export interface XmlDocument {
  declaration: XmlDeclaration | null;
  doctype: string | null;
  prolog: Array<XmlCommentNode | XmlPiNode>;
  root: XmlElementNode;
  epilog: Array<XmlCommentNode | XmlPiNode>;
}

export interface XmlStats {
  elements: number;
  attributes: number;
  maxDepth: number;
  textNodes: number;
  comments: number;
  cdataSections: number;
  processingInstructions: number;
  namespaces: number;
  inputBytes: number;
  outputBytes: number;
  deltaRatio: number;
}

export type XmlParseResult =
  | { ok: true; doc: XmlDocument; stats: XmlStats }
  | { ok: false; error: XmlError };

export type XmlConvertResult =
  | { ok: true; output: string; stats: XmlStats }
  | { ok: false; error: XmlError };

export interface XmlToJsonOptions {
  attributePrefix: string;
  textKey: string;
  coercePrimitives: boolean;
  preserveAttributeOrder: boolean;
  alwaysArrayKeys: string[];
  ignoreComments: boolean;
  stripNamespaces: boolean;
  indent: 0 | 2 | 4;
}

export interface JsonToXmlOptions {
  rootName: string;
  itemName: string;
  attributePrefix: string;
  textKey: string;
  includeDeclaration: boolean;
  unwrapSingleRoot: boolean;
  indent: 0 | 2 | 4;
}

export interface FormatXmlOptions {
  mode: 'pretty' | 'minify';
  indent: 2 | 4;
  removeComments: boolean;
  collapseEmptyElements: boolean;
}

export type XmlPresetId = 'soap' | 'rss' | 'maven' | 'svg';

export interface XmlPreset {
  id: XmlPresetId;
  xml: string;
}

export const DEFAULT_XML_TO_JSON_OPTIONS: XmlToJsonOptions = {
  attributePrefix: '@',
  textKey: '#text',
  coercePrimitives: true,
  preserveAttributeOrder: true,
  alwaysArrayKeys: [],
  ignoreComments: true,
  stripNamespaces: false,
  indent: 2,
};

export const DEFAULT_JSON_TO_XML_OPTIONS: JsonToXmlOptions = {
  rootName: 'root',
  itemName: 'item',
  attributePrefix: '@',
  textKey: '#text',
  includeDeclaration: true,
  unwrapSingleRoot: true,
  indent: 2,
};

export const DEFAULT_FORMAT_XML_OPTIONS: FormatXmlOptions = {
  mode: 'pretty',
  indent: 2,
  removeComments: false,
  collapseEmptyElements: true,
};

export const XML_PRESETS: readonly XmlPreset[] = [
  {
    id: 'soap',
    xml: `<?xml version="1.0" encoding="UTF-8"?>
<soap:Envelope xmlns:soap="urn:runlumi:soap:envelope" xmlns:ord="urn:runlumi:orders:v2">
  <soap:Header>
    <ord:RequestMeta traceId="tr-88412" retry="false" />
  </soap:Header>
  <soap:Body>
    <!-- Verified warehouse dispatch payload -->
    <ord:OrderResponse status="fulfilled" version="2.4">
      <ord:OrderId>ORD-2026-0419</ord:OrderId>
      <ord:Total currency="USD">149.50</ord:Total>
      <ord:Items>
        <ord:Item sku="LUM-101" qty="2">
          <ord:Name>USB-C Hub &amp; Dock</ord:Name>
          <ord:UnitPrice>54.75</ord:UnitPrice>
          <ord:Taxable>true</ord:Taxable>
        </ord:Item>
        <ord:Item sku="LUM-204" qty="1">
          <ord:Name>Braided Cable (2m)</ord:Name>
          <ord:UnitPrice>40.00</ord:UnitPrice>
          <ord:Taxable>true</ord:Taxable>
        </ord:Item>
      </ord:Items>
      <ord:Note><![CDATA[Leave package at reception <Gate B>.]]></ord:Note>
    </ord:OrderResponse>
  </soap:Body>
</soap:Envelope>`,
  },
  {
    id: 'rss',
    xml: `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="urn:runlumi:dc:elements">
  <channel>
    <title>RunLumi Developer Feed</title>
    <link>https://runlumi.app/webapps/</link>
    <description>Release notes &amp; browser-first tooling guides.</description>
    <language>en</language>
    <item>
      <title>Zero-Dependency XML 1.0 Workbench</title>
      <link>https://runlumi.app/webapps/xml-json-formatter-validator</link>
      <guid isPermaLink="false">urn:runlumi:release:160</guid>
      <dc:creator>RunLumi Engineering</dc:creator>
      <pubDate>Mon, 21 Dec 2026 04:00:00 GMT</pubDate>
      <category>developer</category>
      <category>xml</category>
      <description><![CDATA[<p>Validate well-formedness &amp; convert XML ↔ JSON offline.</p>]]></description>
    </item>
  </channel>
</rss>`,
  },
  {
    id: 'maven',
    xml: `<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="urn:runlumi:maven:pom:4.0.0">
  <modelVersion>4.0.0</modelVersion>
  <groupId>app.runlumi</groupId>
  <artifactId>invoice-engine</artifactId>
  <version>1.8.3</version>
  <properties>
    <java.version>21</java.version>
    <maven.compiler.release>21</maven.compiler.release>
    <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
  </properties>
  <dependencies>
    <!-- Core JSON serialization -->
    <dependency>
      <groupId>org.slf4j</groupId>
      <artifactId>slf4j-api</artifactId>
      <version>2.0.16</version>
      <scope>compile</scope>
    </dependency>
    <dependency>
      <groupId>org.junit.jupiter</groupId>
      <artifactId>junit-jupiter</artifactId>
      <version>5.11.3</version>
      <scope>test</scope>
    </dependency>
  </dependencies>
</project>`,
  },
  {
    id: 'svg',
    xml: `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="urn:runlumi:svg:manifest" viewBox="0 0 120 40" width="120" height="40">
  <desc>Compact badge vector manifest</desc>
  <g id="badge" transform="translate(4,4)">
    <rect x="0" y="0" width="112" height="32" rx="8" fill="#1d4ed8" />
    <circle cx="18" cy="16" r="6" fill="#93c5fd" />
    <text x="34" y="21" font-family="sans-serif" font-size="13" fill="#ffffff">XML v1.0</text>
  </g>
</svg>`,
  },
];

export const DEFAULT_JSON_SAMPLE = `{
  "order": {
    "@id": "ORD-2026-0419",
    "@status": "paid",
    "customer": {
      "name": "Linh Nguyen",
      "email": "linh@runlumi.local",
      "vip": true
    },
    "items": [
      {
        "@sku": "LUM-101",
        "title": "USB-C Hub & Dock",
        "qty": 2,
        "price": 54.75
      },
      {
        "@sku": "LUM-204",
        "title": "Braided Cable (2m)",
        "qty": 1,
        "price": 40
      }
    ],
    "total": 149.5,
    "notes": null
  }
}`;

const utf8Encoder = new TextEncoder();

export function utf8ByteLength(value: string): number {
  return utf8Encoder.encode(value).byteLength;
}

function buildLineStarts(text: string): number[] {
  const starts: number[] = [0];
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    if (ch === 13) {
      if (i + 1 < text.length && text.charCodeAt(i + 1) === 10) {
        i++;
      }
      starts.push(i + 1);
    } else if (ch === 10) {
      starts.push(i + 1);
    }
  }
  return starts;
}

function offsetToLocation(lineStarts: number[], offset: number): { line: number; column: number } {
  let low = 0;
  let high = lineStarts.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (lineStarts[mid] <= offset) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  const lineIdx = Math.max(0, high);
  return {
    line: lineIdx + 1,
    column: offset - lineStarts[lineIdx] + 1,
  };
}

function isWhitespaceCode(code: number): boolean {
  return code === 0x20 || code === 0x09 || code === 0x0a || code === 0x0d;
}

function isValidXmlCodePoint(cp: number): boolean {
  return (
    cp === 0x09 ||
    cp === 0x0a ||
    cp === 0x0d ||
    (cp >= 0x20 && cp <= 0xd7ff) ||
    (cp >= 0xe000 && cp <= 0xfffd) ||
    (cp >= 0x10000 && cp <= 0x10ffff)
  );
}

const NAME_START_RE = /^[\p{L}_:]$/u;
const NAME_CHAR_RE = /^[\p{L}\p{N}_:.\-]$/u;

function isNameStart(ch: string): boolean {
  const code = ch.charCodeAt(0);
  if (code < 128) {
    return (
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      code === 95 || // _
      code === 58 // :
    );
  }
  return NAME_START_RE.test(ch);
}

function isNameChar(ch: string): boolean {
  const code = ch.charCodeAt(0);
  if (code < 128) {
    return (
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      (code >= 48 && code <= 57) ||
      code === 95 || // _
      code === 58 || // :
      code === 45 || // -
      code === 46 // .
    );
  }
  return NAME_CHAR_RE.test(ch);
}

export function isValidXmlName(name: string): boolean {
  if (!name) return false;
  let i = 0;
  const firstCp = name.codePointAt(i);
  if (firstCp === undefined) return false;
  const firstCh = String.fromCodePoint(firstCp);
  if (!isNameStart(firstCh)) return false;
  i += firstCh.length;
  while (i < name.length) {
    const cp = name.codePointAt(i);
    if (cp === undefined) return false;
    const ch = String.fromCodePoint(cp);
    if (!isNameChar(ch)) return false;
    i += ch.length;
  }
  return true;
}

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

export function escapeXmlText(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

export function escapeXmlAttribute(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function createStats(inputBytes: number, outputBytes: number): XmlStats {
  return {
    elements: 0,
    attributes: 0,
    maxDepth: 0,
    textNodes: 0,
    comments: 0,
    cdataSections: 0,
    processingInstructions: 0,
    namespaces: 0,
    inputBytes,
    outputBytes,
    deltaRatio: inputBytes > 0 ? (outputBytes - inputBytes) / inputBytes : 0,
  };
}

function isNamespaceDecl(attrName: string): boolean {
  return attrName === 'xmlns' || attrName.startsWith('xmlns:');
}

function collectElementStats(node: XmlElementNode, depth: number, stats: XmlStats): void {
  stats.elements++;
  if (depth > stats.maxDepth) stats.maxDepth = depth;
  stats.attributes += node.attributes.length;
  for (const attr of node.attributes) {
    if (isNamespaceDecl(attr.name)) {
      stats.namespaces++;
    }
  }
  for (const child of node.children) {
    if (child.type === 'element') {
      collectElementStats(child, depth + 1, stats);
    } else if (child.type === 'text') {
      if (child.value.trim().length > 0) stats.textNodes++;
    } else if (child.type === 'cdata') {
      stats.cdataSections++;
    } else if (child.type === 'comment') {
      stats.comments++;
    } else if (child.type === 'pi') {
      stats.processingInstructions++;
    }
  }
}

export function computeDocumentStats(
  doc: XmlDocument,
  inputBytes: number,
  outputBytes: number,
): XmlStats {
  const stats = createStats(inputBytes, outputBytes);
  for (const node of doc.prolog) {
    if (node.type === 'comment') stats.comments++;
    else stats.processingInstructions++;
  }
  collectElementStats(doc.root, 1, stats);
  for (const node of doc.epilog) {
    if (node.type === 'comment') stats.comments++;
    else stats.processingInstructions++;
  }
  return stats;
}

class XmlParser {
  private readonly src: string;
  private readonly len: number;
  private readonly lineStarts: number[];
  private pos = 0;

  constructor(src: string) {
    this.src = src;
    this.len = src.length;
    this.lineStarts = buildLineStarts(src);
  }

  private fail(code: XmlErrorCode, offset = this.pos, detail?: string): XmlError {
    const loc = offsetToLocation(this.lineStarts, Math.min(offset, this.len));
    return detail !== undefined
      ? { code, line: loc.line, column: loc.column, offset, detail }
      : { code, line: loc.line, column: loc.column, offset };
  }

  private skipWs(): void {
    while (this.pos < this.len && isWhitespaceCode(this.src.charCodeAt(this.pos))) {
      this.pos++;
    }
  }

  private readName(): string {
    const start = this.pos;
    if (this.pos >= this.len) return '';
    const firstCp = this.src.codePointAt(this.pos);
    if (firstCp === undefined) return '';
    const firstCh = String.fromCodePoint(firstCp);
    if (!isNameStart(firstCh)) return '';
    this.pos += firstCh.length;
    while (this.pos < this.len) {
      const cp = this.src.codePointAt(this.pos);
      if (cp === undefined) break;
      const ch = String.fromCodePoint(cp);
      if (!isNameChar(ch)) break;
      this.pos += ch.length;
    }
    return this.src.slice(start, this.pos);
  }

  private readEntity(): { ok: true; value: string } | { ok: false; error: XmlError } {
    const ampOffset = this.pos;
    this.pos++; // skip '&'
    const semiIdx = this.src.indexOf(';', this.pos);
    if (semiIdx === -1) {
      return { ok: false, error: this.fail('invalid-entity', ampOffset, '&') };
    }
    const raw = this.src.slice(this.pos, semiIdx);
    if (!raw || /\s/.test(raw) || raw.includes('<') || raw.includes('&')) {
      return { ok: false, error: this.fail('invalid-entity', ampOffset, `&${raw.slice(0, 16)}`) };
    }
    this.pos = semiIdx + 1;

    if (raw.startsWith('#')) {
      let cp = NaN;
      if (raw.startsWith('#x') || raw.startsWith('#X')) {
        const hex = raw.slice(2);
        if (!hex || !/^[0-9a-fA-F]+$/.test(hex)) {
          return { ok: false, error: this.fail('invalid-entity', ampOffset, `&${raw};`) };
        }
        cp = parseInt(hex, 16);
      } else {
        const dec = raw.slice(1);
        if (!dec || !/^[0-9]+$/.test(dec)) {
          return { ok: false, error: this.fail('invalid-entity', ampOffset, `&${raw};`) };
        }
        cp = parseInt(dec, 10);
      }
      if (!Number.isInteger(cp) || !isValidXmlCodePoint(cp)) {
        return { ok: false, error: this.fail('invalid-entity', ampOffset, `&${raw};`) };
      }
      return { ok: true, value: String.fromCodePoint(cp) };
    }

    if (Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, raw)) {
      return { ok: true, value: NAMED_ENTITIES[raw] };
    }
    return { ok: false, error: this.fail('invalid-entity', ampOffset, `&${raw};`) };
  }

  private checkIllegalChars(text: string, baseOffset: number): XmlError | null {
    for (let i = 0; i < text.length; ) {
      const cp = text.codePointAt(i);
      if (cp === undefined) break;
      if (!isValidXmlCodePoint(cp)) {
        return this.fail('invalid-char', baseOffset + i, `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`);
      }
      i += cp > 0xffff ? 2 : 1;
    }
    return null;
  }

  private readComment(): { ok: true; node: XmlCommentNode } | { ok: false; error: XmlError } {
    const start = this.pos;
    this.pos += 4; // skip '<!--'
    const closeIdx = this.src.indexOf('-->', this.pos);
    if (closeIdx === -1) {
      return { ok: false, error: this.fail('invalid-comment', start) };
    }
    const body = this.src.slice(this.pos, closeIdx);
    const doubleDash = body.indexOf('--');
    if (doubleDash !== -1) {
      return { ok: false, error: this.fail('invalid-comment', this.pos + doubleDash, '--') };
    }
    if (body.endsWith('-')) {
      return { ok: false, error: this.fail('invalid-comment', closeIdx - 1, '--->') };
    }
    const charErr = this.checkIllegalChars(body, this.pos);
    if (charErr) return { ok: false, error: charErr };
    this.pos = closeIdx + 3;
    return { ok: true, node: { type: 'comment', value: body } };
  }

  private readCdata(): { ok: true; node: XmlCdataNode } | { ok: false; error: XmlError } {
    const start = this.pos;
    this.pos += 9; // skip '<![CDATA['
    const closeIdx = this.src.indexOf(']]>', this.pos);
    if (closeIdx === -1) {
      return { ok: false, error: this.fail('invalid-cdata', start) };
    }
    const body = this.src.slice(this.pos, closeIdx);
    const charErr = this.checkIllegalChars(body, this.pos);
    if (charErr) return { ok: false, error: charErr };
    this.pos = closeIdx + 3;
    return { ok: true, node: { type: 'cdata', value: body } };
  }

  private readDoctype(): { ok: true; raw: string } | { ok: false; error: XmlError } {
    const start = this.pos;
    this.pos += 9; // skip '<!DOCTYPE'
    let depth = 0;
    let quote = '';
    while (this.pos < this.len) {
      const ch = this.src[this.pos];
      if (quote) {
        if (ch === quote) quote = '';
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '[') {
        depth++;
      } else if (ch === ']') {
        depth = Math.max(0, depth - 1);
      } else if (ch === '>' && depth === 0) {
        const raw = this.src.slice(start, this.pos + 1);
        this.pos++;
        return { ok: true, raw };
      }
      this.pos++;
    }
    return { ok: false, error: this.fail('invalid-doctype', start) };
  }

  private readDeclaration():
    | { ok: true; decl: XmlDeclaration }
    | { ok: false; error: XmlError } {
    const start = this.pos;
    this.pos += 5; // skip '<?xml'
    if (this.pos >= this.len || !isWhitespaceCode(this.src.charCodeAt(this.pos))) {
      return { ok: false, error: this.fail('invalid-declaration', start) };
    }
    const closeIdx = this.src.indexOf('?>', this.pos);
    if (closeIdx === -1) {
      return { ok: false, error: this.fail('invalid-declaration', start) };
    }

    const attrs: Array<{ name: string; value: string; offset: number }> = [];
    const seen = new Set<string>();

    while (this.pos < closeIdx) {
      this.skipWs();
      if (this.pos >= closeIdx) break;
      const nameOffset = this.pos;
      const name = this.readName();
      if (!name) {
        return { ok: false, error: this.fail('invalid-declaration', nameOffset) };
      }
      if (seen.has(name)) {
        return { ok: false, error: this.fail('duplicate-attribute', nameOffset, name) };
      }
      seen.add(name);
      this.skipWs();
      if (this.pos >= closeIdx || this.src[this.pos] !== '=') {
        return { ok: false, error: this.fail('invalid-declaration', this.pos, name) };
      }
      this.pos++;
      this.skipWs();
      const quote = this.src[this.pos];
      if (quote !== '"' && quote !== "'") {
        return { ok: false, error: this.fail('unquoted-attribute', this.pos, name) };
      }
      this.pos++;
      const valStart = this.pos;
      const valEnd = this.src.indexOf(quote, this.pos);
      if (valEnd === -1 || valEnd > closeIdx) {
        return { ok: false, error: this.fail('invalid-declaration', valStart, name) };
      }
      const value = this.src.slice(valStart, valEnd);
      this.pos = valEnd + 1;
      attrs.push({ name, value, offset: nameOffset });
    }

    this.pos = closeIdx + 2;

    if (attrs.length === 0 || attrs[0].name !== 'version') {
      return { ok: false, error: this.fail('invalid-declaration', start, 'version') };
    }
    const version = attrs[0].value;
    if (version !== '1.0' && version !== '1.1') {
      return { ok: false, error: this.fail('invalid-declaration', attrs[0].offset, version) };
    }

    let encoding: string | undefined;
    let standalone: string | undefined;
    let idx = 1;

    if (idx < attrs.length && attrs[idx].name === 'encoding') {
      if (!/^[A-Za-z][A-Za-z0-9._-]*$/.test(attrs[idx].value)) {
        return { ok: false, error: this.fail('invalid-declaration', attrs[idx].offset, attrs[idx].value) };
      }
      encoding = attrs[idx].value;
      idx++;
    }
    if (idx < attrs.length && attrs[idx].name === 'standalone') {
      if (attrs[idx].value !== 'yes' && attrs[idx].value !== 'no') {
        return { ok: false, error: this.fail('invalid-declaration', attrs[idx].offset, attrs[idx].value) };
      }
      standalone = attrs[idx].value;
      idx++;
    }
    if (idx !== attrs.length) {
      return { ok: false, error: this.fail('invalid-declaration', attrs[idx].offset, attrs[idx].name) };
    }

    return { ok: true, decl: { version, encoding, standalone } };
  }

  private readPi(): { ok: true; node: XmlPiNode } | { ok: false; error: XmlError } {
    const start = this.pos;
    this.pos += 2; // skip '<?'
    const target = this.readName();
    if (!target) {
      return { ok: false, error: this.fail('invalid-pi', start) };
    }
    if (target.toLowerCase() === 'xml') {
      return { ok: false, error: this.fail('invalid-declaration', start, '<?xml?>') };
    }
    const closeIdx = this.src.indexOf('?>', this.pos);
    if (closeIdx === -1) {
      return { ok: false, error: this.fail('invalid-pi', start, target) };
    }
    const nextCode = this.src.charCodeAt(this.pos);
    if (this.pos < closeIdx && !isWhitespaceCode(nextCode)) {
      return { ok: false, error: this.fail('invalid-pi', this.pos, target) };
    }
    const data = this.src.slice(this.pos, closeIdx).trim();
    const charErr = this.checkIllegalChars(data, this.pos);
    if (charErr) return { ok: false, error: charErr };
    this.pos = closeIdx + 2;
    return { ok: true, node: { type: 'pi', target, data } };
  }

  private readAttributeValue(): { ok: true; value: string } | { ok: false; error: XmlError } {
    const quote = this.src[this.pos];
    this.pos++;
    let value = '';
    while (this.pos < this.len) {
      const ch = this.src[this.pos];
      if (ch === quote) {
        this.pos++;
        return { ok: true, value };
      }
      if (ch === '<') {
        return { ok: false, error: this.fail('invalid-attribute-value', this.pos, '<') };
      }
      if (ch === '&') {
        const ent = this.readEntity();
        if (!ent.ok) return ent;
        value += ent.value;
        continue;
      }
      const cp = this.src.codePointAt(this.pos);
      if (cp === undefined || !isValidXmlCodePoint(cp)) {
        return { ok: false, error: this.fail('invalid-char', this.pos) };
      }
      value += String.fromCodePoint(cp);
      this.pos += cp > 0xffff ? 2 : 1;
    }
    return { ok: false, error: this.fail('unexpected-eof', this.pos) };
  }

  private readText(): { ok: true; node: XmlTextNode } | { ok: false; error: XmlError } {
    const startOffset = this.pos;
    let value = '';
    while (this.pos < this.len && this.src[this.pos] !== '<') {
      const ch = this.src[this.pos];
      if (ch === ']' && this.src[this.pos + 1] === ']' && this.src[this.pos + 2] === '>') {
        return { ok: false, error: this.fail('invalid-cdata', this.pos, ']]>') };
      }
      if (ch === '&') {
        const ent = this.readEntity();
        if (!ent.ok) return ent;
        value += ent.value;
        continue;
      }
      const cp = this.src.codePointAt(this.pos);
      if (cp === undefined || !isValidXmlCodePoint(cp)) {
        return { ok: false, error: this.fail('invalid-char', this.pos) };
      }
      value += String.fromCodePoint(cp);
      this.pos += cp > 0xffff ? 2 : 1;
    }
    if (this.pos < startOffset) {
      return { ok: false, error: this.fail('invalid-char', startOffset) };
    }
    return { ok: true, node: { type: 'text', value } };
  }

  private readOpenTag():
    | { ok: true; name: string; attributes: XmlAttribute[]; selfClosing: boolean; offset: number }
    | { ok: false; error: XmlError } {
    const tagOffset = this.pos;
    this.pos++; // skip '<'
    const name = this.readName();
    if (!name) {
      return { ok: false, error: this.fail('invalid-tag-name', this.pos) };
    }

    const attributes: XmlAttribute[] = [];
    const seenAttrs = new Set<string>();

    while (this.pos < this.len) {
      const wsStart = this.pos;
      this.skipWs();
      const hadWhitespace = this.pos > wsStart;

      if (this.pos >= this.len) {
        return { ok: false, error: this.fail('unexpected-eof', this.pos, name) };
      }
      if (this.src[this.pos] === '>') {
        this.pos++;
        return { ok: true, name, attributes, selfClosing: false, offset: tagOffset };
      }
      if (this.src[this.pos] === '/' && this.src[this.pos + 1] === '>') {
        this.pos += 2;
        return { ok: true, name, attributes, selfClosing: true, offset: tagOffset };
      }

      if (!hadWhitespace) {
        return { ok: false, error: this.fail('expected-tag-end', this.pos, name) };
      }

      const attrOffset = this.pos;
      const attrName = this.readName();
      if (!attrName) {
        return { ok: false, error: this.fail('invalid-attribute-name', attrOffset, name) };
      }
      if (seenAttrs.has(attrName)) {
        return { ok: false, error: this.fail('duplicate-attribute', attrOffset, attrName) };
      }
      seenAttrs.add(attrName);

      this.skipWs();
      if (this.pos >= this.len || this.src[this.pos] !== '=') {
        return { ok: false, error: this.fail('missing-attribute-value', this.pos, attrName) };
      }
      this.pos++;
      this.skipWs();
      if (this.pos >= this.len) {
        return { ok: false, error: this.fail('unexpected-eof', this.pos, attrName) };
      }
      const nextCh = this.src[this.pos];
      if (nextCh !== '"' && nextCh !== "'") {
        return { ok: false, error: this.fail('unquoted-attribute', this.pos, attrName) };
      }

      const attrVal = this.readAttributeValue();
      if (!attrVal.ok) return attrVal;
      attributes.push({ name: attrName, value: attrVal.value });
    }

    return { ok: false, error: this.fail('unexpected-eof', this.pos, name) };
  }

  private readCloseTag():
    | { ok: true; name: string; offset: number }
    | { ok: false; error: XmlError } {
    const tagOffset = this.pos;
    this.pos += 2; // skip '</'
    const name = this.readName();
    if (!name) {
      return { ok: false, error: this.fail('invalid-tag-name', this.pos) };
    }
    this.skipWs();
    if (this.pos >= this.len || this.src[this.pos] !== '>') {
      return { ok: false, error: this.fail('expected-tag-end', this.pos, name) };
    }
    this.pos++;
    return { ok: true, name, offset: tagOffset };
  }

  parse(): XmlParseResult {
    const inputBytes = utf8ByteLength(this.src);
    if (this.src.trim().length === 0) {
      return { ok: false, error: this.fail('empty', 0) };
    }

    let declaration: XmlDeclaration | null = null;
    let doctype: string | null = null;
    const prolog: Array<XmlCommentNode | XmlPiNode> = [];
    const epilog: Array<XmlCommentNode | XmlPiNode> = [];
    let root: XmlElementNode | null = null;

    // XML declaration must appear at very beginning (index 0)
    if (this.src.startsWith('<?xml')) {
      const next = this.src.charCodeAt(5);
      if (Number.isNaN(next) || isWhitespaceCode(next)) {
        const declRes = this.readDeclaration();
        if (!declRes.ok) return { ok: false, error: declRes.error };
        declaration = declRes.decl;
      }
    }

    const stack: Array<{ node: XmlElementNode; offset: number }> = [];

    while (this.pos < this.len) {
      if (this.src[this.pos] === '<') {
        if (this.src.startsWith('<!--', this.pos)) {
          const commentRes = this.readComment();
          if (!commentRes.ok) return { ok: false, error: commentRes.error };
          if (stack.length > 0) {
            stack[stack.length - 1].node.children.push(commentRes.node);
          } else if (root === null) {
            prolog.push(commentRes.node);
          } else {
            epilog.push(commentRes.node);
          }
          continue;
        }

        if (this.src.startsWith('<![CDATA[', this.pos)) {
          if (stack.length === 0) {
            return { ok: false, error: this.fail('content-outside-root', this.pos, 'CDATA') };
          }
          const cdataRes = this.readCdata();
          if (!cdataRes.ok) return { ok: false, error: cdataRes.error };
          stack[stack.length - 1].node.children.push(cdataRes.node);
          continue;
        }

        if (this.src.startsWith('<!DOCTYPE', this.pos)) {
          if (stack.length > 0 || root !== null || doctype !== null) {
            return { ok: false, error: this.fail('invalid-doctype', this.pos) };
          }
          const doctypeRes = this.readDoctype();
          if (!doctypeRes.ok) return { ok: false, error: doctypeRes.error };
          doctype = doctypeRes.raw;
          continue;
        }

        if (this.src.startsWith('<?', this.pos)) {
          const piRes = this.readPi();
          if (!piRes.ok) return { ok: false, error: piRes.error };
          if (stack.length > 0) {
            stack[stack.length - 1].node.children.push(piRes.node);
          } else if (root === null) {
            prolog.push(piRes.node);
          } else {
            epilog.push(piRes.node);
          }
          continue;
        }

        if (this.src.startsWith('</', this.pos)) {
          const closeRes = this.readCloseTag();
          if (!closeRes.ok) return { ok: false, error: closeRes.error };
          if (stack.length === 0) {
            return { ok: false, error: this.fail('unexpected-close-tag', closeRes.offset, closeRes.name) };
          }
          const openEntry = stack[stack.length - 1];
          if (openEntry.node.name !== closeRes.name) {
            return {
              ok: false,
              error: this.fail(
                'mismatched-tag',
                closeRes.offset,
                `<${openEntry.node.name}> / </${closeRes.name}>`,
              ),
            };
          }
          stack.pop();
          continue;
        }

        if (this.src.startsWith('<!', this.pos)) {
          return { ok: false, error: this.fail('invalid-tag-name', this.pos, '<!') };
        }

        // Opening or self-closing tag
        if (stack.length === 0 && root !== null) {
          const peekNamePos = this.pos;
          const openAttempt = this.readOpenTag();
          const detail = openAttempt.ok ? openAttempt.name : undefined;
          return { ok: false, error: this.fail('multiple-roots', peekNamePos, detail) };
        }

        const openRes = this.readOpenTag();
        if (!openRes.ok) return { ok: false, error: openRes.error };

        const elem: XmlElementNode = {
          type: 'element',
          name: openRes.name,
          attributes: openRes.attributes,
          children: [],
          selfClosing: openRes.selfClosing,
        };

        if (stack.length === 0) {
          root = elem;
        } else {
          stack[stack.length - 1].node.children.push(elem);
        }

        if (!openRes.selfClosing) {
          if (stack.length + 1 > MAX_DEPTH) {
            return { ok: false, error: this.fail('depth-limit', openRes.offset, openRes.name) };
          }
          stack.push({ node: elem, offset: openRes.offset });
        }
        continue;
      }

      // Character data
      const textStart = this.pos;
      const textRes = this.readText();
      if (!textRes.ok) return { ok: false, error: textRes.error };
      if (stack.length > 0) {
        stack[stack.length - 1].node.children.push(textRes.node);
      } else if (textRes.node.value.trim().length > 0) {
        return {
          ok: false,
          error: this.fail('content-outside-root', textStart, textRes.node.value.trim().slice(0, 20)),
        };
      }
    }

    if (stack.length > 0) {
      const unclosed = stack[stack.length - 1];
      return { ok: false, error: this.fail('unclosed-tag', unclosed.offset, unclosed.node.name) };
    }

    if (root === null) {
      return { ok: false, error: this.fail('missing-root', this.pos) };
    }

    const doc: XmlDocument = { declaration, doctype, prolog, root, epilog };
    const stats = computeDocumentStats(doc, inputBytes, inputBytes);
    return { ok: true, doc, stats };
  }
}

export function parseXml(rawInput: string): XmlParseResult {
  const input = rawInput.startsWith('\uFEFF') ? rawInput.slice(1) : rawInput;
  if (input.length > MAX_INPUT_CHARS) {
    return { ok: false, error: { code: 'size-limit', line: 1, column: 1, offset: 0 } };
  }
  return new XmlParser(input).parse();
}

function stripNamespacePrefix(name: string): string {
  const colonIdx = name.indexOf(':');
  return colonIdx === -1 ? name : name.slice(colonIdx + 1);
}

const NUMBER_RE = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

function coerceTextValue(raw: string): string | number | boolean | null {
  const trimmed = raw.trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;
  if (NUMBER_RE.test(trimmed)) {
    // Preserve very long integer-like strings (e.g. snowflake IDs) to avoid IEEE 754 precision loss.
    const isInt = !trimmed.includes('.') && !trimmed.includes('e') && !trimmed.includes('E');
    const digits = trimmed.startsWith('-') ? trimmed.slice(1) : trimmed;
    if (isInt && digits.length > 15) return trimmed;
    const num = Number(trimmed);
    if (Number.isFinite(num)) return num;
  }
  return trimmed;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function elementToJsonValue(
  node: XmlElementNode,
  opts: XmlToJsonOptions,
  forceArraySet: ReadonlySet<string>,
): unknown {
  const attrs = opts.stripNamespaces
    ? node.attributes.filter((a) => !isNamespaceDecl(a.name))
    : node.attributes;

  const sortedAttrs = opts.preserveAttributeOrder
    ? attrs
    : [...attrs].sort((a, b) => a.name.localeCompare(b.name));

  const childElements: XmlElementNode[] = [];
  const commentValues: string[] = [];
  const textParts: string[] = [];

  for (const child of node.children) {
    if (child.type === 'element') {
      childElements.push(child);
    } else if (child.type === 'text') {
      if (child.value.trim().length > 0) {
        textParts.push(child.value.trim());
      }
    } else if (child.type === 'cdata') {
      textParts.push(child.value);
    } else if (child.type === 'comment' && !opts.ignoreComments) {
      commentValues.push(child.value.trim());
    }
  }

  const hasAttrs = sortedAttrs.length > 0;
  const hasChildren = childElements.length > 0;
  const hasComments = commentValues.length > 0;
  const combinedText = textParts.join(' ');
  const hasText = textParts.length > 0;

  if (!hasAttrs && !hasChildren && !hasComments) {
    if (!hasText) return null;
    return opts.coercePrimitives ? coerceTextValue(combinedText) : combinedText;
  }

  const result: Record<string, unknown> = {};

  for (const attr of sortedAttrs) {
    const rawName = opts.stripNamespaces ? stripNamespacePrefix(attr.name) : attr.name;
    const key = opts.attributePrefix + rawName;
    result[key] = opts.coercePrimitives ? coerceTextValue(attr.value) : attr.value;
  }

  if (hasComments) {
    result['#comment'] = commentValues.length === 1 ? commentValues[0] : commentValues;
  }

  const textKey = opts.textKey || '#text';
  if (hasText && (hasAttrs || hasChildren || hasComments)) {
    result[textKey] = opts.coercePrimitives ? coerceTextValue(combinedText) : combinedText;
  }

  for (const child of childElements) {
    const key = opts.stripNamespaces ? stripNamespacePrefix(child.name) : child.name;
    const converted = elementToJsonValue(child, opts, forceArraySet);
    const shouldForceArray =
      forceArraySet.has(child.name) ||
      forceArraySet.has(stripNamespacePrefix(child.name)) ||
      forceArraySet.has(key);

    if (Object.prototype.hasOwnProperty.call(result, key)) {
      const existing = result[key];
      if (Array.isArray(existing)) {
        existing.push(converted);
      } else {
        result[key] = [existing, converted];
      }
    } else {
      result[key] = shouldForceArray ? [converted] : converted;
    }
  }

  return result;
}

export function xmlToJson(
  rawInput: string,
  partialOptions: Partial<XmlToJsonOptions> = {},
): XmlConvertResult {
  const opts: XmlToJsonOptions = {
    ...DEFAULT_XML_TO_JSON_OPTIONS,
    ...partialOptions,
  };
  const parsed = parseXml(rawInput);
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const forceArraySet = new Set(
    opts.alwaysArrayKeys.map((k) => k.trim()).filter((k) => k.length > 0),
  );
  const rootKey = opts.stripNamespaces
    ? stripNamespacePrefix(parsed.doc.root.name)
    : parsed.doc.root.name;
  const rootVal = elementToJsonValue(parsed.doc.root, opts, forceArraySet);
  const jsonObj: Record<string, unknown> = { [rootKey]: rootVal };

  const output = opts.indent === 0 ? JSON.stringify(jsonObj) : JSON.stringify(jsonObj, null, opts.indent);
  const outputBytes = utf8ByteLength(output);
  const stats = computeDocumentStats(parsed.doc, parsed.stats.inputBytes, outputBytes);
  return { ok: true, output, stats };
}

function serializeJsonElement(
  tagName: string,
  value: unknown,
  opts: JsonToXmlOptions,
  depth: number,
): string {
  const pretty = opts.indent > 0;
  const pad = pretty ? ' '.repeat(opts.indent * depth) : '';
  const nl = pretty ? '\n' : '';
  const safeTag = isValidXmlName(tagName) ? tagName : opts.itemName;

  if (value === null || value === undefined) {
    return `${pad}<${safeTag} />`;
  }

  if (Array.isArray(value)) {
    return value
      .map((item) => serializeJsonElement(safeTag, item, opts, depth))
      .join(nl);
  }

  if (typeof value !== 'object') {
    const text = escapeXmlText(String(value));
    return `${pad}<${safeTag}>${text}</${safeTag}>`;
  }

  const obj = value as Record<string, unknown>;
  const attrs: string[] = [];
  const childLines: string[] = [];
  let inlineText: string | null = null;
  const prefix = opts.attributePrefix;
  const textKey = opts.textKey || '#text';

  for (const [k, v] of Object.entries(obj)) {
    if (prefix && k.startsWith(prefix) && k.length > prefix.length) {
      const attrName = k.slice(prefix.length);
      if (isValidXmlName(attrName) && v !== null && v !== undefined && typeof v !== 'object') {
        attrs.push(` ${attrName}="${escapeXmlAttribute(String(v))}"`);
      }
      continue;
    }
    if (k === '#comment') {
      const comments = Array.isArray(v) ? v : [v];
      for (const c of comments) {
        if (c !== null && c !== undefined) {
          const safeComment = String(c).replaceAll('--', '- -');
          childLines.push(`${pretty ? ' '.repeat(opts.indent * (depth + 1)) : ''}<!-- ${safeComment} -->`);
        }
      }
      continue;
    }
    if (k === textKey) {
      if (v !== null && v !== undefined) {
        inlineText = escapeXmlText(String(v));
      }
      continue;
    }
    if (Array.isArray(v)) {
      for (const item of v) {
        childLines.push(serializeJsonElement(k, item, opts, depth + 1));
      }
    } else {
      childLines.push(serializeJsonElement(k, v, opts, depth + 1));
    }
  }

  const attrStr = attrs.join('');
  if (childLines.length === 0 && inlineText === null) {
    return `${pad}<${safeTag}${attrStr} />`;
  }
  if (childLines.length === 0 && inlineText !== null) {
    return `${pad}<${safeTag}${attrStr}>${inlineText}</${safeTag}>`;
  }
  const textLine =
    inlineText !== null
      ? `${pretty ? ' '.repeat(opts.indent * (depth + 1)) : ''}${inlineText}${nl}`
      : '';
  return `${pad}<${safeTag}${attrStr}>${nl}${textLine}${childLines.join(nl)}${nl}${pad}</${safeTag}>`;
}

export function jsonToXml(
  rawInput: string,
  partialOptions: Partial<JsonToXmlOptions> = {},
): XmlConvertResult {
  const opts: JsonToXmlOptions = {
    ...DEFAULT_JSON_TO_XML_OPTIONS,
    ...partialOptions,
  };
  const input = rawInput.startsWith('\uFEFF') ? rawInput.slice(1) : rawInput;
  if (input.length > MAX_INPUT_CHARS) {
    return { ok: false, error: { code: 'size-limit', line: 1, column: 1, offset: 0 } };
  }
  if (input.trim().length === 0) {
    return { ok: false, error: { code: 'empty', line: 1, column: 1, offset: 0 } };
  }

  const rootName = opts.rootName.trim() || 'root';
  const itemName = opts.itemName.trim() || 'item';
  if (!isValidXmlName(rootName)) {
    return { ok: false, error: { code: 'invalid-option-name', line: 1, column: 1, offset: 0, detail: rootName } };
  }
  if (!isValidXmlName(itemName)) {
    return { ok: false, error: { code: 'invalid-option-name', line: 1, column: 1, offset: 0, detail: itemName } };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(input);
  } catch (err) {
    const msg = err instanceof Error ? err.message : undefined;
    return {
      ok: false,
      error: { code: 'invalid-json', line: 1, column: 1, offset: 0, detail: msg },
    };
  }

  const effectiveOpts: JsonToXmlOptions = { ...opts, rootName, itemName };
  const pretty = effectiveOpts.indent > 0;
  const nl = pretty ? '\n' : '';
  const decl = effectiveOpts.includeDeclaration ? `<?xml version="1.0" encoding="UTF-8"?>${nl}` : '';

  let body: string;
  if (isPlainObject(parsedJson)) {
    const keys = Object.keys(parsedJson);
    const singleKey = keys.length === 1 ? keys[0] : '';
    const canUnwrap =
      effectiveOpts.unwrapSingleRoot &&
      keys.length === 1 &&
      isValidXmlName(singleKey) &&
      singleKey !== '#comment' &&
      singleKey !== (effectiveOpts.textKey || '#text') &&
      !(effectiveOpts.attributePrefix && singleKey.startsWith(effectiveOpts.attributePrefix)) &&
      !Array.isArray(parsedJson[singleKey]);

    if (canUnwrap) {
      body = serializeJsonElement(singleKey, parsedJson[singleKey], effectiveOpts, 0);
    } else {
      body = serializeJsonElement(rootName, parsedJson, effectiveOpts, 0);
    }
  } else if (Array.isArray(parsedJson)) {
    const inner = parsedJson
      .map((item) => serializeJsonElement(itemName, item, effectiveOpts, 1))
      .join(nl);
    body = parsedJson.length === 0
      ? `<${rootName} />`
      : `<${rootName}>${nl}${inner}${nl}</${rootName}>`;
  } else {
    body = serializeJsonElement(rootName, parsedJson, effectiveOpts, 0);
  }

  const output = decl + body;
  const inputBytes = utf8ByteLength(input);
  const outputBytes = utf8ByteLength(output);
  const reParsed = parseXml(output);
  const stats = reParsed.ok
    ? computeDocumentStats(reParsed.doc, inputBytes, outputBytes)
    : createStats(inputBytes, outputBytes);

  return { ok: true, output, stats };
}

function formatAttributes(attrs: XmlAttribute[]): string {
  return attrs.map((a) => ` ${a.name}="${escapeXmlAttribute(a.value)}"`).join('');
}

function formatDeclaration(decl: XmlDeclaration): string {
  const parts = [`version="${decl.version}"`];
  if (decl.encoding) parts.push(`encoding="${decl.encoding}"`);
  if (decl.standalone) parts.push(`standalone="${decl.standalone}"`);
  return `<?xml ${parts.join(' ')}?>`;
}

function serializeElementNode(
  node: XmlElementNode,
  opts: FormatXmlOptions,
  depth: number,
): string {
  const pretty = opts.mode === 'pretty';
  const pad = pretty ? ' '.repeat(opts.indent * depth) : '';
  const attrStr = formatAttributes(node.attributes);

  const effectiveChildren = node.children.filter((c) => {
    if (c.type === 'comment' && opts.removeComments) return false;
    if (c.type === 'text' && c.value.trim().length === 0) return false;
    return true;
  });

  if (effectiveChildren.length === 0) {
    if (opts.collapseEmptyElements) {
      return `${pad}<${node.name}${attrStr} />`;
    }
    return `${pad}<${node.name}${attrStr}></${node.name}>`;
  }

  const hasNonInline = effectiveChildren.some(
    (c) => c.type === 'element' || c.type === 'comment' || c.type === 'pi',
  );

  if (!hasNonInline) {
    const inline = effectiveChildren
      .map((c) => {
        if (c.type === 'cdata') return `<![CDATA[${c.value}]]>`;
        if (c.type === 'text') {
          return escapeXmlText(pretty ? c.value.trim() : c.value.replace(/\s+/g, ' ').trim());
        }
        return '';
      })
      .join('');
    return `${pad}<${node.name}${attrStr}>${inline}</${node.name}>`;
  }

  const childLines = effectiveChildren.map((child) => {
    if (child.type === 'element') {
      return serializeElementNode(child, opts, depth + 1);
    }
    const childPad = pretty ? ' '.repeat(opts.indent * (depth + 1)) : '';
    if (child.type === 'comment') {
      return `${childPad}<!--${child.value}-->`;
    }
    if (child.type === 'cdata') {
      return `${childPad}<![CDATA[${child.value}]]>`;
    }
    if (child.type === 'pi') {
      return child.data ? `${childPad}<?${child.target} ${child.data}?>` : `${childPad}<?${child.target}?>`;
    }
    return `${childPad}${escapeXmlText(child.value.trim())}`;
  });

  if (!pretty) {
    return `<${node.name}${attrStr}>${childLines.join('')}</${node.name}>`;
  }
  return `${pad}<${node.name}${attrStr}>\n${childLines.join('\n')}\n${pad}</${node.name}>`;
}

export function formatXml(
  rawInput: string,
  partialOptions: Partial<FormatXmlOptions> = {},
): XmlConvertResult {
  const opts: FormatXmlOptions = {
    ...DEFAULT_FORMAT_XML_OPTIONS,
    ...partialOptions,
  };
  const parsed = parseXml(rawInput);
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const pretty = opts.mode === 'pretty';
  const parts: string[] = [];

  if (parsed.doc.declaration) {
    parts.push(formatDeclaration(parsed.doc.declaration));
  }
  if (parsed.doc.doctype) {
    parts.push(pretty ? parsed.doc.doctype : parsed.doc.doctype.replace(/\s+/g, ' ').trim());
  }
  for (const node of parsed.doc.prolog) {
    if (node.type === 'comment') {
      if (!opts.removeComments) parts.push(`<!--${node.value}-->`);
    } else {
      parts.push(node.data ? `<?${node.target} ${node.data}?>` : `<?${node.target}?>`);
    }
  }
  parts.push(serializeElementNode(parsed.doc.root, opts, 0));
  for (const node of parsed.doc.epilog) {
    if (node.type === 'comment') {
      if (!opts.removeComments) parts.push(`<!--${node.value}-->`);
    } else {
      parts.push(node.data ? `<?${node.target} ${node.data}?>` : `<?${node.target}?>`);
    }
  }

  const output = pretty ? parts.join('\n') : parts.join('');
  const outputBytes = utf8ByteLength(output);
  const stats = computeDocumentStats(parsed.doc, parsed.stats.inputBytes, outputBytes);
  return { ok: true, output, stats };
}
