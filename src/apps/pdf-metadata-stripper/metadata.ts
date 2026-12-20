export interface PdfMetadataFields {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate: string;
  modificationDate: string;
}

export type EditableMetadataKey =
  | 'title'
  | 'author'
  | 'subject'
  | 'keywords'
  | 'creator'
  | 'producer';

export type MetadataFieldKey = keyof PdfMetadataFields;

export type MetadataMode = 'strip' | 'edit';

export type RiskSeverity = 'high' | 'medium' | 'low';

export type RiskCategory =
  | 'author'
  | 'email'
  | 'softwarePath'
  | 'softwareVersion'
  | 'softwareInfo'
  | 'timestamp'
  | 'xmpStream'
  | 'keywords'
  | 'customInfo'
  | 'documentInfo';

export interface PrivacyRiskFlag {
  id: string;
  field: MetadataFieldKey | 'xmp' | 'customInfo';
  severity: RiskSeverity;
  category: RiskCategory;
  points: number;
  detail: string;
}

export type PrivacyRiskLevel = 'clean' | 'low' | 'medium' | 'high';

export interface PrivacyAuditResult {
  score: number;
  level: PrivacyRiskLevel;
  flags: PrivacyRiskFlag[];
  populatedFieldCount: number;
  hasXmp: boolean;
}

export interface XmpScanResult {
  found: boolean;
  streamCount: number;
  hasAuthor: boolean;
  hasCreatorTool: boolean;
  hasProducer: boolean;
  hasDates: boolean;
  hasKeywords: boolean;
  hasTitle: boolean;
  hasDescription: boolean;
  hasDocumentId: boolean;
  tagsFound: string[];
  snippet: string;
}

export type DiffStatus = 'removed' | 'modified' | 'added' | 'unchanged';

export interface MetadataDiffEntry {
  field: MetadataFieldKey | 'xmp' | 'customInfo';
  before: string;
  after: string;
  status: DiffStatus;
}

export interface MetadataDiffSummary {
  entries: MetadataDiffEntry[];
  removedCount: number;
  modifiedCount: number;
  addedCount: number;
  unchangedCount: number;
  totalChanged: number;
  sizeDeltaBytes: number;
  sizeDeltaPercent: number;
}

export interface StripOptions {
  removeXmp: boolean;
  removeTimestamps: boolean;
  removeCustomInfo: boolean;
}

export interface PdfMetadataSnapshot {
  fields: PdfMetadataFields;
  customKeys: string[];
  hasCatalogXmp: boolean;
  xmpScan: XmpScanResult;
  fileSize: number;
  pageCount: number;
}

export interface MetadataExportPayload {
  fileName: string;
  exportedAt: string;
  pageCount: number;
  fileSizeBeforeBytes: number;
  fileSizeAfterBytes: number;
  mode: MetadataMode;
  before: PdfMetadataFields;
  after: PdfMetadataFields;
  customKeysBefore: string[];
  customKeysAfter: string[];
  xmpDetectedBefore: boolean;
  xmpDetectedAfter: boolean;
  auditBefore: PrivacyAuditResult;
  auditAfter: PrivacyAuditResult;
  diff: MetadataDiffSummary;
}

export type FieldValidationResult =
  | { ok: true; fields: PdfMetadataFields }
  | { ok: false; field: EditableMetadataKey; reason: 'tooLong' | 'controlChars' };

export const LARGE_PDF_BYTES: number = 50 * 1024 * 1024;
export const MAX_EDIT_FIELD_LENGTH: number = 500;
const MAX_XMP_SCAN_CHUNK_BYTES: number = 4 * 1024 * 1024;
const XMP_SNIPPET_LIMIT: number = 220;

export const METADATA_FIELD_ORDER: readonly MetadataFieldKey[] = [
  'title',
  'author',
  'subject',
  'keywords',
  'creator',
  'producer',
  'creationDate',
  'modificationDate',
];

export const EDITABLE_FIELD_ORDER: readonly EditableMetadataKey[] = [
  'title',
  'author',
  'subject',
  'keywords',
  'creator',
  'producer',
];

export const STANDARD_INFO_KEYS: ReadonlySet<string> = new Set([
  'Title',
  'Author',
  'Subject',
  'Keywords',
  'Creator',
  'Producer',
  'CreationDate',
  'ModDate',
  'Trapped',
]);

export const DEFAULT_STRIP_OPTIONS: StripOptions = {
  removeXmp: true,
  removeTimestamps: true,
  removeCustomInfo: true,
};

export function createEmptyMetadata(): PdfMetadataFields {
  return {
    title: '',
    author: '',
    subject: '',
    keywords: '',
    creator: '',
    producer: '',
    creationDate: '',
    modificationDate: '',
  };
}

export function normalizeFieldValue(value: string | undefined | null): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n?/g, '\n').trim();
}

export function normalizeKeywords(raw: string): string[] {
  const parts: string[] = raw.split(/[,;\n]+/);
  const seen: Set<string> = new Set();
  const result: string[] = [];

  for (const part of parts) {
    const cleaned = part.replace(/\s+/g, ' ').trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }

  return result;
}

export function formatKeywordsString(keywords: readonly string[] | string | undefined): string {
  if (!keywords) return '';
  if (typeof keywords === 'string') {
    return normalizeKeywords(keywords).join(', ');
  }
  return normalizeKeywords(keywords.join(', ')).join(', ');
}

export function normalizeMetadataFields(input: Partial<PdfMetadataFields>): PdfMetadataFields {
  return {
    title: normalizeFieldValue(input.title),
    author: normalizeFieldValue(input.author),
    subject: normalizeFieldValue(input.subject),
    keywords: formatKeywordsString(input.keywords),
    creator: normalizeFieldValue(input.creator),
    producer: normalizeFieldValue(input.producer),
    creationDate: normalizeFieldValue(input.creationDate),
    modificationDate: normalizeFieldValue(input.modificationDate),
  };
}

export function isLargePdfFile(sizeBytes: number): boolean {
  return sizeBytes > LARGE_PDF_BYTES;
}

/**
 * Transliterates Unicode text to safe WinAnsi/ASCII characters so pdf-lib's
 * StandardFonts.Helvetica never throws on unsupported code points.
 */
export function sanitizeWinAnsi(text: string): string {
  return text
    .replace(/[\u2018\u2019\u201A]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/\u0111/g, 'd')
    .replace(/\u0110/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E\xA1-\xFF]/g, '?');
}

export function sanitizeBaseFilename(filename: string): string {
  const leaf = filename.split(/[\\/]/).pop() ?? '';
  const withoutExt = leaf.replace(/\.pdf$/i, '').trim();
  const cleaned = withoutExt
    .replace(/[^\p{L}\p{N}._-]+/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^[._-]+|[._-]+$/g, '');
  return cleaned || 'document';
}

export function sanitizeOutputFilename(filename: string, mode: MetadataMode = 'strip'): string {
  const base = sanitizeBaseFilename(filename);
  const suffix = mode === 'edit' ? '-metadata.pdf' : '-clean.pdf';
  return `${base}${suffix}`;
}

export function sanitizeJsonFilename(filename: string): string {
  const base = sanitizeBaseFilename(filename);
  return `${base}-metadata-report.json`;
}

export interface PatternHints {
  hasPath: boolean;
  hasVersion: boolean;
  hasEmail: boolean;
}

const LOCAL_PATH_RE = /(?:[A-Za-z]:\\|\/Users\/|\/home\/|\/var\/|\/tmp\/|\/private\/|\\\\[A-Za-z0-9._-]+\\)/;
const VERSION_RE = /\b(?:version\s+\d+(?:\.\d+)*|v?\d+\.\d+(?:\.\d+){0,3})\b/i;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

export function detectLocalPathOrSoftware(value: string): PatternHints {
  if (!value) {
    return { hasPath: false, hasVersion: false, hasEmail: false };
  }
  return {
    hasPath: LOCAL_PATH_RE.test(value),
    hasVersion: VERSION_RE.test(value),
    hasEmail: EMAIL_RE.test(value),
  };
}

function decodeLatin1Chunk(bytes: Uint8Array, start: number, end: number): string {
  const len = end - start;
  const parts: string[] = [];
  const step = 16384;
  for (let i = 0; i < len; i += step) {
    const slice = bytes.subarray(start + i, Math.min(end, start + i + step));
    let chunk = '';
    for (let j = 0; j < slice.length; j++) {
      chunk += String.fromCharCode(slice[j]);
    }
    parts.push(chunk);
  }
  return parts.join('');
}

function extractReadableSnippet(xmlFragment: string): string {
  const compact = xmlFragment
    .replace(/<\?xpacket[^>]*\?>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!compact) return '';
  if (compact.length <= XMP_SNIPPET_LIMIT) return compact;
  return `${compact.slice(0, XMP_SNIPPET_LIMIT - 3).trimEnd()}...`;
}

/**
 * Pure byte scanner that locates embedded XMP XML metadata packets inside raw PDF bytes.
 * Scans in bounded chunks with overlap so multi-megabyte PDFs remain fast and memory-safe.
 */
export function scanXmpBytes(bytes: Uint8Array): XmpScanResult {
  const empty: XmpScanResult = {
    found: false,
    streamCount: 0,
    hasAuthor: false,
    hasCreatorTool: false,
    hasProducer: false,
    hasDates: false,
    hasKeywords: false,
    hasTitle: false,
    hasDescription: false,
    hasDocumentId: false,
    tagsFound: [],
    snippet: '',
  };

  if (bytes.byteLength === 0) return empty;

  const overlap = 4096;
  const tagsSet: Set<string> = new Set();
  let streamCount = 0;
  let found = false;
  let hasAuthor = false;
  let hasCreatorTool = false;
  let hasProducer = false;
  let hasDates = false;
  let hasKeywords = false;
  let hasTitle = false;
  let hasDescription = false;
  let hasDocumentId = false;
  let snippet = '';

  const tagChecks: readonly { pattern: RegExp; label: string; flag: 'author' | 'creatorTool' | 'producer' | 'dates' | 'keywords' | 'title' | 'description' | 'docId' }[] = [
    { pattern: /<dc:creator\b/i, label: 'dc:creator', flag: 'author' },
    { pattern: /<dc:title\b/i, label: 'dc:title', flag: 'title' },
    { pattern: /<dc:description\b/i, label: 'dc:description', flag: 'description' },
    { pattern: /<dc:subject\b/i, label: 'dc:subject', flag: 'keywords' },
    { pattern: /<xmp:CreatorTool\b|xmp:CreatorTool=/i, label: 'xmp:CreatorTool', flag: 'creatorTool' },
    { pattern: /<pdf:Producer\b|pdf:Producer=/i, label: 'pdf:Producer', flag: 'producer' },
    { pattern: /<pdf:Keywords\b|pdf:Keywords=/i, label: 'pdf:Keywords', flag: 'keywords' },
    { pattern: /<xmp:CreateDate\b|xmp:CreateDate=/i, label: 'xmp:CreateDate', flag: 'dates' },
    { pattern: /<xmp:ModifyDate\b|xmp:ModifyDate=/i, label: 'xmp:ModifyDate', flag: 'dates' },
    { pattern: /<xmpMM:DocumentID\b|xmpMM:DocumentID=/i, label: 'xmpMM:DocumentID', flag: 'docId' },
    { pattern: /<xmpMM:InstanceID\b|xmpMM:InstanceID=/i, label: 'xmpMM:InstanceID', flag: 'docId' },
  ];

  const countedPositions: Set<number> = new Set();

  for (let offset = 0; offset < bytes.byteLength; offset += MAX_XMP_SCAN_CHUNK_BYTES) {
    const start = Math.max(0, offset - overlap);
    const end = Math.min(bytes.byteLength, offset + MAX_XMP_SCAN_CHUNK_BYTES);
    const text = decodeLatin1Chunk(bytes, start, end);

    const startMarkers: readonly string[] = ['<x:xmpmeta', '<?xpacket begin'];
    for (const marker of startMarkers) {
      let idx = text.indexOf(marker);
      while (idx !== -1) {
        const globalPos = start + idx;
        if (marker === '<x:xmpmeta' && !countedPositions.has(globalPos)) {
          countedPositions.add(globalPos);
          streamCount += 1;
        }
        found = true;
        if (!snippet) {
          const endIdx = text.indexOf('</x:xmpmeta>', idx);
          const sliceEnd = endIdx !== -1 ? Math.min(endIdx + 12, idx + 4000) : Math.min(text.length, idx + 2000);
          snippet = extractReadableSnippet(text.slice(idx, sliceEnd));
        }
        idx = text.indexOf(marker, idx + marker.length);
      }
    }

    if (text.includes('<rdf:RDF')) {
      found = true;
      if (streamCount === 0) streamCount = 1;
    }

    if (found) {
      for (const check of tagChecks) {
        if (check.pattern.test(text)) {
          tagsSet.add(check.label);
          if (check.flag === 'author') hasAuthor = true;
          else if (check.flag === 'creatorTool') hasCreatorTool = true;
          else if (check.flag === 'producer') hasProducer = true;
          else if (check.flag === 'dates') hasDates = true;
          else if (check.flag === 'keywords') hasKeywords = true;
          else if (check.flag === 'title') hasTitle = true;
          else if (check.flag === 'description') hasDescription = true;
          else if (check.flag === 'docId') hasDocumentId = true;
        }
      }
    }
  }

  return {
    found,
    streamCount: found ? Math.max(1, streamCount) : 0,
    hasAuthor,
    hasCreatorTool,
    hasProducer,
    hasDates,
    hasKeywords,
    hasTitle,
    hasDescription,
    hasDocumentId,
    tagsFound: Array.from(tagsSet),
    snippet,
  };
}

/**
 * Computes a deterministic 0-100 privacy risk score from PDF Info Dictionary fields,
 * XMP stream detection, and any custom Info keys.
 */
export function auditPrivacyRisks(
  fields: PdfMetadataFields,
  xmpFound: boolean,
  customKeys: readonly string[] = [],
): PrivacyAuditResult {
  const flags: PrivacyRiskFlag[] = [];
  let populatedFieldCount = 0;

  for (const key of METADATA_FIELD_ORDER) {
    if (fields[key]) populatedFieldCount += 1;
  }

  let emailFlagged = false;
  let pathFlagged = false;

  if (fields.author) {
    flags.push({
      id: 'author-present',
      field: 'author',
      severity: 'high',
      category: 'author',
      points: 25,
      detail: fields.author,
    });
  }

  for (const key of EDITABLE_FIELD_ORDER) {
    const val = fields[key];
    if (!val) continue;
    const hints = detectLocalPathOrSoftware(val);
    if (hints.hasEmail && !emailFlagged) {
      emailFlagged = true;
      flags.push({
        id: `email-${key}`,
        field: key,
        severity: 'high',
        category: 'email',
        points: 15,
        detail: val,
      });
    }
    if (hints.hasPath && !pathFlagged) {
      pathFlagged = true;
      flags.push({
        id: `path-${key}`,
        field: key,
        severity: 'high',
        category: 'softwarePath',
        points: 20,
        detail: val,
      });
    }
  }

  if (fields.creator) {
    const hints = detectLocalPathOrSoftware(fields.creator);
    flags.push({
      id: 'creator-present',
      field: 'creator',
      severity: hints.hasVersion ? 'medium' : 'low',
      category: hints.hasVersion ? 'softwareVersion' : 'softwareInfo',
      points: hints.hasVersion ? 12 : 8,
      detail: fields.creator,
    });
  }

  if (fields.producer) {
    const hints = detectLocalPathOrSoftware(fields.producer);
    flags.push({
      id: 'producer-present',
      field: 'producer',
      severity: hints.hasVersion ? 'medium' : 'low',
      category: hints.hasVersion ? 'softwareVersion' : 'softwareInfo',
      points: hints.hasVersion ? 12 : 8,
      detail: fields.producer,
    });
  }

  if (fields.creationDate) {
    flags.push({
      id: 'creation-date',
      field: 'creationDate',
      severity: 'medium',
      category: 'timestamp',
      points: 10,
      detail: fields.creationDate,
    });
  }

  if (fields.modificationDate) {
    flags.push({
      id: 'modification-date',
      field: 'modificationDate',
      severity: 'low',
      category: 'timestamp',
      points: 8,
      detail: fields.modificationDate,
    });
  }

  if (xmpFound) {
    flags.push({
      id: 'xmp-stream',
      field: 'xmp',
      severity: 'high',
      category: 'xmpStream',
      points: 20,
      detail: 'XMP',
    });
  }

  if (customKeys.length > 0) {
    flags.push({
      id: 'custom-info',
      field: 'customInfo',
      severity: 'medium',
      category: 'customInfo',
      points: 10,
      detail: customKeys.join(', '),
    });
  }

  if (fields.keywords) {
    flags.push({
      id: 'keywords-present',
      field: 'keywords',
      severity: 'low',
      category: 'keywords',
      points: 5,
      detail: fields.keywords,
    });
  }

  if (fields.title) {
    flags.push({
      id: 'title-present',
      field: 'title',
      severity: 'low',
      category: 'documentInfo',
      points: 4,
      detail: fields.title,
    });
  }

  if (fields.subject) {
    flags.push({
      id: 'subject-present',
      field: 'subject',
      severity: 'low',
      category: 'documentInfo',
      points: 4,
      detail: fields.subject,
    });
  }

  const rawScore = flags.reduce((sum, item) => sum + item.points, 0);
  const score = Math.min(100, rawScore);

  const level: PrivacyRiskLevel =
    score === 0 ? 'clean' : score < 25 ? 'low' : score < 55 ? 'medium' : 'high';

  return {
    score,
    level,
    flags,
    populatedFieldCount,
    hasXmp: xmpFound,
  };
}

export function buildTargetMetadata(
  current: PdfMetadataFields,
  mode: MetadataMode,
  edited: PdfMetadataFields,
  stripOptions: StripOptions,
): PdfMetadataFields {
  if (mode === 'strip') {
    return {
      title: '',
      author: '',
      subject: '',
      keywords: '',
      creator: '',
      producer: '',
      creationDate: stripOptions.removeTimestamps ? '' : current.creationDate,
      modificationDate: stripOptions.removeTimestamps ? '' : current.modificationDate,
    };
  }

  const normalizedEdited = normalizeMetadataFields(edited);
  return {
    title: normalizedEdited.title,
    author: normalizedEdited.author,
    subject: normalizedEdited.subject,
    keywords: normalizedEdited.keywords,
    creator: normalizedEdited.creator,
    producer: normalizedEdited.producer,
    creationDate: stripOptions.removeTimestamps ? '' : current.creationDate,
    modificationDate: stripOptions.removeTimestamps ? '' : current.modificationDate,
  };
}

function classifyDiffStatus(before: string, after: string): DiffStatus {
  if (before === after) return 'unchanged';
  if (before && !after) return 'removed';
  if (!before && after) return 'added';
  return 'modified';
}

export function buildMetadataDiff(
  before: PdfMetadataFields,
  after: PdfMetadataFields,
  xmpBefore: boolean,
  xmpAfter: boolean,
  customKeysBefore: readonly string[],
  customKeysAfter: readonly string[],
  sizeBefore: number,
  sizeAfter: number,
): MetadataDiffSummary {
  const entries: MetadataDiffEntry[] = [];

  for (const field of METADATA_FIELD_ORDER) {
    const bVal = normalizeFieldValue(before[field]);
    const aVal = normalizeFieldValue(after[field]);
    entries.push({
      field,
      before: bVal,
      after: aVal,
      status: classifyDiffStatus(bVal, aVal),
    });
  }

  const xmpB = xmpBefore ? 'present' : '';
  const xmpA = xmpAfter ? 'present' : '';
  entries.push({
    field: 'xmp',
    before: xmpB,
    after: xmpA,
    status: classifyDiffStatus(xmpB, xmpA),
  });

  if (customKeysBefore.length > 0 || customKeysAfter.length > 0) {
    const customB = customKeysBefore.join(', ');
    const customA = customKeysAfter.join(', ');
    entries.push({
      field: 'customInfo',
      before: customB,
      after: customA,
      status: classifyDiffStatus(customB, customA),
    });
  }

  let removedCount = 0;
  let modifiedCount = 0;
  let addedCount = 0;
  let unchangedCount = 0;

  for (const entry of entries) {
    if (entry.status === 'removed') removedCount += 1;
    else if (entry.status === 'modified') modifiedCount += 1;
    else if (entry.status === 'added') addedCount += 1;
    else unchangedCount += 1;
  }

  const sizeDeltaBytes = sizeAfter - sizeBefore;
  const sizeDeltaPercent =
    sizeBefore > 0 ? Math.round((sizeDeltaBytes / sizeBefore) * 1000) / 10 : 0;

  return {
    entries,
    removedCount,
    modifiedCount,
    addedCount,
    unchangedCount,
    totalChanged: removedCount + modifiedCount + addedCount,
    sizeDeltaBytes,
    sizeDeltaPercent,
  };
}

export function validateEditedMetadata(fields: PdfMetadataFields): FieldValidationResult {
  const normalized = normalizeMetadataFields(fields);
  const controlCharRe = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/;

  for (const key of EDITABLE_FIELD_ORDER) {
    const value = normalized[key];
    if (value.length > MAX_EDIT_FIELD_LENGTH) {
      return { ok: false, field: key, reason: 'tooLong' };
    }
    if (controlCharRe.test(value)) {
      return { ok: false, field: key, reason: 'controlChars' };
    }
  }

  return { ok: true, fields: normalized };
}

export function buildJsonExport(payload: MetadataExportPayload): string {
  return JSON.stringify(payload, null, 2);
}

export function formatSignedInteger(value: number): string {
  if (value > 0) return `+${value}`;
  return String(value);
}
