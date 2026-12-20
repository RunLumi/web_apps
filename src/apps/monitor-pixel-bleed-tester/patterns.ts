export type PatternId =
  | 'black'
  | 'white'
  | 'red'
  | 'green'
  | 'blue'
  | 'gray-uniformity'
  | 'gradient-banding'
  | 'checkerboard'
  | 'alignment-grid'
  | 'contrast-ramp'
  | 'white-balance'
  | 'chroma-sharpness';

export type PatternCategory = 'dead-pixel' | 'uniformity' | 'geometry' | 'color';

export type PatternKind =
  | 'solid'
  | 'gray-steps'
  | 'gradient'
  | 'checkerboard'
  | 'alignment-grid'
  | 'contrast-ramp'
  | 'white-balance'
  | 'chroma-cmy';

export type TestPattern = {
  id: PatternId;
  index: number;
  category: PatternCategory;
  kind: PatternKind;
  nameKey: string;
  purposeKey: string;
  tipKey: string;
  hex?: string;
  previewSwatches: readonly string[];
  checklistKeys: readonly string[];
  darkHud: boolean;
};

export type GrayStep = {
  id: '5' | '15' | '25' | '50';
  percent: number;
  byte: number;
  hex: string;
};

export type WhiteBalanceStop = {
  id: 'warm' | 'neutral' | 'cool';
  kelvin: number;
  hex: string;
};

export type CmyBar = {
  id: 'cyan' | 'magenta' | 'yellow';
  hex: string;
  subpixels: string;
};

export type DefectType = 'dead' | 'stuck-red' | 'stuck-green' | 'stuck-blue' | 'bleed' | 'tint';

export type PanelZone = 'TL' | 'TC' | 'TR' | 'ML' | 'C' | 'MR' | 'BL' | 'BC' | 'BR';

export type DefectSeverity = 'minor' | 'moderate' | 'severe';

export type DefectEntry = {
  id: string;
  type: DefectType;
  zone: PanelZone;
  severity: DefectSeverity;
  note: string;
  patternId: PatternId;
  timestampIso: string;
};

export type CreateDefectInput = {
  id: string;
  type: string;
  zone: string;
  severity: string;
  note: string;
  patternId: string;
  existingCount: number;
  timestampIso?: string;
};

export type DefectErrorCode = 'limit' | 'type' | 'zone' | 'severity' | 'pattern';

export type DefectResult =
  | { ok: true; entry: DefectEntry }
  | { ok: false; error: DefectErrorCode };

export type ZoneSummary = {
  zone: PanelZone;
  count: number;
  maxSeverity: DefectSeverity | null;
  deadCount: number;
  stuckCount: number;
  bleedCount: number;
  tintCount: number;
};

export type DefectCounts = {
  total: number;
  dead: number;
  stuck: number;
  stuckRed: number;
  stuckGreen: number;
  stuckBlue: number;
  bleed: number;
  tint: number;
  minor: number;
  moderate: number;
  severe: number;
  centerDefects: number;
};

export type QaGrade = 'pass' | 'review' | 'fail';

export type QaReasonCode =
  | 'no-defects'
  | 'severe-defect'
  | 'dead-pixel-center'
  | 'dead-pixel-limit'
  | 'stuck-pixel-limit'
  | 'minor-stuck-or-bleed'
  | 'dead-pixel-offcenter'
  | 'bleed-or-tint-moderate';

export type QaEvaluation = {
  grade: QaGrade;
  counts: DefectCounts;
  zoneMap: ZoneSummary[];
  reasons: QaReasonCode[];
};

export type QaReportMeta = {
  monitorModel: string;
  resolution: string;
  refreshNote: string;
  testedPatternsCount: number;
  inspectedDateIso: string;
};

export type QaReportLabels = {
  title: string;
  date: string;
  model: string;
  resolution: string;
  refreshNote: string;
  patternsTested: string;
  grade: string;
  gradeLabels: Record<QaGrade, string>;
  summaryHeading: string;
  totalDefects: string;
  deadPixels: string;
  stuckPixels: string;
  bleedLabel: string;
  tintLabel: string;
  zoneMapHeading: string;
  defectTableHeading: string;
  colIndex: string;
  colType: string;
  colZone: string;
  colSeverity: string;
  colPattern: string;
  colNote: string;
  noDefectsLine: string;
  unspecified: string;
  typeLabels: Record<DefectType, string>;
  zoneLabels: Record<PanelZone, string>;
  severityLabels: Record<DefectSeverity, string>;
  patternLabels: Record<PatternId, string>;
  footerNote: string;
};

export const MAX_DEFECTS = 100;
export const MAX_NOTE_LENGTH = 160;
export const MAX_MODEL_LENGTH = 80;
export const MAX_RESOLUTION_LENGTH = 40;
export const MAX_REFRESH_LENGTH = 40;

export const DEFECT_TYPES: readonly DefectType[] = [
  'dead',
  'stuck-red',
  'stuck-green',
  'stuck-blue',
  'bleed',
  'tint',
];

export const PANEL_ZONES: readonly PanelZone[] = [
  'TL',
  'TC',
  'TR',
  'ML',
  'C',
  'MR',
  'BL',
  'BC',
  'BR',
];

export const DEFECT_SEVERITIES: readonly DefectSeverity[] = ['minor', 'moderate', 'severe'];

export const GRAY_UNIFORMITY_STEPS: readonly GrayStep[] = [
  { id: '5', percent: 5, byte: 13, hex: '#0D0D0D' },
  { id: '15', percent: 15, byte: 38, hex: '#262626' },
  { id: '25', percent: 25, byte: 64, hex: '#404040' },
  { id: '50', percent: 50, byte: 128, hex: '#808080' },
];

export const CONTRAST_RAMP_BLACK_STEPS: readonly number[] = [0, 4, 8, 12, 16, 20, 24, 32, 48];

export const CONTRAST_RAMP_FULL_STEPS: readonly number[] = [
  0, 17, 34, 51, 68, 85, 102, 119, 136, 153, 170, 187, 204, 221, 238, 255,
];

export const CONTRAST_RAMP_WHITE_STEPS: readonly number[] = [
  207, 223, 231, 235, 239, 243, 247, 251, 255,
];

export const WHITE_BALANCE_STOPS: readonly WhiteBalanceStop[] = [
  { id: 'warm', kelvin: 5000, hex: '#FFF1E0' },
  { id: 'neutral', kelvin: 6500, hex: '#FFFFFF' },
  { id: 'cool', kelvin: 9300, hex: '#DCEBFF' },
];

export const CMY_BARS: readonly CmyBar[] = [
  { id: 'cyan', hex: '#00FFFF', subpixels: 'G+B' },
  { id: 'magenta', hex: '#FF00FF', subpixels: 'R+B' },
  { id: 'yellow', hex: '#FFFF00', subpixels: 'R+G' },
];

export const TEST_PATTERNS: readonly TestPattern[] = [
  {
    id: 'black',
    index: 1,
    category: 'dead-pixel',
    kind: 'solid',
    nameKey: 'patBlackName',
    purposeKey: 'patBlackPurpose',
    tipKey: 'patBlackTip',
    hex: '#000000',
    previewSwatches: ['#000000'],
    checklistKeys: ['chkBlack1', 'chkBlack2', 'chkBlack3'],
    darkHud: true,
  },
  {
    id: 'white',
    index: 2,
    category: 'dead-pixel',
    kind: 'solid',
    nameKey: 'patWhiteName',
    purposeKey: 'patWhitePurpose',
    tipKey: 'patWhiteTip',
    hex: '#FFFFFF',
    previewSwatches: ['#FFFFFF'],
    checklistKeys: ['chkWhite1', 'chkWhite2', 'chkWhite3'],
    darkHud: false,
  },
  {
    id: 'red',
    index: 3,
    category: 'dead-pixel',
    kind: 'solid',
    nameKey: 'patRedName',
    purposeKey: 'patRedPurpose',
    tipKey: 'patRedTip',
    hex: '#FF0000',
    previewSwatches: ['#FF0000'],
    checklistKeys: ['chkRed1', 'chkRed2'],
    darkHud: true,
  },
  {
    id: 'green',
    index: 4,
    category: 'dead-pixel',
    kind: 'solid',
    nameKey: 'patGreenName',
    purposeKey: 'patGreenPurpose',
    tipKey: 'patGreenTip',
    hex: '#00FF00',
    previewSwatches: ['#00FF00'],
    checklistKeys: ['chkGreen1', 'chkGreen2'],
    darkHud: false,
  },
  {
    id: 'blue',
    index: 5,
    category: 'dead-pixel',
    kind: 'solid',
    nameKey: 'patBlueName',
    purposeKey: 'patBluePurpose',
    tipKey: 'patBlueTip',
    hex: '#0000FF',
    previewSwatches: ['#0000FF'],
    checklistKeys: ['chkBlue1', 'chkBlue2'],
    darkHud: true,
  },
  {
    id: 'gray-uniformity',
    index: 6,
    category: 'uniformity',
    kind: 'gray-steps',
    nameKey: 'patGrayName',
    purposeKey: 'patGrayPurpose',
    tipKey: 'patGrayTip',
    previewSwatches: ['#0D0D0D', '#262626', '#404040', '#808080'],
    checklistKeys: ['chkGray1', 'chkGray2', 'chkGray3'],
    darkHud: true,
  },
  {
    id: 'gradient-banding',
    index: 7,
    category: 'uniformity',
    kind: 'gradient',
    nameKey: 'patGradientName',
    purposeKey: 'patGradientPurpose',
    tipKey: 'patGradientTip',
    previewSwatches: ['#000000', '#555555', '#AAAAAA', '#FFFFFF'],
    checklistKeys: ['chkGradient1', 'chkGradient2'],
    darkHud: true,
  },
  {
    id: 'checkerboard',
    index: 8,
    category: 'geometry',
    kind: 'checkerboard',
    nameKey: 'patCheckerName',
    purposeKey: 'patCheckerPurpose',
    tipKey: 'patCheckerTip',
    previewSwatches: ['#000000', '#FFFFFF'],
    checklistKeys: ['chkChecker1', 'chkChecker2'],
    darkHud: false,
  },
  {
    id: 'alignment-grid',
    index: 9,
    category: 'geometry',
    kind: 'alignment-grid',
    nameKey: 'patGridName',
    purposeKey: 'patGridPurpose',
    tipKey: 'patGridTip',
    previewSwatches: ['#0F172A', '#38BDF8', '#FFFFFF'],
    checklistKeys: ['chkGrid1', 'chkGrid2', 'chkGrid3'],
    darkHud: true,
  },
  {
    id: 'contrast-ramp',
    index: 10,
    category: 'color',
    kind: 'contrast-ramp',
    nameKey: 'patContrastName',
    purposeKey: 'patContrastPurpose',
    tipKey: 'patContrastTip',
    previewSwatches: ['#000000', '#181818', '#808080', '#EAEAEA', '#FFFFFF'],
    checklistKeys: ['chkContrast1', 'chkContrast2'],
    darkHud: true,
  },
  {
    id: 'white-balance',
    index: 11,
    category: 'color',
    kind: 'white-balance',
    nameKey: 'patWhiteBalName',
    purposeKey: 'patWhiteBalPurpose',
    tipKey: 'patWhiteBalTip',
    previewSwatches: ['#FFF1E0', '#FFFFFF', '#DCEBFF'],
    checklistKeys: ['chkWhiteBal1', 'chkWhiteBal2'],
    darkHud: false,
  },
  {
    id: 'chroma-sharpness',
    index: 12,
    category: 'color',
    kind: 'chroma-cmy',
    nameKey: 'patChromaName',
    purposeKey: 'patChromaPurpose',
    tipKey: 'patChromaTip',
    previewSwatches: ['#00FFFF', '#FF00FF', '#FFFF00'],
    checklistKeys: ['chkChroma1', 'chkChroma2'],
    darkHud: false,
  },
];

export const PATTERN_COUNT: number = TEST_PATTERNS.length;

const PATTERN_BY_ID: ReadonlyMap<PatternId, TestPattern> = new Map<PatternId, TestPattern>(
  TEST_PATTERNS.map((pattern: TestPattern) => [pattern.id, pattern]),
);

const DEFECT_TYPE_SET: ReadonlySet<string> = new Set<string>(DEFECT_TYPES);
const PANEL_ZONE_SET: ReadonlySet<string> = new Set<string>(PANEL_ZONES);
const SEVERITY_SET: ReadonlySet<string> = new Set<string>(DEFECT_SEVERITIES);

const SEVERITY_RANK: Readonly<Record<DefectSeverity, number>> = {
  minor: 1,
  moderate: 2,
  severe: 3,
};

export function isPatternId(value: string): value is PatternId {
  return PATTERN_BY_ID.has(value as PatternId);
}

export function isDefectType(value: string): value is DefectType {
  return DEFECT_TYPE_SET.has(value);
}

export function isPanelZone(value: string): value is PanelZone {
  return PANEL_ZONE_SET.has(value);
}

export function isDefectSeverity(value: string): value is DefectSeverity {
  return SEVERITY_SET.has(value);
}

export function getPatternIndex(id: PatternId): number {
  const idx = TEST_PATTERNS.findIndex((p: TestPattern) => p.id === id);
  return idx >= 0 ? idx : 0;
}

export function getPatternById(id: PatternId): TestPattern {
  return PATTERN_BY_ID.get(id) ?? TEST_PATTERNS[0];
}

export function stepPatternIndex(
  currentIndex: number,
  delta: number,
  total: number = PATTERN_COUNT,
): number {
  if (total <= 0) return 0;
  const safeCurrent = Number.isFinite(currentIndex) ? Math.trunc(currentIndex) : 0;
  const safeDelta = Number.isFinite(delta) ? Math.trunc(delta) : 0;
  return (((safeCurrent + safeDelta) % total) + total) % total;
}

export function stepPattern(currentId: PatternId, delta: number): TestPattern {
  const currentIndex = getPatternIndex(currentId);
  const nextIndex = stepPatternIndex(currentIndex, delta, PATTERN_COUNT);
  return TEST_PATTERNS[nextIndex];
}

export function byteToHex(value: number): string {
  const clamped = Math.max(0, Math.min(255, Math.round(value)));
  const hex = clamped.toString(16).toUpperCase().padStart(2, '0');
  return `#${hex}${hex}${hex}`;
}

export function sanitizeText(input: string, maxLength: number): string {
  if (maxLength <= 0) return '';
  // Remove ASCII control characters except standard space
  const cleaned = input.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned.slice(0, maxLength);
}

export function createDefectEntry(input: CreateDefectInput): DefectResult {
  if (input.existingCount >= MAX_DEFECTS) {
    return { ok: false, error: 'limit' };
  }
  if (!isDefectType(input.type)) {
    return { ok: false, error: 'type' };
  }
  if (!isPanelZone(input.zone)) {
    return { ok: false, error: 'zone' };
  }
  if (!isDefectSeverity(input.severity)) {
    return { ok: false, error: 'severity' };
  }
  if (!isPatternId(input.patternId)) {
    return { ok: false, error: 'pattern' };
  }

  const entry: DefectEntry = {
    id: sanitizeText(input.id, 64) || 'defect',
    type: input.type,
    zone: input.zone,
    severity: input.severity,
    note: sanitizeText(input.note, MAX_NOTE_LENGTH),
    patternId: input.patternId,
    timestampIso: input.timestampIso ?? new Date().toISOString(),
  };

  return { ok: true, entry };
}

export function countDefectsByType(defects: readonly DefectEntry[]): DefectCounts {
  let dead = 0;
  let stuckRed = 0;
  let stuckGreen = 0;
  let stuckBlue = 0;
  let bleed = 0;
  let tint = 0;
  let minor = 0;
  let moderate = 0;
  let severe = 0;
  let centerDefects = 0;

  for (const defect of defects) {
    if (defect.type === 'dead') dead += 1;
    else if (defect.type === 'stuck-red') stuckRed += 1;
    else if (defect.type === 'stuck-green') stuckGreen += 1;
    else if (defect.type === 'stuck-blue') stuckBlue += 1;
    else if (defect.type === 'bleed') bleed += 1;
    else if (defect.type === 'tint') tint += 1;

    if (defect.severity === 'minor') minor += 1;
    else if (defect.severity === 'moderate') moderate += 1;
    else if (defect.severity === 'severe') severe += 1;

    if (defect.zone === 'C') centerDefects += 1;
  }

  const stuck = stuckRed + stuckGreen + stuckBlue;

  return {
    total: defects.length,
    dead,
    stuck,
    stuckRed,
    stuckGreen,
    stuckBlue,
    bleed,
    tint,
    minor,
    moderate,
    severe,
    centerDefects,
  };
}

export function buildZoneMap(defects: readonly DefectEntry[]): ZoneSummary[] {
  const summaries: ZoneSummary[] = PANEL_ZONES.map((zone: PanelZone) => ({
    zone,
    count: 0,
    maxSeverity: null,
    deadCount: 0,
    stuckCount: 0,
    bleedCount: 0,
    tintCount: 0,
  }));

  const byZone = new Map<PanelZone, ZoneSummary>();
  for (const summary of summaries) {
    byZone.set(summary.zone, summary);
  }

  for (const defect of defects) {
    const cell = byZone.get(defect.zone);
    if (!cell) continue;
    cell.count += 1;

    if (defect.type === 'dead') cell.deadCount += 1;
    else if (
      defect.type === 'stuck-red' ||
      defect.type === 'stuck-green' ||
      defect.type === 'stuck-blue'
    ) {
      cell.stuckCount += 1;
    } else if (defect.type === 'bleed') {
      cell.bleedCount += 1;
    } else if (defect.type === 'tint') {
      cell.tintCount += 1;
    }

    if (cell.maxSeverity === null || SEVERITY_RANK[defect.severity] > SEVERITY_RANK[cell.maxSeverity]) {
      cell.maxSeverity = defect.severity;
    }
  }

  return summaries;
}

export function evaluateQa(defects: readonly DefectEntry[]): QaEvaluation {
  const counts = countDefectsByType(defects);
  const zoneMap = buildZoneMap(defects);
  const reasons: QaReasonCode[] = [];

  if (counts.total === 0) {
    reasons.push('no-defects');
    return { grade: 'pass', counts, zoneMap, reasons };
  }

  const hasCenterDeadPixel = defects.some(
    (d: DefectEntry) => d.type === 'dead' && d.zone === 'C',
  );

  if (counts.severe > 0) {
    reasons.push('severe-defect');
  }
  if (hasCenterDeadPixel) {
    reasons.push('dead-pixel-center');
  }
  if (counts.dead >= 2) {
    reasons.push('dead-pixel-limit');
  }
  if (counts.stuck >= 4) {
    reasons.push('stuck-pixel-limit');
  }

  if (reasons.length > 0) {
    return { grade: 'fail', counts, zoneMap, reasons };
  }

  if (counts.dead === 1 && !hasCenterDeadPixel) {
    reasons.push('dead-pixel-offcenter');
  }
  if (counts.bleed + counts.tint > 0 && counts.moderate > 0) {
    reasons.push('bleed-or-tint-moderate');
  }
  if (reasons.length === 0) {
    reasons.push('minor-stuck-or-bleed');
  }

  return { grade: 'review', counts, zoneMap, reasons };
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function formatAspectRatio(width: number, height: number): string {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return '—';
  }
  const w = Math.round(width);
  const h = Math.round(height);
  const divisor = gcd(w, h);
  const rw = w / divisor;
  const rh = h / divisor;
  // Normalize common 683:384 (1366x768) or 8:5 displays neatly
  if (rw === 8 && rh === 5) return '16:10';
  if (rw === 64 && rh === 27) return '21:9';
  if (rw === 43 && rh === 18) return '21:9';
  if (Math.abs(w / h - 16 / 9) < 0.01) return '16:9';
  if (Math.abs(w / h - 16 / 10) < 0.01) return '16:10';
  if (Math.abs(w / h - 32 / 9) < 0.01) return '32:9';
  return `${rw}:${rh}`;
}

export function escapeMarkdownCell(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|')
    .replace(/[\r\n]+/g, ' ')
    .trim();
}

export function buildMarkdownReport(
  meta: QaReportMeta,
  defects: readonly DefectEntry[],
  evaluation: QaEvaluation,
  labels: QaReportLabels,
): string {
  const model = sanitizeText(meta.monitorModel, MAX_MODEL_LENGTH) || labels.unspecified;
  const resolution = sanitizeText(meta.resolution, MAX_RESOLUTION_LENGTH) || labels.unspecified;
  const refreshNote = sanitizeText(meta.refreshNote, MAX_REFRESH_LENGTH) || labels.unspecified;
  const dateText = sanitizeText(meta.inspectedDateIso, 32) || labels.unspecified;
  const testedCount = Math.max(0, Math.min(PATTERN_COUNT, Math.trunc(meta.testedPatternsCount)));

  const lines: string[] = [
    `# ${labels.title}`,
    '',
    `- **${labels.grade}:** ${labels.gradeLabels[evaluation.grade]}`,
    `- **${labels.date}:** ${dateText}`,
    `- **${labels.model}:** ${model}`,
    `- **${labels.resolution}:** ${resolution}`,
    `- **${labels.refreshNote}:** ${refreshNote}`,
    `- **${labels.patternsTested}:** ${testedCount}/${PATTERN_COUNT}`,
    '',
    `## ${labels.summaryHeading}`,
    '',
    `- ${labels.totalDefects}: ${evaluation.counts.total}`,
    `- ${labels.deadPixels}: ${evaluation.counts.dead}`,
    `- ${labels.stuckPixels}: ${evaluation.counts.stuck}`,
    `- ${labels.bleedLabel}: ${evaluation.counts.bleed}`,
    `- ${labels.tintLabel}: ${evaluation.counts.tint}`,
    '',
    `## ${labels.zoneMapHeading}`,
    '',
    '| | | |',
    '| :---: | :---: | :---: |',
  ];

  for (let row = 0; row < 3; row += 1) {
    const slice = evaluation.zoneMap.slice(row * 3, row * 3 + 3);
    const cells = slice.map((cell: ZoneSummary) => `${cell.zone}: ${cell.count}`);
    lines.push(`| ${cells.join(' | ')} |`);
  }

  lines.push('', `## ${labels.defectTableHeading}`, '');

  if (defects.length === 0) {
    lines.push(labels.noDefectsLine);
  } else {
    lines.push(
      `| ${labels.colIndex} | ${labels.colType} | ${labels.colZone} | ${labels.colSeverity} | ${labels.colPattern} | ${labels.colNote} |`,
    );
    lines.push('| --- | --- | --- | --- | --- | --- |');
    defects.forEach((defect: DefectEntry, idx: number) => {
      const note = defect.note ? escapeMarkdownCell(defect.note) : '—';
      lines.push(
        `| ${idx + 1} | ${escapeMarkdownCell(labels.typeLabels[defect.type])} | ${defect.zone} (${escapeMarkdownCell(labels.zoneLabels[defect.zone])}) | ${escapeMarkdownCell(labels.severityLabels[defect.severity])} | ${escapeMarkdownCell(labels.patternLabels[defect.patternId])} | ${note} |`,
      );
    });
  }

  lines.push('', `> ${labels.footerNote}`);

  return lines.join('\n');
}

export function buildJsonReport(
  meta: QaReportMeta,
  defects: readonly DefectEntry[],
  evaluation: QaEvaluation,
): string {
  const testedCount = Math.max(0, Math.min(PATTERN_COUNT, Math.trunc(meta.testedPatternsCount)));

  const payload = {
    schemaVersion: 1,
    tool: 'monitor-pixel-bleed-tester',
    inspectedAt: sanitizeText(meta.inspectedDateIso, 32),
    monitor: {
      model: sanitizeText(meta.monitorModel, MAX_MODEL_LENGTH) || null,
      resolution: sanitizeText(meta.resolution, MAX_RESOLUTION_LENGTH) || null,
      refreshNote: sanitizeText(meta.refreshNote, MAX_REFRESH_LENGTH) || null,
    },
    coverage: {
      patternsInspected: testedCount,
      patternsTotal: PATTERN_COUNT,
    },
    evaluation: {
      grade: evaluation.grade,
      reasons: [...evaluation.reasons],
      counts: { ...evaluation.counts },
    },
    zoneMap: evaluation.zoneMap.map((cell: ZoneSummary) => ({ ...cell })),
    defects: defects.map((defect: DefectEntry) => ({
      id: defect.id,
      type: defect.type,
      zone: defect.zone,
      severity: defect.severity,
      patternId: defect.patternId,
      note: defect.note,
      timestampIso: defect.timestampIso,
    })),
  };

  return JSON.stringify(payload, null, 2);
}
