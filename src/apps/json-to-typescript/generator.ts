export const MAX_INPUT_BYTES = 500 * 1024;
export const MAX_NESTING_DEPTH = 32;

export type OutputMode = 'ts-interface' | 'ts-type' | 'zod';

export type PresetId = 'user' | 'products' | 'config';

export type GenerateOptions = {
  mode: OutputMode;
  rootName: string;
  exportTypes: boolean;
  readonly: boolean;
  inlineNested: boolean;
  optionalAll: boolean;
  detectIsoDates: boolean;
};

export type GenerateStats = {
  keyCount: number;
  typeCount: number;
  optionalCount: number;
  nullableCount: number;
  isoDateCount: number;
};

export type GenerateErrorCode = 'empty' | 'tooLarge' | 'maxDepth' | 'invalidJson';

export type GenerateResult =
  | {
      ok: true;
      code: string;
      fileName: string;
      rootTypeName: string;
      stats: GenerateStats;
    }
  | {
      ok: false;
      error: GenerateErrorCode;
      detail?: string;
      line?: number;
      column?: number;
    };

export type IsoStringFormat = 'datetime' | 'datetime-offset' | 'date';

type PrimitiveNode =
  | { kind: 'primitive'; type: 'string'; isoFormat?: IsoStringFormat }
  | { kind: 'primitive'; type: 'number' | 'boolean' | 'null' };

type UnknownNode = { kind: 'unknown' };

type ArrayNode = { kind: 'array'; element: TypeNode };

type FieldNode = {
  key: string;
  optional: boolean;
  type: TypeNode;
};

type ObjectNode = {
  kind: 'object';
  fields: FieldNode[];
};

type UnionNode = {
  kind: 'union';
  members: TypeNode[];
};

type TypeNode = PrimitiveNode | UnknownNode | ArrayNode | ObjectNode | UnionNode;

type Declaration = {
  name: string;
  code: string;
};

const VALID_IDENTIFIER_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const ISO_DATETIME_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(Z|([+-]\d{2}:\d{2}))$/;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const PRESET_JSON: Record<PresetId, string> = {
  user: JSON.stringify(
    {
      id: 1042,
      fullName: 'Nguyen Minh Anh',
      email: 'minh.anh@example.com',
      isActive: true,
      createdAt: '2026-03-14T09:30:00Z',
      address: {
        street: '128 Le Loi Blvd',
        city: 'Ho Chi Minh City',
        'postal-code': '700000',
      },
      tags: ['pro', 'beta-tester'],
      posts: [
        {
          id: 1,
          title: 'Type-safe API clients',
          summary: 'Inferring TypeScript interfaces from real payloads.',
          rating: 4.8,
          publishedAt: '2026-03-10',
        },
        {
          id: 2,
          title: 'Runtime validation with Zod',
          rating: null,
          publishedAt: '2026-03-14',
        },
      ],
    },
    null,
    2,
  ),
  products: JSON.stringify(
    [
      {
        sku: 'KB-MECH-01',
        name: 'Tactile Mechanical Keyboard',
        price: 89.5,
        inStock: true,
        discount: 10,
        updatedAt: '2026-04-02T14:20:00+07:00',
        specs: {
          switches: 'Brown',
          wireless: true,
          batteryHours: 120,
        },
        attachments: [],
      },
      {
        sku: 'MS-ERGO-02',
        name: 'Wireless Ergonomic Mouse',
        price: 49,
        inStock: false,
        discount: null,
        updatedAt: '2026-04-03T08:00:00Z',
        specs: {
          wireless: true,
          dpi: 4000,
        },
        attachments: ['manual.pdf'],
      },
    ],
    null,
    2,
  ),
  config: JSON.stringify(
    {
      'app-name': 'lumi-analytics',
      version: '2.4.0',
      port: 8080,
      debug: false,
      webhookSecret: null,
      allowedOrigins: ['https://runlumi.app', 'http://localhost:4321'],
      features: {
        darkMode: true,
        exportCsv: true,
        maxUploadMb: 25,
      },
      retryPolicy: {
        attempts: 3,
        backoffMs: [250, 500, 1000],
      },
      metadata: {
        'x-region': 'ap-southeast-1',
        deployedAt: '2026-04-12T18:45:12Z',
      },
    },
    null,
    2,
  ),
};

export const DEFAULT_JSON = PRESET_JSON.user;

export const DEFAULT_OPTIONS: GenerateOptions = {
  mode: 'ts-interface',
  rootName: 'Root',
  exportTypes: true,
  readonly: false,
  inlineNested: false,
  optionalAll: false,
  detectIsoDates: true,
};

function getUtf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function detectIsoFormat(value: string): IsoStringFormat | undefined {
  const dtMatch = ISO_DATETIME_RE.exec(value);
  if (dtMatch) {
    const year = Number(dtMatch[1]);
    const month = Number(dtMatch[2]);
    const day = Number(dtMatch[3]);
    const hour = Number(dtMatch[4]);
    const minute = Number(dtMatch[5]);
    const second = dtMatch[6] !== undefined ? Number(dtMatch[6]) : 0;
    if (!isValidCalendarDate(year, month, day) || hour > 23 || minute > 59 || second > 59) {
      return undefined;
    }
    const tz = dtMatch[7];
    if (tz !== 'Z') {
      const tzHour = Number(tz.slice(1, 3));
      const tzMinute = Number(tz.slice(4, 6));
      if (tzHour > 23 || tzMinute > 59) return undefined;
      return 'datetime-offset';
    }
    return 'datetime';
  }

  const dMatch = ISO_DATE_RE.exec(value);
  if (dMatch) {
    const year = Number(dMatch[1]);
    const month = Number(dMatch[2]);
    const day = Number(dMatch[3]);
    if (!isValidCalendarDate(year, month, day)) return undefined;
    return 'date';
  }

  return undefined;
}

function splitWords(raw: string): string[] {
  return raw
    .normalize('NFC')
    .replace(/([\p{Ll}\p{Nd}])(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2')
    .replace(/[\uFE00-\uFE0F]/gu, '')
    .split(/[^\p{L}\p{Mn}\p{Mc}\p{Nd}]+/u)
    .filter(Boolean);
}

// Singulars that end in -ie. The -ies to -y rule below would make "movies" into "movy".
const IE_SINGULARS = new Set([
  'auntie',
  'beanie',
  'birdie',
  'brownie',
  'calorie',
  'cookie',
  'die',
  'foodie',
  'freebie',
  'genie',
  'goalie',
  'groupie',
  'hippie',
  'lie',
  'magpie',
  'movie',
  'newbie',
  'pie',
  'prairie',
  'rookie',
  'selfie',
  'sortie',
  'tie',
  'veggie',
  'zombie',
]);

// Plurals that are also their own singular.
const UNCHANGED_PLURALS = new Set(['news', 'series', 'species']);

// Plurals ending in -ches or -uses whose singular keeps the e.
const E_SINGULAR_PLURALS = new Set([
  'accuses',
  'aches',
  'avalanches',
  'caches',
  'excuses',
  'fuses',
  'headaches',
  'muses',
  'mustaches',
  'niches',
  'quiches',
  'refuses',
  'toothaches',
]);

export function singularize(word: string): string {
  if (word.length <= 2) return word;
  const lower = word.toLowerCase();
  if (lower.endsWith('ss') || lower.endsWith('us') || lower.endsWith('is')) {
    return word;
  }
  // Exceptions apply to the last word, so "topMovies" is treated like "movies".
  const last = (splitWords(word).at(-1) ?? word).toLowerCase();
  if (UNCHANGED_PLURALS.has(last)) {
    return word;
  }
  if (lower.endsWith('ies') && IE_SINGULARS.has(last.slice(0, -1))) {
    return word.slice(0, -1);
  }
  if (/[^aeiou]ies$/i.test(word)) {
    return word.slice(0, -3) + 'y';
  }
  if (/quizzes$/i.test(word)) {
    return word.slice(0, -3);
  }
  // Most -ses and -zes plurals only add s ("responses", "sizes"), so list the endings that add es.
  if (
    /(ss|zz|tz|x|ch|sh|[^aeiou]us|alias|atlas|bias|canvas|gas|lens)es$/i.test(word) &&
    !E_SINGULAR_PLURALS.has(last)
  ) {
    return word.slice(0, -2);
  }
  if (/s$/i.test(word)) {
    return word.slice(0, -1);
  }
  return word;
}

export function toPascalCase(raw: string, fallback = 'Root'): string {
  const words = splitWords(raw);
  if (words.length === 0) return fallback;
  const joined = words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('');
  return /^[^\p{L}]/u.test(joined) ? `${fallback}${joined}` : joined;
}

export function toKebabCase(raw: string, fallback = 'schema'): string {
  const words = splitWords(raw);
  if (words.length === 0) return fallback;
  return words.map((word) => word.toLowerCase()).join('-');
}

export function formatPropertyKey(key: string): string {
  return VALID_IDENTIFIER_RE.test(key) ? key : JSON.stringify(key);
}

// In an object literal, a plain or quoted __proto__ key sets the prototype
// instead of adding a property, so a Zod shape needs the computed form.
function formatZodKey(key: string): string {
  return key === '__proto__' ? '["__proto__"]' : formatPropertyKey(key);
}

function checkNestingDepth(value: unknown, depth: number): void {
  if (depth > MAX_NESTING_DEPTH) {
    throw new Error('MAX_DEPTH');
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      if (item !== null && typeof item === 'object') {
        checkNestingDepth(item, depth + 1);
      }
    }
    return;
  }
  if (value !== null && typeof value === 'object') {
    for (const val of Object.values(value)) {
      if (val !== null && typeof val === 'object') {
        checkNestingDepth(val, depth + 1);
      }
    }
  }
}

function extractJsonErrorLocation(
  source: string,
  err: unknown,
): { detail: string; line?: number; column?: number } {
  const detail = err instanceof Error ? err.message : String(err);

  const lineColMatch = /line\s+(\d+)\s+column\s+(\d+)/i.exec(detail);
  if (lineColMatch) {
    return {
      detail,
      line: Number(lineColMatch[1]),
      column: Number(lineColMatch[2]),
    };
  }

  const posMatch = /position\s+(\d+)/i.exec(detail);
  if (posMatch) {
    const pos = Math.min(Number(posMatch[1]), source.length);
    const before = source.slice(0, pos);
    const lines = before.split(/\r\n|\r|\n/);
    return {
      detail,
      line: lines.length,
      column: lines[lines.length - 1].length + 1,
    };
  }

  return { detail };
}

function flattenUnion(node: TypeNode): TypeNode[] {
  return node.kind === 'union' ? node.members : [node];
}

function mergeObjects(objects: ObjectNode[]): ObjectNode {
  const total = objects.length;
  const fieldOrder: string[] = [];
  const fieldSeen = new Map<string, number>();
  const fieldOptional = new Map<string, boolean>();
  const fieldTypes = new Map<string, TypeNode[]>();

  for (const obj of objects) {
    for (const field of obj.fields) {
      if (!fieldSeen.has(field.key)) {
        fieldOrder.push(field.key);
        fieldSeen.set(field.key, 0);
        fieldOptional.set(field.key, false);
        fieldTypes.set(field.key, []);
      }
      fieldSeen.set(field.key, (fieldSeen.get(field.key) ?? 0) + 1);
      if (field.optional) {
        fieldOptional.set(field.key, true);
      }
      fieldTypes.get(field.key)?.push(field.type);
    }
  }

  const fields: FieldNode[] = fieldOrder.map((key) => {
    const seen = fieldSeen.get(key) ?? 0;
    const types = fieldTypes.get(key) ?? [];
    const mergedType = types.reduce((acc, current) => mergeNodes(acc, current));
    return {
      key,
      optional: seen < total || Boolean(fieldOptional.get(key)),
      type: mergedType,
    };
  });

  return { kind: 'object', fields };
}

function mergeArrays(arrays: ArrayNode[]): ArrayNode {
  const nonUnknown = arrays.map((a) => a.element).filter((el) => el.kind !== 'unknown');
  if (nonUnknown.length === 0) {
    return { kind: 'array', element: { kind: 'unknown' } };
  }
  const element = nonUnknown.reduce<TypeNode>((acc, current) => mergeNodes(acc, current), nonUnknown[0]);
  return { kind: 'array', element };
}

function mergeNodes(a: TypeNode, b: TypeNode): TypeNode {
  if (a.kind === 'unknown') return b;
  if (b.kind === 'unknown') return a;

  const all = [...flattenUnion(a), ...flattenUnion(b)];
  const objects: ObjectNode[] = [];
  const arrays: ArrayNode[] = [];
  const primitives = new Map<string, PrimitiveNode>();
  let hasNull = false;
  let hasUnknown = false;

  for (const member of all) {
    if (member.kind === 'object') {
      objects.push(member);
    } else if (member.kind === 'array') {
      arrays.push(member);
    } else if (member.kind === 'unknown') {
      hasUnknown = true;
    } else if (member.kind === 'primitive') {
      if (member.type === 'null') {
        hasNull = true;
      } else if (member.type === 'string') {
        const existing = primitives.get('string');
        if (!existing) {
          primitives.set('string', member);
        } else if (existing.type === 'string' && existing.isoFormat !== member.isoFormat) {
          const bothDatetime =
            (existing.isoFormat === 'datetime' || existing.isoFormat === 'datetime-offset') &&
            (member.isoFormat === 'datetime' || member.isoFormat === 'datetime-offset');
          primitives.set(
            'string',
            bothDatetime
              ? { kind: 'primitive', type: 'string', isoFormat: 'datetime-offset' }
              : { kind: 'primitive', type: 'string' },
          );
        }
      } else {
        primitives.set(member.type, member);
      }
    }
  }

  const result: TypeNode[] = [];
  for (const prim of primitives.values()) {
    result.push(prim);
  }
  if (objects.length > 0) {
    result.push(objects.length === 1 ? objects[0] : mergeObjects(objects));
  }
  if (arrays.length > 0) {
    result.push(arrays.length === 1 ? arrays[0] : mergeArrays(arrays));
  }
  if (hasUnknown && result.length === 0) {
    result.push({ kind: 'unknown' });
  }
  if (hasNull) {
    result.push({ kind: 'primitive', type: 'null' });
  }

  if (result.length === 0) return { kind: 'unknown' };
  if (result.length === 1) return result[0];
  return { kind: 'union', members: result };
}

function inferNode(value: unknown, detectIsoDates: boolean): TypeNode {
  if (value === null) {
    return { kind: 'primitive', type: 'null' };
  }
  if (typeof value === 'string') {
    const isoFormat = detectIsoDates ? detectIsoFormat(value) : undefined;
    return isoFormat
      ? { kind: 'primitive', type: 'string', isoFormat }
      : { kind: 'primitive', type: 'string' };
  }
  if (typeof value === 'number') {
    return { kind: 'primitive', type: 'number' };
  }
  if (typeof value === 'boolean') {
    return { kind: 'primitive', type: 'boolean' };
  }
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return { kind: 'array', element: { kind: 'unknown' } };
    }
    const element = value
      .map((item) => inferNode(item, detectIsoDates))
      .reduce((acc, current) => mergeNodes(acc, current));
    return { kind: 'array', element };
  }
  if (typeof value === 'object') {
    const fields: FieldNode[] = Object.entries(value).map(([key, val]) => ({
      key,
      optional: false,
      type: inferNode(val, detectIsoDates),
    }));
    return { kind: 'object', fields };
  }
  return { kind: 'unknown' };
}

function collectStats(node: TypeNode, options: GenerateOptions, stats: GenerateStats): void {
  if (node.kind === 'primitive') {
    if (node.type === 'string' && node.isoFormat) {
      stats.isoDateCount += 1;
    }
    return;
  }
  if (node.kind === 'array') {
    collectStats(node.element, options, stats);
    return;
  }
  if (node.kind === 'union') {
    if (node.members.some((m) => m.kind === 'primitive' && m.type === 'null')) {
      stats.nullableCount += 1;
    }
    for (const member of node.members) {
      collectStats(member, options, stats);
    }
    return;
  }
  if (node.kind === 'object') {
    stats.keyCount += node.fields.length;
    for (const field of node.fields) {
      if (field.optional || options.optionalAll) {
        stats.optionalCount += 1;
      }
      collectStats(field.type, options, stats);
    }
  }
}

function isoHintComment(isoFormat: IsoStringFormat | undefined): string {
  if (isoFormat === 'date') return ' // ISO date';
  if (isoFormat === 'datetime' || isoFormat === 'datetime-offset') return ' // ISO datetime';
  return '';
}

function fieldIsoFormat(node: TypeNode): IsoStringFormat | undefined {
  if (node.kind === 'primitive' && node.type === 'string') return node.isoFormat;
  if (node.kind === 'union') {
    const strMember = node.members.find(
      (m): m is Extract<PrimitiveNode, { type: 'string' }> =>
        m.kind === 'primitive' && m.type === 'string',
    );
    return strMember?.isoFormat;
  }
  return undefined;
}

class CodeEmitter {
  private readonly declarations: Declaration[] = [];
  private readonly usedNames = new Set<string>();
  private readonly options: GenerateOptions;

  constructor(options: GenerateOptions) {
    this.options = options;
  }

  private allocateName(preferred: string, parentName?: string): string {
    const base = toPascalCase(preferred, 'Item');
    if (!this.usedNames.has(base)) {
      this.usedNames.add(base);
      return base;
    }
    if (parentName) {
      const qualified = toPascalCase(`${parentName} ${preferred}`, 'Item');
      if (!this.usedNames.has(qualified)) {
        this.usedNames.add(qualified);
        return qualified;
      }
    }
    let suffix = 2;
    while (this.usedNames.has(`${base}${suffix}`)) {
      suffix += 1;
    }
    const candidate = `${base}${suffix}`;
    this.usedNames.add(candidate);
    return candidate;
  }

  private renderTsObjectBody(node: ObjectNode, level: number, ownerName?: string): string {
    if (node.fields.length === 0) return '{}';
    const readonlyPrefix = this.options.readonly ? 'readonly ' : '';
    const pad = ' '.repeat((level + 1) * 2);
    const closePad = ' '.repeat(level * 2);

    const lines = node.fields.map((field) => {
      const optionalMark = field.optional || this.options.optionalAll ? '?' : '';
      const propKey = formatPropertyKey(field.key);
      const renderedType = this.renderTsType(field.type, field.key, ownerName, level + 1);
      const hint = this.options.detectIsoDates ? isoHintComment(fieldIsoFormat(field.type)) : '';
      return `${pad}${readonlyPrefix}${propKey}${optionalMark}: ${renderedType};${hint}`;
    });

    return `{\n${lines.join('\n')}\n${closePad}}`;
  }

  private declareTsObject(name: string, node: ObjectNode): string {
    const exportPrefix = this.options.exportTypes ? 'export ' : '';
    const body = this.renderTsObjectBody(node, 0, name);
    const code =
      this.options.mode === 'ts-interface'
        ? `${exportPrefix}interface ${name} ${body}`
        : `${exportPrefix}type ${name} = ${body};`;
    this.declarations.push({ name, code });
    return name;
  }

  private renderTsType(
    node: TypeNode,
    hintName: string,
    parentName: string | undefined,
    level: number,
  ): string {
    switch (node.kind) {
      case 'primitive':
        return node.type;
      case 'unknown':
        return 'unknown';
      case 'array': {
        const elementHint = singularize(hintName);
        const elementType = this.renderTsType(node.element, elementHint, parentName, level);
        const needsParens = node.element.kind === 'union' && node.element.members.length > 1;
        return needsParens ? `(${elementType})[]` : `${elementType}[]`;
      }
      case 'union': {
        return node.members
          .map((member) => this.renderTsType(member, hintName, parentName, level))
          .join(' | ');
      }
      case 'object': {
        if (this.options.inlineNested || node.fields.length === 0) {
          return this.renderTsObjectBody(node, level, parentName);
        }
        const nestedName = this.allocateName(hintName, parentName);
        return this.declareTsObject(nestedName, node);
      }
    }
  }

  private renderZodObjectBody(node: ObjectNode, ownerName: string | undefined, level: number): string {
    if (node.fields.length === 0) return 'z.object({})';
    const pad = ' '.repeat((level + 1) * 2);
    const closePad = ' '.repeat(level * 2);
    const lines = node.fields.map((field) => {
      const propKey = formatZodKey(field.key);
      let schema = this.renderZodExpr(field.type, field.key, ownerName, level + 1);
      if (field.optional || this.options.optionalAll) {
        schema += '.optional()';
      }
      return `${pad}${propKey}: ${schema},`;
    });
    return `z.object({\n${lines.join('\n')}\n${closePad}})`;
  }

  private declareZodObject(typeName: string, node: ObjectNode): string {
    const exportPrefix = this.options.exportTypes ? 'export ' : '';
    const schemaName = `${typeName}Schema`;
    const body = this.renderZodObjectBody(node, typeName, 0);
    this.declarations.push({
      name: schemaName,
      code: `${exportPrefix}const ${schemaName} = ${body};`,
    });
    return schemaName;
  }

  private renderZodExpr(
    node: TypeNode,
    hintName: string,
    parentName: string | undefined,
    level: number,
  ): string {
    switch (node.kind) {
      case 'primitive': {
        if (node.type === 'string') {
          if (this.options.detectIsoDates && node.isoFormat === 'datetime') {
            return 'z.string().datetime()';
          }
          if (this.options.detectIsoDates && node.isoFormat === 'datetime-offset') {
            return 'z.string().datetime({ offset: true })';
          }
          if (this.options.detectIsoDates && node.isoFormat === 'date') {
            return 'z.string().date()';
          }
          return 'z.string()';
        }
        if (node.type === 'number') return 'z.number()';
        if (node.type === 'boolean') return 'z.boolean()';
        return 'z.null()';
      }
      case 'unknown':
        return 'z.unknown()';
      case 'array': {
        const elementHint = singularize(hintName);
        const inner = this.renderZodExpr(node.element, elementHint, parentName, level);
        return `z.array(${inner})`;
      }
      case 'union': {
        const hasNull = node.members.some((m) => m.kind === 'primitive' && m.type === 'null');
        const nonNull = node.members.filter((m) => !(m.kind === 'primitive' && m.type === 'null'));
        if (nonNull.length === 0) return 'z.null()';
        if (nonNull.length === 1) {
          const single = this.renderZodExpr(nonNull[0], hintName, parentName, level);
          return hasNull ? `${single}.nullable()` : single;
        }
        const unionMembers = nonNull.map((m) => this.renderZodExpr(m, hintName, parentName, level));
        const unionExpr = `z.union([${unionMembers.join(', ')}])`;
        return hasNull ? `${unionExpr}.nullable()` : unionExpr;
      }
      case 'object': {
        if (this.options.inlineNested || node.fields.length === 0) {
          return this.renderZodObjectBody(node, parentName, level);
        }
        const nestedName = this.allocateName(hintName, parentName);
        return this.declareZodObject(nestedName, node);
      }
    }
  }

  emit(rootNode: TypeNode): { code: string; rootTypeName: string; typeCount: number } {
    const rootTypeName = toPascalCase(this.options.rootName, 'Root');
    this.usedNames.add(rootTypeName);
    const exportPrefix = this.options.exportTypes ? 'export ' : '';

    if (this.options.mode === 'zod') {
      const rootSchemaName = `${rootTypeName}Schema`;
      let rootExpr: string;
      if (rootNode.kind === 'object') {
        rootExpr = this.renderZodObjectBody(rootNode, rootTypeName, 0);
      } else {
        const singularRoot = singularize(rootTypeName);
        const itemHint =
          rootNode.kind === 'array'
            ? singularRoot !== rootTypeName
              ? singularRoot
              : `${rootTypeName}Item`
            : rootTypeName;
        rootExpr =
          rootNode.kind === 'array'
            ? `z.array(${this.renderZodExpr(rootNode.element, itemHint, rootTypeName, 0)})`
            : this.renderZodExpr(rootNode, rootTypeName, undefined, 0);
      }
      const rootDecl = `${exportPrefix}const ${rootSchemaName} = ${rootExpr};`;
      const inferLine = `${exportPrefix}type ${rootTypeName} = z.infer<typeof ${rootSchemaName}>;`;
      const blocks = [
        "import { z } from 'zod';",
        ...this.declarations.map((d) => d.code),
        rootDecl,
        inferLine,
      ];
      return {
        code: blocks.join('\n\n'),
        rootTypeName,
        typeCount: this.declarations.length + 1,
      };
    }

    if (rootNode.kind === 'object') {
      this.declareTsObject(rootTypeName, rootNode);
    } else {
      const singularRoot = singularize(rootTypeName);
      const itemHint =
        rootNode.kind === 'array'
          ? singularRoot !== rootTypeName
            ? singularRoot
            : `${rootTypeName}Item`
          : rootTypeName;
      const expr =
        rootNode.kind === 'array'
          ? (() => {
              const inner = this.renderTsType(rootNode.element, itemHint, rootTypeName, 0);
              const needsParens =
                rootNode.element.kind === 'union' && rootNode.element.members.length > 1;
              return needsParens ? `(${inner})[]` : `${inner}[]`;
            })()
          : this.renderTsType(rootNode, rootTypeName, undefined, 0);
      this.declarations.push({
        name: rootTypeName,
        code: `${exportPrefix}type ${rootTypeName} = ${expr};`,
      });
    }

    const renderedBlocks = this.declarations.map((d) => d.code);
    return {
      code: renderedBlocks.join('\n\n'),
      rootTypeName,
      typeCount: this.declarations.length,
    };
  }
}

// Re-indents valid JSON without re-serializing its values, so large integers,
// number spellings and repeated keys stay exactly as typed.
function reindentJson(source: string): string {
  const tokens = source.match(/"[^"\\]*(?:\\.[^"\\]*)*"|[{}[\]:,]|[^\s{}[\]:,"]+/g) ?? [];
  const parts: string[] = [];
  let depth = 0;
  const newline = () => `\n${'  '.repeat(depth)}`;
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token === '{' || token === '[') {
      const close = token === '{' ? '}' : ']';
      if (tokens[i + 1] === close) {
        parts.push(token, close);
        i += 1;
      } else {
        depth += 1;
        parts.push(token, newline());
      }
    } else if (token === '}' || token === ']') {
      depth -= 1;
      parts.push(newline(), token);
    } else if (token === ',') {
      parts.push(token, newline());
    } else if (token === ':') {
      parts.push(': ');
    } else {
      parts.push(token);
    }
  }
  return parts.join('');
}

export function formatJsonInput(source: string): GenerateResult {
  if (!source.trim()) {
    return { ok: false, error: 'empty' };
  }
  if (getUtf8ByteLength(source) > MAX_INPUT_BYTES) {
    return { ok: false, error: 'tooLarge' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch (err) {
    if (err instanceof RangeError) {
      return { ok: false, error: 'maxDepth' };
    }
    const loc = extractJsonErrorLocation(source, err);
    return { ok: false, error: 'invalidJson', ...loc };
  }
  try {
    checkNestingDepth(parsed, 1);
  } catch {
    return { ok: false, error: 'maxDepth' };
  }
  return {
    ok: true,
    code: reindentJson(source),
    fileName: 'formatted.json',
    rootTypeName: 'Root',
    stats: {
      keyCount: 0,
      typeCount: 0,
      optionalCount: 0,
      nullableCount: 0,
      isoDateCount: 0,
    },
  };
}

export function generateTypes(source: string, options: GenerateOptions): GenerateResult {
  if (!source.trim()) {
    return { ok: false, error: 'empty' };
  }

  if (getUtf8ByteLength(source) > MAX_INPUT_BYTES) {
    return { ok: false, error: 'tooLarge' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch (err) {
    if (err instanceof RangeError) {
      return { ok: false, error: 'maxDepth' };
    }
    const loc = extractJsonErrorLocation(source, err);
    return { ok: false, error: 'invalidJson', ...loc };
  }

  try {
    checkNestingDepth(parsed, 1);
  } catch {
    return { ok: false, error: 'maxDepth' };
  }

  const rootNode = inferNode(parsed, options.detectIsoDates);
  const stats: GenerateStats = {
    keyCount: 0,
    typeCount: 0,
    optionalCount: 0,
    nullableCount: 0,
    isoDateCount: 0,
  };
  collectStats(rootNode, options, stats);

  const emitter = new CodeEmitter(options);
  const emitted = emitter.emit(rootNode);
  stats.typeCount = emitted.typeCount;

  const fileName = `${toKebabCase(emitted.rootTypeName, 'schema')}.ts`;
  return {
    ok: true,
    code: emitted.code,
    fileName,
    rootTypeName: emitted.rootTypeName,
    stats,
  };
}
