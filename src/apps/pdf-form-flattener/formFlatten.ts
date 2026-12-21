export type PdfFieldType =
  | 'text'
  | 'checkbox'
  | 'dropdown'
  | 'optionList'
  | 'radio'
  | 'signature'
  | 'button'
  | 'unknown';

export type FormFieldValue = string | boolean | string[];

export type InspectedFormField = {
  name: string;
  type: PdfFieldType;
  readOnly: boolean;
  required: boolean;
  multiline?: boolean;
  maxLength?: number;
  multiSelect?: boolean;
  options?: string[];
  value: FormFieldValue;
  widgetCount: number;
};

export type FieldTypeStat = {
  type: PdfFieldType;
  count: number;
  filled: number;
  blank: number;
  fraction: number;
  color: string;
};

export type FieldSummary = {
  total: number;
  filled: number;
  blank: number;
  readOnlyCount: number;
  signatureCount: number;
  editableCount: number;
  filledFraction: number;
  byType: FieldTypeStat[];
};

export type DistributionBarSegment = {
  type: PdfFieldType;
  count: number;
  x: number;
  width: number;
  color: string;
  fraction: number;
};

export type FieldStatusFilter = 'all' | 'filled' | 'blank' | 'readonly';

export type SizeDelta = {
  beforeBytes: number;
  afterBytes: number;
  deltaBytes: number;
  deltaFraction: number;
  direction: 'smaller' | 'larger' | 'same';
};

export type FlattenReportInput = {
  sourceFilename: string;
  outputFilename: string;
  beforeBytes: number;
  afterBytes: number | null;
  hasXfa: boolean;
  stripMetadata: boolean;
  flattenAll: boolean;
  flattenedFieldCount: number | null;
  fields: readonly InspectedFormField[];
  edits: Readonly<Record<string, FormFieldValue>>;
  mode: 'sample' | 'loaded' | 'flattened';
};

export const A4_WIDTH_PT = 595.28;
export const A4_HEIGHT_PT = 841.89;

export const DEFAULT_DEMO_FILENAME = 'lumi-project-intake-form.pdf';
export const LARGE_PDF_THRESHOLD_BYTES = 20 * 1024 * 1024;
export const MAX_FILENAME_LENGTH = 180;

export const FIELD_TYPE_ORDER: readonly PdfFieldType[] = [
  'text',
  'checkbox',
  'dropdown',
  'optionList',
  'radio',
  'signature',
  'button',
  'unknown',
];

export const FIELD_TYPE_COLORS: Readonly<Record<PdfFieldType, string>> = {
  text: '#0284c7',
  checkbox: '#059669',
  dropdown: '#7c3aed',
  optionList: '#db2777',
  radio: '#d97706',
  signature: '#dc2626',
  button: '#475569',
  unknown: '#64748b',
};

/**
 * Mirrors the exact 10 AcroForm fields created by generateDemoFillableFormPdf()
 * so first-time visitors can inspect, edit, and understand flattening immediately.
 */
export const SAMPLE_DEMO_FIELDS: readonly InspectedFormField[] = [
  {
    name: 'form_id',
    type: 'text',
    readOnly: true,
    required: false,
    multiline: false,
    value: 'INT-2026-042',
    widgetCount: 1,
  },
  {
    name: 'project_name',
    type: 'text',
    readOnly: false,
    required: true,
    multiline: false,
    value: 'Q4 Website Redesign',
    widgetCount: 1,
  },
  {
    name: 'client_contact',
    type: 'text',
    readOnly: false,
    required: true,
    multiline: false,
    value: 'Alex Rivera',
    widgetCount: 1,
  },
  {
    name: 'department',
    type: 'dropdown',
    readOnly: false,
    required: false,
    multiSelect: false,
    options: ['Engineering', 'Design', 'Marketing', 'Operations', 'Finance'],
    value: 'Design',
    widgetCount: 1,
  },
  {
    name: 'target_quarter',
    type: 'dropdown',
    readOnly: false,
    required: false,
    multiSelect: false,
    options: ['Q1 2027', 'Q2 2027', 'Q3 2027', 'Q4 2027'],
    value: 'Q1 2027',
    widgetCount: 1,
  },
  {
    name: 'priority_level',
    type: 'radio',
    readOnly: false,
    required: false,
    options: ['Standard', 'High', 'Urgent'],
    value: 'High',
    widgetCount: 3,
  },
  {
    name: 'security_review',
    type: 'checkbox',
    readOnly: false,
    required: false,
    value: true,
    widgetCount: 1,
  },
  {
    name: 'budget_approved',
    type: 'checkbox',
    readOnly: false,
    required: false,
    value: false,
    widgetCount: 1,
  },
  {
    name: 'kickoff_notes',
    type: 'text',
    readOnly: false,
    required: false,
    multiline: true,
    value: 'Deliver wireframes and prototype prior to kick-off.',
    widgetCount: 1,
  },
  {
    name: 'approver_name',
    type: 'text',
    readOnly: false,
    required: true,
    multiline: false,
    value: '',
    widgetCount: 1,
  },
];

export function isEditableFieldType(type: PdfFieldType): boolean {
  return (
    type === 'text' ||
    type === 'checkbox' ||
    type === 'dropdown' ||
    type === 'optionList' ||
    type === 'radio'
  );
}

export function resolveEffectiveValue(
  field: InspectedFormField,
  edits: Readonly<Record<string, FormFieldValue>>,
): FormFieldValue {
  if (
    !field.readOnly &&
    isEditableFieldType(field.type) &&
    Object.prototype.hasOwnProperty.call(edits, field.name)
  ) {
    return edits[field.name];
  }
  return field.value;
}

export function valuesEqual(a: FormFieldValue, b: FormFieldValue): boolean {
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false;
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }
  return a === b;
}

export function isFieldEdited(
  field: InspectedFormField,
  edits: Readonly<Record<string, FormFieldValue>>,
): boolean {
  if (field.readOnly || !isEditableFieldType(field.type)) return false;
  if (!Object.prototype.hasOwnProperty.call(edits, field.name)) return false;
  return !valuesEqual(field.value, edits[field.name]);
}

export function countPendingEdits(
  fields: readonly InspectedFormField[],
  edits: Readonly<Record<string, FormFieldValue>>,
): number {
  let count = 0;
  for (const field of fields) {
    if (isFieldEdited(field, edits)) {
      count += 1;
    }
  }
  return count;
}

export function isFieldFilled(
  field: InspectedFormField,
  overrideValue?: FormFieldValue,
): boolean {
  const val = overrideValue !== undefined ? overrideValue : field.value;
  if (field.type === 'checkbox') {
    return val === true;
  }
  if (Array.isArray(val)) {
    return val.some((entry) => entry.trim().length > 0);
  }
  if (typeof val === 'string') {
    return val.trim().length > 0;
  }
  return Boolean(val);
}

export function summarizeFields(
  fields: readonly InspectedFormField[],
  edits: Readonly<Record<string, FormFieldValue>> = {},
): FieldSummary {
  const total = fields.length;
  let filled = 0;
  let blank = 0;
  let readOnlyCount = 0;
  let signatureCount = 0;
  let editableCount = 0;

  const counts = new Map<PdfFieldType, { count: number; filled: number; blank: number }>();

  for (const field of fields) {
    const effective = resolveEffectiveValue(field, edits);
    const hasValue = isFieldFilled(field, effective);
    if (hasValue) filled += 1;
    else blank += 1;

    if (field.readOnly) readOnlyCount += 1;
    if (field.type === 'signature') signatureCount += 1;
    if (!field.readOnly && isEditableFieldType(field.type)) editableCount += 1;

    const bucket = counts.get(field.type) ?? { count: 0, filled: 0, blank: 0 };
    bucket.count += 1;
    if (hasValue) bucket.filled += 1;
    else bucket.blank += 1;
    counts.set(field.type, bucket);
  }

  const byType: FieldTypeStat[] = [];
  for (const type of FIELD_TYPE_ORDER) {
    const bucket = counts.get(type);
    if (bucket && bucket.count > 0) {
      byType.push({
        type,
        count: bucket.count,
        filled: bucket.filled,
        blank: bucket.blank,
        fraction: total > 0 ? bucket.count / total : 0,
        color: FIELD_TYPE_COLORS[type],
      });
    }
  }

  return {
    total,
    filled,
    blank,
    readOnlyCount,
    signatureCount,
    editableCount,
    filledFraction: total > 0 ? filled / total : 0,
    byType,
  };
}

/**
 * Pure geometry calculator for a horizontal stacked SVG distribution bar.
 * Ensures segment widths sum exactly to totalWidth and never go negative.
 */
export function buildDistributionBars(
  byType: readonly FieldTypeStat[],
  totalWidth: number,
  gap = 2,
): DistributionBarSegment[] {
  const safeWidth = Number.isFinite(totalWidth) && totalWidth > 0 ? totalWidth : 0;
  if (byType.length === 0 || safeWidth === 0) return [];

  const totalCounts: number[] = byType.map((s) => Math.max(0, s.count));
  const totalCount = totalCounts.reduce((acc, n) => acc + n, 0);
  if (totalCount <= 0) return [];

  const safeGap = byType.length > 1 ? Math.max(0, Math.min(gap, safeWidth / (byType.length * 4))) : 0;
  const availableWidth = Math.max(0, safeWidth - safeGap * (byType.length - 1));

  const segments: DistributionBarSegment[] = [];
  let cursor = 0;

  for (let i = 0; i < byType.length; i += 1) {
    const stat = byType[i];
    const rawFrac = stat.count / totalCount;
    const isLast = i === byType.length - 1;
    const width = isLast
      ? Math.max(0, safeWidth - cursor)
      : Math.max(0, rawFrac * availableWidth);

    segments.push({
      type: stat.type,
      count: stat.count,
      x: cursor,
      width,
      color: stat.color,
      fraction: rawFrac,
    });

    cursor += width + safeGap;
  }

  return segments;
}

export function filterFields(
  fields: readonly InspectedFormField[],
  query: string,
  typeFilter: PdfFieldType | 'all',
  statusFilter: FieldStatusFilter,
  edits: Readonly<Record<string, FormFieldValue>> = {},
): InspectedFormField[] {
  const needle = query.trim().toLowerCase();
  const base: InspectedFormField[] = [...fields];

  return base.filter((field) => {
    if (typeFilter !== 'all' && field.type !== typeFilter) return false;

    const effective = resolveEffectiveValue(field, edits);
    const filled = isFieldFilled(field, effective);

    if (statusFilter === 'filled' && !filled) return false;
    if (statusFilter === 'blank' && filled) return false;
    if (statusFilter === 'readonly' && !field.readOnly) return false;

    if (needle.length > 0) {
      const nameMatch = field.name.toLowerCase().includes(needle);
      const valMatch = formatFieldValueText(effective).toLowerCase().includes(needle);
      if (!nameMatch && !valMatch) return false;
    }

    return true;
  });
}

export function formatFieldValueText(value: FormFieldValue): string {
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (Array.isArray(value)) return value.join(', ');
  return value;
}

export function sanitizeOutputFilename(input: string, fallbackSource: string): string {
  const cleanedFallback = buildDefaultOutputFilename(fallbackSource);
  const raw = input.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!raw) return cleanedFallback;

  const baseOnly = raw.split(/[\\/]/).pop() ?? raw;
  const sanitized = baseOnly
    .replace(/[<>:"/\\|?*]+/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^\.+/, '')
    .trim();

  if (!sanitized) return cleanedFallback;

  const withoutExt = sanitized.replace(/\.pdf$/i, '').replace(/[. ]+$/, '').trim();
  if (!withoutExt) return cleanedFallback;

  const maxStemLen = MAX_FILENAME_LENGTH - 4;
  const stem = withoutExt.length > maxStemLen ? withoutExt.slice(0, maxStemLen).trim() : withoutExt;
  return `${stem || 'flattened-form'}.pdf`;
}

export function buildDefaultOutputFilename(sourceName: string): string {
  const raw = sourceName.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  const baseOnly = raw.split(/[\\/]/).pop() ?? raw;
  const safeBase = baseOnly
    .replace(/[<>:"/\\|?*]+/g, '-')
    .replace(/^\.+/, '')
    .trim();

  const stem = safeBase
    .replace(/\.pdf$/i, '')
    .replace(/[. ]+$/, '')
    .trim();

  const finalStem = stem || 'document';
  const suffix = finalStem.toLowerCase().endsWith('-flattened') ? '' : '-flattened';
  const maxStemLen = MAX_FILENAME_LENGTH - 4 - suffix.length;
  const clipped = finalStem.length > maxStemLen ? finalStem.slice(0, maxStemLen).trim() : finalStem;
  return `${clipped || 'document'}${suffix}.pdf`;
}

export function computeSizeDelta(beforeBytes: number, afterBytes: number): SizeDelta {
  const safeBefore = Number.isFinite(beforeBytes) && beforeBytes > 0 ? Math.round(beforeBytes) : 0;
  const safeAfter = Number.isFinite(afterBytes) && afterBytes >= 0 ? Math.round(afterBytes) : 0;
  const deltaBytes = safeAfter - safeBefore;
  const deltaFraction = safeBefore > 0 ? deltaBytes / safeBefore : 0;
  const direction: SizeDelta['direction'] =
    deltaBytes < 0 ? 'smaller' : deltaBytes > 0 ? 'larger' : 'same';

  return {
    beforeBytes: safeBefore,
    afterBytes: safeAfter,
    deltaBytes,
    deltaFraction,
    direction,
  };
}

export function isLargePdfFile(bytes: number): boolean {
  return Number.isFinite(bytes) && bytes >= LARGE_PDF_THRESHOLD_BYTES;
}

export function detectNonWinAnsiChars(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code === 0x09 || code === 0x0a || code === 0x0d) continue;
    if (code >= 0x20 && code <= 0x7e) continue;
    // Allow Latin-1 supplement printable characters commonly covered by WinAnsi
    if (code >= 0xa0 && code <= 0xff) continue;
    return true;
  }
  return false;
}

export function formatFlattenReportText(input: FlattenReportInput): string {
  const summary = summarizeFields(input.fields, input.edits);
  const editedCount = countPendingEdits(input.fields, input.edits);
  const lines: string[] = [
    `Source: ${input.sourceFilename}`,
    `Output: ${input.outputFilename}`,
    `Mode: ${input.flattenAll ? 'Flatten All Fields (Read-Only)' : 'Save Filled Form (Editable)'}`,
    `Strip Metadata: ${input.stripMetadata ? 'Yes' : 'No'}`,
    `Total Fields: ${summary.total}`,
    `Filled / Blank: ${summary.filled} / ${summary.blank} (${Math.round(summary.filledFraction * 100)}%)`,
    `Read-Only: ${summary.readOnlyCount} | Signatures: ${summary.signatureCount}`,
    `Pending Edits: ${editedCount}`,
  ];

  if (summary.byType.length > 0) {
    const parts: string[] = summary.byType.map((s) => `${s.type}=${s.count}`);
    lines.push(`By Type: ${parts.join(', ')}`);
  }

  if (input.hasXfa) {
    lines.push('Warning: XFA form data detected (AcroForm fields only).');
  }

  if (input.beforeBytes > 0 && input.afterBytes !== null) {
    const delta = computeSizeDelta(input.beforeBytes, input.afterBytes);
    const pct = (delta.deltaFraction * 100).toFixed(1);
    const sign = delta.deltaBytes > 0 ? '+' : '';
    lines.push(`Size: ${delta.beforeBytes} B -> ${delta.afterBytes} B (${sign}${pct}%)`);
  }

  if (input.flattenedFieldCount !== null) {
    lines.push(`Flattened Fields: ${input.flattenedFieldCount}`);
  }

  return lines.join('\n');
}
