export const FONT_FAMILIES = ['Helvetica', 'Times-Roman'] as const;
export type FontFamily = (typeof FONT_FAMILIES)[number];

export const PAPER_SIZES = ['letter', 'a4'] as const;
export type PaperSizeId = (typeof PAPER_SIZES)[number];

export const PAPER_DIMENSIONS_PT: Readonly<Record<PaperSizeId, { width: number; height: number }>> = {
  letter: { width: 612, height: 792 },
  a4: { width: 595.28, height: 841.89 },
};

export interface AccentPreset {
  id: 'monochrome' | 'navy' | 'slate' | 'forest';
  hex: string;
}

export const ACCENT_PRESETS: readonly AccentPreset[] = [
  { id: 'monochrome', hex: '#111827' },
  { id: 'navy', hex: '#1e3a8a' },
  { id: 'slate', hex: '#334155' },
  { id: 'forest', hex: '#14532d' },
];

export const DEFAULT_ACCENT_COLOR: string = ACCENT_PRESETS[0].hex;
export const EDIT_MODES = ['form', 'markdown'] as const;
export type EditMode = (typeof EDIT_MODES)[number];

export const DRAFT_SCHEMA_APP: string = 'lumi-ats-resume-builder';
export const DRAFT_SCHEMA_VERSION = 1;

export const MIN_FONT_SIZE_PT = 9.5;
export const MAX_FONT_SIZE_PT = 11;
export const FONT_SIZE_STEP_PT = 0.5;

export const MIN_MARGIN_IN = 0.5;
export const MAX_MARGIN_IN = 1.0;
export const MARGIN_STEP_IN = 0.1;

export const OPTIMAL_WORDS_MIN = 350;
export const OPTIMAL_WORDS_MAX = 750;
export const OPTIMAL_BULLET_WORDS_MIN = 8;
export const OPTIMAL_BULLET_WORDS_MAX = 28;
export const MIN_GOOD_BULLETS = 6;

export const MAX_EXPERIENCE_ITEMS = 12;
export const MAX_EDUCATION_ITEMS = 8;
export const MAX_SKILL_GROUPS = 10;
export const MAX_PROJECTS = 10;
export const MAX_BULLETS_PER_ITEM = 15;

export const MAX_SHORT_TEXT = 180;
export const MAX_SUMMARY_TEXT = 1500;
export const MAX_BULLET_TEXT = 500;
export const MAX_MARKDOWN_LENGTH = 50_000;
export const MAX_DRAFT_BYTES = 200_000;

export interface ResumeStyle {
  fontFamily: FontFamily;
  fontSizePt: number;
  marginIn: number;
  paperSize: PaperSizeId;
  accentColor: string;
}

export interface ResumeContact {
  fullName: string;
  headline: string;
  location: string;
  email: string;
  phone: string;
  website: string;
  linkedin: string;
}

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  dateRange: string;
  bullets: string[];
}

export interface EducationItem {
  id: string;
  degree: string;
  school: string;
  location: string;
  dateRange: string;
  details: string;
}

export interface SkillGroup {
  id: string;
  category: string;
  items: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  link: string;
  dateRange: string;
  bullets: string[];
}

export interface ResumeData {
  contact: ResumeContact;
  summary: string;
  experience: ExperienceItem[];
  education: EducationItem[];
  skills: SkillGroup[];
  projects: ProjectItem[];
}

export interface ResumeDocument {
  style: ResumeStyle;
  data: ResumeData;
}

export interface ValidatedStyle {
  fontFamily: FontFamily;
  fontSizePt: number;
  marginIn: number;
  marginPt: number;
  paperSize: PaperSizeId;
  paperDimensionsPt: { width: number; height: number };
  accentHex: string;
}

export type ResumeErrorCode =
  | 'invalidFontFamily'
  | 'invalidFontSize'
  | 'invalidMargin'
  | 'invalidPaperSize'
  | 'invalidColor'
  | 'fieldTooLong'
  | 'summaryTooLong'
  | 'bulletTooLong'
  | 'tooManyExperience'
  | 'tooManyEducation'
  | 'tooManySkills'
  | 'tooManyProjects'
  | 'tooManyBullets';

export interface ResumeError {
  code: ResumeErrorCode;
  min?: number;
  max?: number;
}

export type ValidationResult =
  | { ok: true; value: ValidatedStyle }
  | { ok: false; error: ResumeError };

export type MarkdownParseResult =
  | { ok: true; value: ResumeData }
  | { ok: false; error: 'markdownTooLong' };

export type ResumeDraftErrorCode =
  | 'draftTooLarge'
  | 'invalidJson'
  | 'invalidSchema'
  | 'unsupportedVersion'
  | 'invalidResumeData';

export type ResumeDraftResult =
  | { ok: true; value: ResumeDocument }
  | { ok: false; error: ResumeDraftErrorCode };

export type CheckStatus = 'pass' | 'warn' | 'fail';

export type AtsCheckId =
  | 'singleColumnPdf'
  | 'contactEmailPhone'
  | 'wordCountOptimal'
  | 'bulletCount'
  | 'bulletLength'
  | 'quantifiedMetrics'
  | 'actionVerbDiversity'
  | 'winAnsiSafe';

export interface AtsCheckResult {
  id: AtsCheckId;
  status: CheckStatus;
}

export interface ResumeDiagnostics {
  wordCount: number;
  experienceBulletCount: number;
  projectBulletCount: number;
  totalBulletCount: number;
  quantifiedBulletCount: number;
  quantifiedRatio: number;
  avgBulletWords: number;
  strongVerbCount: number;
  uniqueLeadingVerbCount: number;
  hasNonWinAnsi: boolean;
  passedChecks: number;
  totalChecks: number;
  estimatedPages: number;
  estimatedContentHeightPt: number;
  printableHeightPt: number;
  checks: AtsCheckResult[];
}

export interface PlainTextLabels {
  summary: string;
  experience: string;
  education: string;
  skills: string;
  projects: string;
}

const HEX_COLOR_PATTERN = /^#?([0-9a-f]{6})$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const METRIC_PATTERN =
  /(?:[$€£¥]\s*\d|\d[\d,.]*\s*%|\b\d+(?:\.\d+)?\s*(?:x|ms|sec|s|min|hr|hrs|KB|MB|GB|TB|K|M|B)\b|\b\d[\d,.]*\+|\b\d{2,}\b|\b\d+\.\d+\b)/i;

const STRONG_ACTION_VERBS: ReadonlySet<string> = new Set([
  'accelerated',
  'achieved',
  'adapted',
  'administered',
  'analyzed',
  'architected',
  'automated',
  'balanced',
  'boosted',
  'built',
  'championed',
  'clarified',
  'coached',
  'collaborated',
  'consolidated',
  'constructed',
  'converted',
  'coordinated',
  'created',
  'cut',
  'debugged',
  'decreased',
  'defined',
  'delivered',
  'deployed',
  'designed',
  'developed',
  'devised',
  'directed',
  'documented',
  'doubled',
  'drove',
  'eliminated',
  'enabled',
  'engineered',
  'enhanced',
  'established',
  'evaluated',
  'executed',
  'expanded',
  'expedited',
  'facilitated',
  'forecasted',
  'formalized',
  'founded',
  'generated',
  'grew',
  'guided',
  'halved',
  'headed',
  'identified',
  'implemented',
  'improved',
  'increased',
  'initiated',
  'innovated',
  'instituted',
  'integrated',
  'introduced',
  'investigated',
  'launched',
  'led',
  'leveraged',
  'lowered',
  'maintained',
  'managed',
  'maximized',
  'mentored',
  'migrated',
  'minimized',
  'modeled',
  'modernized',
  'monitored',
  'negotiated',
  'onboarded',
  'operated',
  'optimized',
  'orchestrated',
  'organized',
  'overhauled',
  'owned',
  'partnered',
  'piloted',
  'pioneered',
  'planned',
  'prepared',
  'presented',
  'prioritized',
  'produced',
  'programmed',
  'published',
  'raised',
  'rebuilt',
  'recommended',
  'redesigned',
  'reduced',
  'refactored',
  'remediated',
  'reorganized',
  'replaced',
  'researched',
  'resolved',
  'restructured',
  'revamped',
  'reviewed',
  'scaled',
  'secured',
  'shipped',
  'simplified',
  'solved',
  'spearheaded',
  'standardized',
  'streamlined',
  'strengthened',
  'supervised',
  'supported',
  'surpassed',
  'tested',
  'trained',
  'transformed',
  'tripled',
  'troubleshot',
  'unified',
  'upgraded',
  'validated',
  'won',
]);

// Windows-1252 characters mapped outside Latin-1 (0x80..0x9F)
const WIN_ANSI_EXTRA_CODES = new Set<number>([
  0x20ac, // €
  0x201a, // ‚
  0x0192, // ƒ
  0x201e, // „
  0x2026, // …
  0x2020, // †
  0x2021, // ‡
  0x02c6, // ˆ
  0x2030, // ‰
  0x0160, // Š
  0x2039, // ‹
  0x0152, // Œ
  0x017d, // Ž
  0x2018, // ‘
  0x2019, // ’
  0x201c, // “
  0x201d, // ”
  0x2022, // •
  0x2013, // –
  0x2014, // —
  0x02dc, // ˜
  0x2122, // ™
  0x0161, // š
  0x203a, // ›
  0x0153, // œ
  0x017e, // ž
  0x0178, // Ÿ
]);

const SYMBOL_REPLACEMENTS: Readonly<Record<string, string>> = {
  '₫': 'VND',
  'đ': 'd',
  'Đ': 'D',
  'ł': 'l',
  'Ł': 'L',
  '→': '->',
  '←': '<-',
  '≤': '<=',
  '≥': '>=',
  '≠': '!=',
  '−': '-',
  '‐': '-',
  '‑': '-',
  '\u00a0': ' ',
};

export function isWinAnsiChar(ch: string): boolean {
  const code = ch.codePointAt(0);
  if (code === undefined) return true;
  if (code === 0x09 || code === 0x0a || code === 0x0d) return true;
  if (code >= 0x20 && code <= 0x7e) return true;
  if (code >= 0xa0 && code <= 0xff) return true;
  return WIN_ANSI_EXTRA_CODES.has(code);
}

export function hasNonWinAnsi(text: string): boolean {
  for (const ch of text) {
    if (!isWinAnsiChar(ch)) return true;
  }
  return false;
}

export function sanitizeForWinAnsi(text: string): string {
  let out = '';
  for (const ch of text) {
    if (isWinAnsiChar(ch)) {
      out += ch;
      continue;
    }
    const mapped = SYMBOL_REPLACEMENTS[ch];
    if (mapped !== undefined) {
      out += mapped;
      continue;
    }
    const stripped = ch.normalize('NFD').replace(/\p{M}/gu, '');
    let asciiPart = '';
    for (const part of stripped) {
      if (isWinAnsiChar(part)) {
        asciiPart += part;
      }
    }
    out += asciiPart || '?';
  }
  return out;
}

export function normalizeHexColor(
  input: string,
  fallback: string = DEFAULT_ACCENT_COLOR,
): string | null {
  const trimmed = input.trim();
  if (!trimmed) return fallback;
  const match = HEX_COLOR_PATTERN.exec(trimmed);
  if (!match) return null;
  return `#${match[1].toLowerCase()}`;
}

export function parseHexColor(hex: string): { r: number; g: number; b: number } | null {
  const match = HEX_COLOR_PATTERN.exec(hex.trim());
  if (!match) return null;
  const normalized = match[1].toLowerCase();
  return {
    r: parseInt(normalized.slice(0, 2), 16) / 255,
    g: parseInt(normalized.slice(2, 4), 16) / 255,
    b: parseInt(normalized.slice(4, 6), 16) / 255,
  };
}

export function createSampleResume(): ResumeDocument {
  return {
    style: {
      fontFamily: 'Helvetica',
      fontSizePt: 9.5,
      marginIn: 0.5,
      paperSize: 'letter',
      accentColor: DEFAULT_ACCENT_COLOR,
    },
    data: {
      contact: {
        fullName: 'Maya Chen',
        headline: 'Senior Frontend Engineer',
        location: 'Seattle, WA',
        email: 'maya.chen@example.com',
        phone: '+1 (206) 555-0194',
        website: 'github.com/mayachen',
        linkedin: 'linkedin.com/in/mayachen',
      },
      summary:
        'Senior frontend engineer with 7 years of experience building fast, accessible web applications for B2B analytics, cloud billing, and developer tooling. Specialized in strict TypeScript architecture, scalable design systems, automated testing, and measurable Core Web Vitals performance gains across multi-team engineering organizations.',
      experience: [
        {
          id: 'exp-1',
          role: 'Senior Frontend Engineer',
          company: 'Northbeam Analytics',
          location: 'Seattle, WA',
          dateRange: '2022 - Present',
          bullets: [
            'Architected a shared React and TypeScript design system adopted by 4 product teams, cutting UI delivery time by 38% across quarterly launches.',
            'Reduced dashboard Largest Contentful Paint from 3.4s to 1.6s through route-level code splitting, asset preloading, and memoized chart rendering.',
            'Led migration of 120K lines of legacy JavaScript to strict TypeScript, lowering production runtime errors by 44% within 6 months.',
            'Mentored 3 mid-level engineers through biweekly architecture reviews and pairing sessions, improving pull request turnaround time by 25%.',
          ],
        },
        {
          id: 'exp-2',
          role: 'Frontend Engineer',
          company: 'Harborline Cloud',
          location: 'Portland, OR',
          dateRange: '2019 - 2022',
          bullets: [
            'Built an interactive billing usage explorer serving 18K active enterprise accounts with 99.95% uptime and sub-200ms filter updates.',
            'Automated end-to-end checkout and onboarding regression tests in Playwright, eliminating 12 hours of manual QA verification every week.',
            'Partnered with product design to achieve WCAG 2.1 AA compliance across 26 core workflows, unlocking $180K in public-sector contract renewals.',
            'Implemented incremental CSV export streaming capable of handling 500K-row reports without blocking the browser main thread.',
          ],
        },
        {
          id: 'exp-3',
          role: 'Software Engineering Intern',
          company: 'Cascade Data Systems',
          location: 'Seattle, WA',
          dateRange: '2018 - 2019',
          bullets: [
            'Created a reusable log-filtering table component in React and TypeScript that cut incident triage time by 22% for 40 support engineers.',
            'Standardized component documentation and visual regression snapshots in Storybook across 32 shared interface primitives.',
          ],
        },
      ],
      education: [
        {
          id: 'edu-1',
          degree: 'B.S. in Computer Science',
          school: 'University of Washington',
          location: 'Seattle, WA',
          dateRange: '2015 - 2019',
          details: 'GPA: 3.8/4.0 | Honors Program | Teaching Assistant, Web Programming',
        },
      ],
      skills: [
        {
          id: 'sk-1',
          category: 'Languages',
          items: 'TypeScript, JavaScript, HTML, CSS, SQL, Python',
        },
        {
          id: 'sk-2',
          category: 'Frameworks & Tools',
          items: 'React, Next.js, Astro, Node.js, Vite, Playwright, Storybook, Git',
        },
        {
          id: 'sk-3',
          category: 'Specialties',
          items: 'Design Systems, Web Accessibility, Core Web Vitals, Performance Profiling, Testing',
        },
      ],
      projects: [
        {
          id: 'proj-1',
          name: 'MetricKit',
          link: 'github.com/mayachen/metrickit',
          dateRange: '2024',
          bullets: [
            'Engineered a 2.4 KB zero-dependency web-vitals collector adopted by 140+ open-source repositories with 18K monthly npm downloads.',
            'Published interactive benchmark docs verifying under 1ms main-thread overhead across 5 major desktop and mobile browser engines.',
          ],
        },
      ],
    },
  };
}

export function createEmptyResume(): ResumeDocument {
  return {
    style: {
      fontFamily: 'Helvetica',
      fontSizePt: 10,
      marginIn: 0.6,
      paperSize: 'letter',
      accentColor: DEFAULT_ACCENT_COLOR,
    },
    data: {
      contact: {
        fullName: '',
        headline: '',
        location: '',
        email: '',
        phone: '',
        website: '',
        linkedin: '',
      },
      summary: '',
      experience: [
        {
          id: 'exp-1',
          role: '',
          company: '',
          location: '',
          dateRange: '',
          bullets: [''],
        },
      ],
      education: [
        {
          id: 'edu-1',
          degree: '',
          school: '',
          location: '',
          dateRange: '',
          details: '',
        },
      ],
      skills: [
        {
          id: 'sk-1',
          category: '',
          items: '',
        },
      ],
      projects: [],
    },
  };
}

export function validateResumeDocument(doc: ResumeDocument): ValidationResult {
  const { style, data } = doc;
  if (!FONT_FAMILIES.includes(style.fontFamily)) {
    return { ok: false, error: { code: 'invalidFontFamily' } };
  }
  if (
    !Number.isFinite(style.fontSizePt) ||
    style.fontSizePt < MIN_FONT_SIZE_PT ||
    style.fontSizePt > MAX_FONT_SIZE_PT
  ) {
    return {
      ok: false,
      error: { code: 'invalidFontSize', min: MIN_FONT_SIZE_PT, max: MAX_FONT_SIZE_PT },
    };
  }
  if (
    !Number.isFinite(style.marginIn) ||
    style.marginIn < MIN_MARGIN_IN ||
    style.marginIn > MAX_MARGIN_IN
  ) {
    return {
      ok: false,
      error: { code: 'invalidMargin', min: MIN_MARGIN_IN, max: MAX_MARGIN_IN },
    };
  }
  if (!PAPER_SIZES.includes(style.paperSize)) {
    return { ok: false, error: { code: 'invalidPaperSize' } };
  }
  const accentHex = normalizeHexColor(style.accentColor);
  if (!accentHex) {
    return { ok: false, error: { code: 'invalidColor' } };
  }

  const c = data.contact;
  const shortFields: string[] = [
    c.fullName,
    c.headline,
    c.location,
    c.email,
    c.phone,
    c.website,
    c.linkedin,
  ];
  for (const field of shortFields) {
    if (field.length > MAX_SHORT_TEXT) {
      return { ok: false, error: { code: 'fieldTooLong', max: MAX_SHORT_TEXT } };
    }
  }
  if (data.summary.length > MAX_SUMMARY_TEXT) {
    return { ok: false, error: { code: 'summaryTooLong', max: MAX_SUMMARY_TEXT } };
  }
  if (data.experience.length > MAX_EXPERIENCE_ITEMS) {
    return { ok: false, error: { code: 'tooManyExperience', max: MAX_EXPERIENCE_ITEMS } };
  }
  if (data.education.length > MAX_EDUCATION_ITEMS) {
    return { ok: false, error: { code: 'tooManyEducation', max: MAX_EDUCATION_ITEMS } };
  }
  if (data.skills.length > MAX_SKILL_GROUPS) {
    return { ok: false, error: { code: 'tooManySkills', max: MAX_SKILL_GROUPS } };
  }
  if (data.projects.length > MAX_PROJECTS) {
    return { ok: false, error: { code: 'tooManyProjects', max: MAX_PROJECTS } };
  }

  for (const exp of data.experience) {
    if (
      exp.role.length > MAX_SHORT_TEXT ||
      exp.company.length > MAX_SHORT_TEXT ||
      exp.location.length > MAX_SHORT_TEXT ||
      exp.dateRange.length > MAX_SHORT_TEXT
    ) {
      return { ok: false, error: { code: 'fieldTooLong', max: MAX_SHORT_TEXT } };
    }
    if (exp.bullets.length > MAX_BULLETS_PER_ITEM) {
      return { ok: false, error: { code: 'tooManyBullets', max: MAX_BULLETS_PER_ITEM } };
    }
    for (const bullet of exp.bullets) {
      if (bullet.length > MAX_BULLET_TEXT) {
        return { ok: false, error: { code: 'bulletTooLong', max: MAX_BULLET_TEXT } };
      }
    }
  }

  for (const edu of data.education) {
    if (
      edu.degree.length > MAX_SHORT_TEXT ||
      edu.school.length > MAX_SHORT_TEXT ||
      edu.location.length > MAX_SHORT_TEXT ||
      edu.dateRange.length > MAX_SHORT_TEXT ||
      edu.details.length > MAX_BULLET_TEXT
    ) {
      return { ok: false, error: { code: 'fieldTooLong', max: MAX_SHORT_TEXT } };
    }
  }

  for (const sk of data.skills) {
    if (sk.category.length > MAX_SHORT_TEXT || sk.items.length > MAX_BULLET_TEXT) {
      return { ok: false, error: { code: 'fieldTooLong', max: MAX_SHORT_TEXT } };
    }
  }

  for (const proj of data.projects) {
    if (
      proj.name.length > MAX_SHORT_TEXT ||
      proj.link.length > MAX_SHORT_TEXT ||
      proj.dateRange.length > MAX_SHORT_TEXT
    ) {
      return { ok: false, error: { code: 'fieldTooLong', max: MAX_SHORT_TEXT } };
    }
    if (proj.bullets.length > MAX_BULLETS_PER_ITEM) {
      return { ok: false, error: { code: 'tooManyBullets', max: MAX_BULLETS_PER_ITEM } };
    }
    for (const bullet of proj.bullets) {
      if (bullet.length > MAX_BULLET_TEXT) {
        return { ok: false, error: { code: 'bulletTooLong', max: MAX_BULLET_TEXT } };
      }
    }
  }

  return {
    ok: true,
    value: {
      fontFamily: style.fontFamily,
      fontSizePt: style.fontSizePt,
      marginIn: style.marginIn,
      marginPt: Math.round(style.marginIn * 72 * 100) / 100,
      paperSize: style.paperSize,
      paperDimensionsPt: PAPER_DIMENSIONS_PT[style.paperSize],
      accentHex,
    },
  };
}

export function formatContactParts(contact: ResumeContact): string[] {
  return [contact.location, contact.email, contact.phone, contact.website, contact.linkedin]
    .map((part: string) => part.trim())
    .filter((part: string) => part.length > 0);
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function hasQuantifiedMetric(bullet: string): boolean {
  return METRIC_PATTERN.test(bullet);
}

export function extractLeadingWord(bullet: string): string {
  const cleaned = bullet.trim().replace(/^[-*•\d.)\s]+/, '');
  const match = /^([A-Za-z]+(?:-[A-Za-z]+)?)/.exec(cleaned);
  return match ? match[1].toLowerCase() : '';
}

export function isStrongActionVerb(word: string): boolean {
  return STRONG_ACTION_VERBS.has(word.toLowerCase());
}

function collectAllText(data: ResumeData): string {
  const parts: string[] = [
    data.contact.fullName,
    data.contact.headline,
    ...formatContactParts(data.contact),
    data.summary,
  ];
  for (const exp of data.experience) {
    parts.push(exp.role, exp.company, exp.location, exp.dateRange, ...exp.bullets);
  }
  for (const edu of data.education) {
    parts.push(edu.degree, edu.school, edu.location, edu.dateRange, edu.details);
  }
  for (const sk of data.skills) {
    parts.push(sk.category, sk.items);
  }
  for (const proj of data.projects) {
    parts.push(proj.name, proj.link, proj.dateRange, ...proj.bullets);
  }
  return parts.filter((s: string) => s.trim().length > 0).join('\n');
}

function estimateWrappedLines(text: string, charsPerLine: number): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const safeWidth = Math.max(20, charsPerLine);
  const words = trimmed.split(/\s+/);
  let lines = 1;
  let lineLen = 0;
  for (const word of words) {
    const addLen = lineLen === 0 ? word.length : word.length + 1;
    if (lineLen > 0 && lineLen + addLen > safeWidth) {
      lines += 1;
      lineLen = word.length;
    } else {
      lineLen += addLen;
    }
  }
  return lines;
}

export function analyzeResume(doc: ResumeDocument): ResumeDiagnostics {
  const { style, data } = doc;
  const allText = collectAllText(data);
  const wordCount = countWords(allText);

  const expBullets: string[] = [];
  for (const exp of data.experience) {
    for (const b of exp.bullets) {
      const t = b.trim();
      if (t) expBullets.push(t);
    }
  }
  const projBullets: string[] = [];
  for (const proj of data.projects) {
    for (const b of proj.bullets) {
      const t = b.trim();
      if (t) projBullets.push(t);
    }
  }

  const allBullets: string[] = [...expBullets, ...projBullets];
  const experienceBulletCount = expBullets.length;
  const projectBulletCount = projBullets.length;
  const totalBulletCount = allBullets.length;

  let quantifiedBulletCount = 0;
  for (const b of allBullets) {
    if (hasQuantifiedMetric(b)) quantifiedBulletCount += 1;
  }
  const quantifiedRatio = totalBulletCount > 0 ? quantifiedBulletCount / totalBulletCount : 0;

  const totalExpBulletWords = expBullets.reduce((sum: number, b: string) => sum + countWords(b), 0);
  const avgBulletWords =
    experienceBulletCount > 0
      ? Math.round((totalExpBulletWords / experienceBulletCount) * 10) / 10
      : 0;

  const uniqueLeadingVerbs = new Set<string>();
  let strongVerbCount = 0;
  for (const b of expBullets) {
    const lead = extractLeadingWord(b);
    if (lead) uniqueLeadingVerbs.add(lead);
    if (lead && isStrongActionVerb(lead)) strongVerbCount += 1;
  }
  const uniqueLeadingVerbCount = uniqueLeadingVerbs.size;
  const nonWinAnsi = hasNonWinAnsi(allText);

  // Check 1: Single-column text-selectable PDF (guaranteed by layout engine)
  const singleColumnStatus: CheckStatus = 'pass';

  // Check 2: Contact email & phone
  const hasEmail = EMAIL_PATTERN.test(data.contact.email.trim());
  const phoneDigits = data.contact.phone.replace(/\D/g, '');
  const hasPhone = phoneDigits.length >= 7;
  const contactStatus: CheckStatus = hasEmail && hasPhone ? 'pass' : hasEmail || hasPhone ? 'warn' : 'fail';

  // Check 3: Word count (350-750 optimal for 1 page)
  let wordStatus: CheckStatus = 'fail';
  if (wordCount >= OPTIMAL_WORDS_MIN && wordCount <= OPTIMAL_WORDS_MAX) {
    wordStatus = 'pass';
  } else if ((wordCount >= 150 && wordCount < OPTIMAL_WORDS_MIN) || (wordCount > OPTIMAL_WORDS_MAX && wordCount <= 950)) {
    wordStatus = 'warn';
  }

  // Check 4: Experience bullet count
  let bulletCountStatus: CheckStatus = 'fail';
  if (experienceBulletCount >= MIN_GOOD_BULLETS) {
    bulletCountStatus = 'pass';
  } else if (experienceBulletCount >= 3) {
    bulletCountStatus = 'warn';
  }

  // Check 5: Average bullet length (8-28 words)
  let bulletLenStatus: CheckStatus = 'fail';
  if (experienceBulletCount > 0) {
    if (avgBulletWords >= OPTIMAL_BULLET_WORDS_MIN && avgBulletWords <= OPTIMAL_BULLET_WORDS_MAX) {
      bulletLenStatus = 'pass';
    } else if (
      (avgBulletWords >= 5 && avgBulletWords < OPTIMAL_BULLET_WORDS_MIN) ||
      (avgBulletWords > OPTIMAL_BULLET_WORDS_MAX && avgBulletWords <= 36)
    ) {
      bulletLenStatus = 'warn';
    }
  }

  // Check 6: Quantified metrics
  let metricsStatus: CheckStatus = 'fail';
  if (totalBulletCount > 0 && quantifiedRatio >= 0.5 && quantifiedBulletCount >= 3) {
    metricsStatus = 'pass';
  } else if (quantifiedBulletCount >= 1) {
    metricsStatus = 'warn';
  }

  // Check 7: Action-verb diversity
  let verbStatus: CheckStatus = 'fail';
  const diversityRatio = experienceBulletCount > 0 ? uniqueLeadingVerbCount / experienceBulletCount : 0;
  if (strongVerbCount >= 4 && diversityRatio >= 0.7) {
    verbStatus = 'pass';
  } else if (strongVerbCount >= 2) {
    verbStatus = 'warn';
  }

  // Check 8: WinAnsi encoding safety
  const winAnsiStatus: CheckStatus = nonWinAnsi ? 'warn' : 'pass';

  const checks: AtsCheckResult[] = [
    { id: 'singleColumnPdf', status: singleColumnStatus },
    { id: 'contactEmailPhone', status: contactStatus },
    { id: 'wordCountOptimal', status: wordStatus },
    { id: 'bulletCount', status: bulletCountStatus },
    { id: 'bulletLength', status: bulletLenStatus },
    { id: 'quantifiedMetrics', status: metricsStatus },
    { id: 'actionVerbDiversity', status: verbStatus },
    { id: 'winAnsiSafe', status: winAnsiStatus },
  ];

  const passedChecks = checks.filter((c: AtsCheckResult) => c.status === 'pass').length;

  // Estimate vertical height in pt matching pdf.ts spacing
  const paper = PAPER_DIMENSIONS_PT[style.paperSize] ?? PAPER_DIMENSIONS_PT.letter;
  const clampedMarginIn = Number.isFinite(style.marginIn)
    ? Math.max(MIN_MARGIN_IN, Math.min(MAX_MARGIN_IN, style.marginIn))
    : 0.6;
  const clampedFontSize = Number.isFinite(style.fontSizePt)
    ? Math.max(MIN_FONT_SIZE_PT, Math.min(MAX_FONT_SIZE_PT, style.fontSizePt))
    : 10;
  const marginPt = clampedMarginIn * 72;
  const contentWidthPt = paper.width - marginPt * 2;
  const printableHeightPt = paper.height - marginPt * 2;
  const avgCharWidthFactor = style.fontFamily === 'Times-Roman' ? 0.46 : 0.49;
  const charsPerLine = contentWidthPt / (clampedFontSize * avgCharWidthFactor);
  const bulletCharsPerLine = (contentWidthPt - 11) / (clampedFontSize * avgCharWidthFactor);
  const lineH = clampedFontSize * 1.26;
  const sectionGap = 10;

  let heightPt = 0;
  // Header
  heightPt += clampedFontSize * 2.1; // name
  if (data.contact.headline.trim()) heightPt += clampedFontSize * 1.45;
  const contactStr = formatContactParts(data.contact).join(' | ');
  if (contactStr) {
    heightPt += estimateWrappedLines(contactStr, charsPerLine * 1.08) * (clampedFontSize * 1.25);
  }
  heightPt += 8;

  // Summary
  if (data.summary.trim()) {
    heightPt += sectionGap + clampedFontSize * 1.45;
    heightPt += estimateWrappedLines(data.summary, charsPerLine) * lineH;
  }

  // Experience
  const validExp = data.experience.filter(
    (e: ExperienceItem) =>
      e.role.trim() || e.company.trim() || e.bullets.some((b: string) => b.trim().length > 0),
  );
  if (validExp.length > 0) {
    heightPt += sectionGap + clampedFontSize * 1.45;
    for (let i = 0; i < validExp.length; i += 1) {
      const exp = validExp[i];
      if (i > 0) heightPt += 7;
      heightPt += lineH * 1.05; // role + date
      if (exp.company.trim() || exp.location.trim()) heightPt += lineH;
      for (const b of exp.bullets) {
        if (b.trim()) {
          heightPt += estimateWrappedLines(b, bulletCharsPerLine) * lineH + 1.5;
        }
      }
    }
  }

  // Education
  const validEdu = data.education.filter((e: EducationItem) => e.degree.trim() || e.school.trim());
  if (validEdu.length > 0) {
    heightPt += sectionGap + clampedFontSize * 1.45;
    for (let i = 0; i < validEdu.length; i += 1) {
      const edu = validEdu[i];
      if (i > 0) heightPt += 5;
      heightPt += lineH * 1.05;
      if (edu.school.trim() || edu.location.trim()) heightPt += lineH;
      if (edu.details.trim()) heightPt += estimateWrappedLines(edu.details, charsPerLine) * lineH;
    }
  }

  // Skills
  const validSkills = data.skills.filter((s: SkillGroup) => s.category.trim() || s.items.trim());
  if (validSkills.length > 0) {
    heightPt += sectionGap + clampedFontSize * 1.45;
    for (const sk of validSkills) {
      const combined = sk.category.trim() ? `${sk.category}: ${sk.items}` : sk.items;
      heightPt += estimateWrappedLines(combined, charsPerLine) * lineH + 1.5;
    }
  }

  // Projects
  const validProjects = data.projects.filter(
    (p: ProjectItem) => p.name.trim() || p.bullets.some((b: string) => b.trim().length > 0),
  );
  if (validProjects.length > 0) {
    heightPt += sectionGap + clampedFontSize * 1.45;
    for (let i = 0; i < validProjects.length; i += 1) {
      const proj = validProjects[i];
      if (i > 0) heightPt += 6;
      heightPt += lineH * 1.05;
      for (const b of proj.bullets) {
        if (b.trim()) {
          heightPt += estimateWrappedLines(b, bulletCharsPerLine) * lineH + 1.5;
        }
      }
    }
  }

  const estimatedContentHeightPt = Math.round(heightPt);
  const estimatedPages = Math.max(1, Math.ceil(heightPt / Math.max(1, printableHeightPt)));

  return {
    wordCount,
    experienceBulletCount,
    projectBulletCount,
    totalBulletCount,
    quantifiedBulletCount,
    quantifiedRatio,
    avgBulletWords,
    strongVerbCount,
    uniqueLeadingVerbCount,
    hasNonWinAnsi: nonWinAnsi,
    passedChecks,
    totalChecks: checks.length,
    estimatedPages,
    estimatedContentHeightPt,
    printableHeightPt: Math.round(printableHeightPt),
    checks,
  };
}

export function resumeToMarkdown(data: ResumeData): string {
  const lines: string[] = [];
  const name = data.contact.fullName.trim() || 'Your Name';
  lines.push(`# ${name}`);
  if (data.contact.headline.trim()) {
    lines.push(data.contact.headline.trim());
  }
  const contactLine = formatContactParts(data.contact).join(' | ');
  if (contactLine) {
    lines.push(contactLine);
  }

  if (data.summary.trim()) {
    lines.push('', '## Summary', data.summary.trim());
  }

  const validExp = data.experience.filter(
    (e: ExperienceItem) =>
      e.role.trim() || e.company.trim() || e.bullets.some((b: string) => b.trim().length > 0),
  );
  if (validExp.length > 0) {
    lines.push('', '## Experience');
    for (const exp of validExp) {
      const headingParts: string[] = [exp.role.trim(), exp.company.trim()].filter(
        (s: string) => s.length > 0,
      );
      lines.push('', `### ${headingParts.join(' | ') || 'Role'}`);
      const metaParts: string[] = [exp.location.trim(), exp.dateRange.trim()].filter(
        (s: string) => s.length > 0,
      );
      if (metaParts.length > 0) {
        lines.push(metaParts.join(' | '));
      }
      for (const bullet of exp.bullets) {
        const clean = bullet.trim();
        if (clean) lines.push(`- ${clean}`);
      }
    }
  }

  const validEdu = data.education.filter((e: EducationItem) => e.degree.trim() || e.school.trim());
  if (validEdu.length > 0) {
    lines.push('', '## Education');
    for (const edu of validEdu) {
      const headingParts: string[] = [edu.degree.trim(), edu.school.trim()].filter(
        (s: string) => s.length > 0,
      );
      lines.push('', `### ${headingParts.join(' | ') || 'Degree'}`);
      const metaParts: string[] = [edu.location.trim(), edu.dateRange.trim()].filter(
        (s: string) => s.length > 0,
      );
      if (metaParts.length > 0) {
        lines.push(metaParts.join(' | '));
      }
      if (edu.details.trim()) {
        lines.push(edu.details.trim());
      }
    }
  }

  const validSkills = data.skills.filter((s: SkillGroup) => s.category.trim() || s.items.trim());
  if (validSkills.length > 0) {
    lines.push('', '## Skills');
    for (const sk of validSkills) {
      const cat = sk.category.trim();
      const items = sk.items.trim();
      if (cat && items) {
        lines.push(`- **${cat}:** ${items}`);
      } else {
        lines.push(`- ${cat || items}`);
      }
    }
  }

  const validProjects = data.projects.filter(
    (p: ProjectItem) => p.name.trim() || p.bullets.some((b: string) => b.trim().length > 0),
  );
  if (validProjects.length > 0) {
    lines.push('', '## Projects');
    for (const proj of validProjects) {
      const headingParts: string[] = [proj.name.trim(), proj.link.trim()].filter(
        (s: string) => s.length > 0,
      );
      lines.push('', `### ${headingParts.join(' | ') || 'Project'}`);
      if (proj.dateRange.trim()) {
        lines.push(proj.dateRange.trim());
      }
      for (const bullet of proj.bullets) {
        const clean = bullet.trim();
        if (clean) lines.push(`- ${clean}`);
      }
    }
  }

  return lines.join('\n').trim() + '\n';
}

type SectionKey = 'header' | 'summary' | 'experience' | 'education' | 'skills' | 'projects';

function classifySection(heading: string): SectionKey | null {
  const norm = heading.trim().toLowerCase();
  if (/^(summary|profile|objective|about|tóm tắt|giới thiệu)/.test(norm)) return 'summary';
  if (/^(experience|work experience|employment|career|kinh nghiệm)/.test(norm)) return 'experience';
  if (/^(education|academic|học vấn)/.test(norm)) return 'education';
  if (/^(skills|technical skills|core competencies|kỹ năng)/.test(norm)) return 'skills';
  if (/^(projects|selected projects|open source|dự án)/.test(norm)) return 'projects';
  return null;
}

function splitTitlePair(raw: string): [string, string] {
  const cleaned = raw.trim();
  const pipeIdx = cleaned.indexOf('|');
  if (pipeIdx !== -1) {
    return [cleaned.slice(0, pipeIdx).trim(), cleaned.slice(pipeIdx + 1).trim()];
  }
  const emDashIdx = cleaned.indexOf(' — ');
  if (emDashIdx !== -1) {
    return [cleaned.slice(0, emDashIdx).trim(), cleaned.slice(emDashIdx + 3).trim()];
  }
  const atMatch = /^(.+?)\s+at\s+(.+)$/i.exec(cleaned);
  if (atMatch) {
    return [atMatch[1].trim(), atMatch[2].trim()];
  }
  return [cleaned, ''];
}

function looksLikeDateRange(text: string): boolean {
  return /\b(19|20)\d{2}\b/.test(text) || /\b(present|current|now|hiện tại)\b/i.test(text);
}

function parseContactLine(line: string, contact: ResumeContact): void {
  const parts = line
    .split('|')
    .map((p: string) => p.trim())
    .filter((p: string) => p.length > 0);
  for (const part of parts) {
    if (!contact.email && EMAIL_PATTERN.test(part)) {
      contact.email = part;
    } else if (!contact.linkedin && /linkedin\.com/i.test(part)) {
      contact.linkedin = part;
    } else if (!contact.phone && /^\+?[\d\s().-]{7,}$/.test(part)) {
      contact.phone = part;
    } else if (!contact.website && (/\.[a-z]{2,}(\/|$)/i.test(part) || /^https?:\/\//i.test(part))) {
      contact.website = part;
    } else if (!contact.location) {
      contact.location = part;
    }
  }
}

function stripBulletPrefix(line: string): string | null {
  const match = /^[-*•]\s+(.*)$/.exec(line);
  return match ? match[1].trim() : null;
}

export function markdownToResume(markdown: string): MarkdownParseResult {
  if (markdown.length > MAX_MARKDOWN_LENGTH) {
    return { ok: false, error: 'markdownTooLong' };
  }

  const data: ResumeData = {
    contact: {
      fullName: '',
      headline: '',
      location: '',
      email: '',
      phone: '',
      website: '',
      linkedin: '',
    },
    summary: '',
    experience: [],
    education: [],
    skills: [],
    projects: [],
  };

  let section: SectionKey = 'header';
  const summaryLines: string[] = [];
  let currentExp: ExperienceItem | null = null;
  let currentEdu: EducationItem | null = null;
  let currentProj: ProjectItem | null = null;
  let expCounter = 1;
  let eduCounter = 1;
  let skCounter = 1;
  let projCounter = 1;

  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith('## ')) {
      const matched = classifySection(line.slice(3));
      if (matched) {
        section = matched;
        currentExp = null;
        currentEdu = null;
        currentProj = null;
      }
      continue;
    }

    if (line.startsWith('# ') && section === 'header') {
      data.contact.fullName = line.slice(2).trim();
      continue;
    }

    if (section === 'header') {
      if (!data.contact.fullName) {
        data.contact.fullName = line;
      } else if (line.includes('|') || EMAIL_PATTERN.test(line)) {
        parseContactLine(line, data.contact);
      } else if (!data.contact.headline) {
        data.contact.headline = line;
      } else {
        parseContactLine(line, data.contact);
      }
      continue;
    }

    if (section === 'summary') {
      summaryLines.push(line);
      continue;
    }

    if (section === 'experience') {
      if (line.startsWith('### ')) {
        const [role, company] = splitTitlePair(line.slice(4));
        currentExp = {
          id: `exp-${expCounter}`,
          role,
          company,
          location: '',
          dateRange: '',
          bullets: [],
        };
        expCounter += 1;
        data.experience.push(currentExp);
        continue;
      }
      const bullet = stripBulletPrefix(line);
      if (bullet !== null) {
        if (!currentExp) {
          currentExp = {
            id: `exp-${expCounter}`,
            role: '',
            company: '',
            location: '',
            dateRange: '',
            bullets: [],
          };
          expCounter += 1;
          data.experience.push(currentExp);
        }
        currentExp.bullets.push(bullet);
        continue;
      }
      if (currentExp && currentExp.bullets.length === 0 && !currentExp.dateRange) {
        if (line.includes('|')) {
          const [loc, dates] = splitTitlePair(line);
          currentExp.location = loc;
          currentExp.dateRange = dates;
        } else if (looksLikeDateRange(line)) {
          currentExp.dateRange = line;
        } else {
          currentExp.location = line;
        }
      }
      continue;
    }

    if (section === 'education') {
      if (line.startsWith('### ')) {
        const [degree, school] = splitTitlePair(line.slice(4));
        currentEdu = {
          id: `edu-${eduCounter}`,
          degree,
          school,
          location: '',
          dateRange: '',
          details: '',
        };
        eduCounter += 1;
        data.education.push(currentEdu);
        continue;
      }
      if (!currentEdu) {
        currentEdu = {
          id: `edu-${eduCounter}`,
          degree: line,
          school: '',
          location: '',
          dateRange: '',
          details: '',
        };
        eduCounter += 1;
        data.education.push(currentEdu);
        continue;
      }
      if (!currentEdu.dateRange && !currentEdu.location && line.includes('|') && looksLikeDateRange(line)) {
        const [loc, dates] = splitTitlePair(line);
        currentEdu.location = loc;
        currentEdu.dateRange = dates;
      } else if (!currentEdu.dateRange && looksLikeDateRange(line) && !/gpa/i.test(line)) {
        currentEdu.dateRange = line;
      } else {
        const cleaned = stripBulletPrefix(line) ?? line;
        currentEdu.details = currentEdu.details ? `${currentEdu.details} | ${cleaned}` : cleaned;
      }
      continue;
    }

    if (section === 'skills') {
      const text = stripBulletPrefix(line) ?? line;
      const boldMatch = /^\*\*(.+?):?\*\*:?\s*(.*)$/.exec(text);
      if (boldMatch) {
        data.skills.push({
          id: `sk-${skCounter}`,
          category: boldMatch[1].replace(/:$/, '').trim(),
          items: boldMatch[2].trim(),
        });
        skCounter += 1;
        continue;
      }
      const colonIdx = text.indexOf(':');
      if (colonIdx !== -1) {
        data.skills.push({
          id: `sk-${skCounter}`,
          category: text.slice(0, colonIdx).trim(),
          items: text.slice(colonIdx + 1).trim(),
        });
        skCounter += 1;
        continue;
      }
      data.skills.push({
        id: `sk-${skCounter}`,
        category: '',
        items: text,
      });
      skCounter += 1;
      continue;
    }

    if (section === 'projects') {
      if (line.startsWith('### ')) {
        const [name, link] = splitTitlePair(line.slice(4));
        currentProj = {
          id: `proj-${projCounter}`,
          name,
          link,
          dateRange: '',
          bullets: [],
        };
        projCounter += 1;
        data.projects.push(currentProj);
        continue;
      }
      const bullet = stripBulletPrefix(line);
      if (bullet !== null) {
        if (!currentProj) {
          currentProj = {
            id: `proj-${projCounter}`,
            name: '',
            link: '',
            dateRange: '',
            bullets: [],
          };
          projCounter += 1;
          data.projects.push(currentProj);
        }
        currentProj.bullets.push(bullet);
        continue;
      }
      if (currentProj && !currentProj.dateRange && currentProj.bullets.length === 0) {
        currentProj.dateRange = line;
      }
    }
  }

  data.summary = summaryLines.join(' ').trim();
  return { ok: true, value: data };
}

export function resumeToPlainText(data: ResumeData, labels: PlainTextLabels): string {
  const lines: string[] = [];
  if (data.contact.fullName.trim()) {
    lines.push(data.contact.fullName.trim());
  }
  if (data.contact.headline.trim()) {
    lines.push(data.contact.headline.trim());
  }
  const contactLine = formatContactParts(data.contact).join(' | ');
  if (contactLine) {
    lines.push(contactLine);
  }

  if (data.summary.trim()) {
    lines.push('', labels.summary.toUpperCase(), data.summary.trim());
  }

  const validExp = data.experience.filter(
    (e: ExperienceItem) =>
      e.role.trim() || e.company.trim() || e.bullets.some((b: string) => b.trim().length > 0),
  );
  if (validExp.length > 0) {
    lines.push('', labels.experience.toUpperCase());
    for (const exp of validExp) {
      const header = [exp.role.trim(), exp.dateRange.trim()]
        .filter((s: string) => s.length > 0)
        .join('  |  ');
      if (header) lines.push(header);
      const sub = [exp.company.trim(), exp.location.trim()]
        .filter((s: string) => s.length > 0)
        .join(', ');
      if (sub) lines.push(sub);
      for (const b of exp.bullets) {
        if (b.trim()) lines.push(`- ${b.trim()}`);
      }
      lines.push('');
    }
  }

  const validEdu = data.education.filter((e: EducationItem) => e.degree.trim() || e.school.trim());
  if (validEdu.length > 0) {
    lines.push(labels.education.toUpperCase());
    for (const edu of validEdu) {
      const header = [edu.degree.trim(), edu.dateRange.trim()]
        .filter((s: string) => s.length > 0)
        .join('  |  ');
      if (header) lines.push(header);
      const sub = [edu.school.trim(), edu.location.trim()]
        .filter((s: string) => s.length > 0)
        .join(', ');
      if (sub) lines.push(sub);
      if (edu.details.trim()) lines.push(edu.details.trim());
      lines.push('');
    }
  }

  const validSkills = data.skills.filter((s: SkillGroup) => s.category.trim() || s.items.trim());
  if (validSkills.length > 0) {
    lines.push(labels.skills.toUpperCase());
    for (const sk of validSkills) {
      if (sk.category.trim() && sk.items.trim()) {
        lines.push(`${sk.category.trim()}: ${sk.items.trim()}`);
      } else {
        lines.push(sk.category.trim() || sk.items.trim());
      }
    }
    lines.push('');
  }

  const validProjects = data.projects.filter(
    (p: ProjectItem) => p.name.trim() || p.bullets.some((b: string) => b.trim().length > 0),
  );
  if (validProjects.length > 0) {
    lines.push(labels.projects.toUpperCase());
    for (const proj of validProjects) {
      const header = [proj.name.trim(), proj.link.trim(), proj.dateRange.trim()]
        .filter((s: string) => s.length > 0)
        .join('  |  ');
      if (header) lines.push(header);
      for (const b of proj.bullets) {
        if (b.trim()) lines.push(`- ${b.trim()}`);
      }
      lines.push('');
    }
  }

  return lines.join('\n').trim() + '\n';
}

export function buildResumeFilename(
  fullName: string,
  ext: 'pdf' | 'md' | 'json',
): string {
  const safeSlug = fullName
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${safeSlug || 'resume'}-resume.${ext}`;
}

export function serializeResumeDraft(doc: ResumeDocument): string {
  return JSON.stringify(
    {
      app: DRAFT_SCHEMA_APP,
      version: DRAFT_SCHEMA_VERSION,
      resume: doc,
    },
    null,
    2,
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item: unknown) => typeof item === 'string');
}

export function parseResumeDraft(raw: string): ResumeDraftResult {
  if (new TextEncoder().encode(raw).length > MAX_DRAFT_BYTES) {
    return { ok: false, error: 'draftTooLarge' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'invalidJson' };
  }
  if (!isRecord(parsed) || parsed.app !== DRAFT_SCHEMA_APP) {
    return { ok: false, error: 'invalidSchema' };
  }
  if (parsed.version !== DRAFT_SCHEMA_VERSION) {
    return { ok: false, error: 'unsupportedVersion' };
  }
  const r = parsed.resume;
  if (!isRecord(r) || !isRecord(r.style) || !isRecord(r.data)) {
    return { ok: false, error: 'invalidResumeData' };
  }
  const s = r.style;
  const d = r.data;
  if (
    typeof s.fontFamily !== 'string' ||
    typeof s.fontSizePt !== 'number' ||
    typeof s.marginIn !== 'number' ||
    typeof s.paperSize !== 'string' ||
    typeof s.accentColor !== 'string'
  ) {
    return { ok: false, error: 'invalidResumeData' };
  }
  if (!isRecord(d.contact) || typeof d.summary !== 'string') {
    return { ok: false, error: 'invalidResumeData' };
  }
  const c = d.contact;
  if (
    typeof c.fullName !== 'string' ||
    typeof c.headline !== 'string' ||
    typeof c.location !== 'string' ||
    typeof c.email !== 'string' ||
    typeof c.phone !== 'string' ||
    typeof c.website !== 'string' ||
    typeof c.linkedin !== 'string'
  ) {
    return { ok: false, error: 'invalidResumeData' };
  }
  if (
    !Array.isArray(d.experience) ||
    !Array.isArray(d.education) ||
    !Array.isArray(d.skills) ||
    !Array.isArray(d.projects)
  ) {
    return { ok: false, error: 'invalidResumeData' };
  }

  const experience: ExperienceItem[] = [];
  for (const item of d.experience) {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      typeof item.role !== 'string' ||
      typeof item.company !== 'string' ||
      typeof item.location !== 'string' ||
      typeof item.dateRange !== 'string' ||
      !isStringArray(item.bullets)
    ) {
      return { ok: false, error: 'invalidResumeData' };
    }
    experience.push({
      id: item.id,
      role: item.role,
      company: item.company,
      location: item.location,
      dateRange: item.dateRange,
      bullets: item.bullets,
    });
  }

  const education: EducationItem[] = [];
  for (const item of d.education) {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      typeof item.degree !== 'string' ||
      typeof item.school !== 'string' ||
      typeof item.location !== 'string' ||
      typeof item.dateRange !== 'string' ||
      typeof item.details !== 'string'
    ) {
      return { ok: false, error: 'invalidResumeData' };
    }
    education.push({
      id: item.id,
      degree: item.degree,
      school: item.school,
      location: item.location,
      dateRange: item.dateRange,
      details: item.details,
    });
  }

  const skills: SkillGroup[] = [];
  for (const item of d.skills) {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      typeof item.category !== 'string' ||
      typeof item.items !== 'string'
    ) {
      return { ok: false, error: 'invalidResumeData' };
    }
    skills.push({
      id: item.id,
      category: item.category,
      items: item.items,
    });
  }

  const projects: ProjectItem[] = [];
  for (const item of d.projects) {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      typeof item.name !== 'string' ||
      typeof item.link !== 'string' ||
      typeof item.dateRange !== 'string' ||
      !isStringArray(item.bullets)
    ) {
      return { ok: false, error: 'invalidResumeData' };
    }
    projects.push({
      id: item.id,
      name: item.name,
      link: item.link,
      dateRange: item.dateRange,
      bullets: item.bullets,
    });
  }

  const doc: ResumeDocument = {
    style: {
      fontFamily: s.fontFamily as FontFamily,
      fontSizePt: s.fontSizePt,
      marginIn: s.marginIn,
      paperSize: s.paperSize as PaperSizeId,
      accentColor: s.accentColor,
    },
    data: {
      contact: {
        fullName: c.fullName,
        headline: c.headline,
        location: c.location,
        email: c.email,
        phone: c.phone,
        website: c.website,
        linkedin: c.linkedin,
      },
      summary: d.summary,
      experience,
      education,
      skills,
      projects,
    },
  };

  const validated = validateResumeDocument(doc);
  if (!validated.ok) {
    return { ok: false, error: 'invalidResumeData' };
  }
  return { ok: true, value: doc };
}
