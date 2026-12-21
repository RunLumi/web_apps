export const TEMPLATE_IDS = [
  'modern_sans',
  'classic_serif',
  'executive_split',
  'startup_brief',
] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export const PAPER_SIZE_IDS = ['letter', 'a4'] as const;
export type PaperSizeId = (typeof PAPER_SIZE_IDS)[number];

export const ACCENT_COLOR_IDS = [
  'slate',
  'navy',
  'forest',
  'burgundy',
  'charcoal',
] as const;
export type AccentColorId = (typeof ACCENT_COLOR_IDS)[number];

export const SAMPLE_IDS = [
  'frontend_engineer',
  'product_designer',
  'operations_manager',
] as const;
export type SampleId = (typeof SAMPLE_IDS)[number];

export const SIGNATURE_MODES = ['typed', 'drawn'] as const;
export type SignatureMode = (typeof SIGNATURE_MODES)[number];

export const FONT_SIZE_MIN = 9;
export const FONT_SIZE_MAX = 12;
export const FONT_SIZE_STEP = 0.5;
export const FONT_SIZE_DEFAULT = 10;

export const MAX_SHORT_LENGTH = 120;
export const MAX_ADDRESS_LENGTH = 200;
export const MAX_PARAGRAPH_LENGTH = 1400;
export const MAX_BULLET_LENGTH = 280;
export const MAX_BULLETS = 5;
export const MAX_JD_LENGTH = 12000;

export const IDEAL_WORD_MIN = 250;
export const IDEAL_WORD_MAX = 400;
export const SLIGHTLY_LONG_WORD_MAX = 475;
export const READING_WPM = 225;

export interface PaperSpec {
  widthPt: number;
  heightPt: number;
  aspectCss: string;
}

export const PAPER_SPECS: Record<PaperSizeId, PaperSpec> = {
  letter: { widthPt: 612, heightPt: 792, aspectCss: '8.5 / 11' },
  a4: { widthPt: 595.28, heightPt: 841.89, aspectCss: '210 / 297' },
};

export interface AccentPalette {
  hex: string;
  tintHex: string;
  rgb: readonly [number, number, number];
  tintRgb: readonly [number, number, number];
}

export const ACCENT_PALETTES: Record<AccentColorId, AccentPalette> = {
  slate: {
    hex: '#334155',
    tintHex: '#f1f5f9',
    rgb: [0.2, 0.255, 0.333],
    tintRgb: [0.945, 0.961, 0.976],
  },
  navy: {
    hex: '#1e3a5f',
    tintHex: '#eff4f9',
    rgb: [0.118, 0.227, 0.373],
    tintRgb: [0.937, 0.957, 0.976],
  },
  forest: {
    hex: '#1f4e3d',
    tintHex: '#eff6f3',
    rgb: [0.122, 0.306, 0.239],
    tintRgb: [0.937, 0.965, 0.953],
  },
  burgundy: {
    hex: '#6b2737',
    tintHex: '#f8f1f3',
    rgb: [0.42, 0.153, 0.216],
    tintRgb: [0.973, 0.945, 0.953],
  },
  charcoal: {
    hex: '#22252a',
    tintHex: '#f4f4f5',
    rgb: [0.133, 0.145, 0.165],
    tintRgb: [0.957, 0.957, 0.961],
  },
};

export interface CoverLetterForm {
  templateId: TemplateId;
  paperSize: PaperSizeId;
  accentId: AccentColorId;
  fontSizePt: number;
  showSubjectLine: boolean;
  showBullets: boolean;
  signatureMode: SignatureMode;
  senderName: string;
  senderHeadline: string;
  senderEmail: string;
  senderPhone: string;
  senderLocation: string;
  senderLink: string;
  letterDate: string;
  recipientName: string;
  recipientTitle: string;
  companyName: string;
  companyAddress: string;
  subjectLine: string;
  salutation: string;
  openingParagraph: string;
  middleParagraph: string;
  bullets: string[];
  closingParagraph: string;
  signOff: string;
  jobDescription: string;
}

export type ValidationCode =
  | 'sender_name_required'
  | 'sender_email_invalid'
  | 'letter_date_invalid'
  | 'company_name_required'
  | 'body_required'
  | 'font_size_out_of_range'
  | 'recipient_name_recommended'
  | 'word_count_short'
  | 'word_count_long'
  | 'one_page_overflow'
  | 'cliche_opener_detected';

export interface ValidationIssue {
  code: ValidationCode;
  severity: 'error' | 'warning';
}

export type WordRangeStatus = 'too_short' | 'ideal' | 'slightly_long' | 'too_long';

export interface LetterAnalysis {
  wordCount: number;
  characterCount: number;
  readingTimeSeconds: number;
  paragraphCount: number;
  sentenceCount: number;
  avgWordsPerSentence: number;
  wordRangeStatus: WordRangeStatus;
  estimatedHeightPt: number;
  availableHeightPt: number;
  estimatedFillFraction: number;
  fitsOnePage: boolean;
  estimatedPages: number;
  overflowLines: number;
  clicheMatches: string[];
}

export interface KeywordMatchItem {
  term: string;
  countInJd: number;
  countInLetter: number;
}

export interface KeywordMatchResult {
  totalKeywords: number;
  matched: KeywordMatchItem[];
  missing: KeywordMatchItem[];
  matchFraction: number;
}

const CLICHE_PHRASES: readonly string[] = [
  'i am writing to express my keen interest',
  'i am writing to express my strong interest',
  'to whom it may concern',
  'i believe i would be a great fit',
  'i am a passionate self-starter',
  'think outside the box',
  'hit the ground running',
  'please find attached my resume',
];

const STOP_WORDS: ReadonlySet<string> = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'because', 'been', 'being', 'both', 'but', 'by',
  'can', 'could', 'did', 'do', 'does', 'doing', 'done', 'during', 'each', 'either', 'for',
  'from', 'further', 'had', 'has', 'have', 'having', 'he', 'her', 'here', 'hers', 'herself',
  'him', 'himself', 'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'itself', 'just',
  'may', 'me', 'might', 'more', 'most', 'must', 'my', 'myself', 'no', 'nor', 'not', 'now', 'of',
  'off', 'on', 'once', 'only', 'or', 'other', 'our', 'ours', 'ourselves', 'out', 'over', 'own',
  'same', 'she', 'should', 'so', 'some', 'such', 'than', 'that', 'the', 'their', 'theirs',
  'them', 'themselves', 'then', 'there', 'these', 'they', 'this', 'those', 'through', 'to',
  'too', 'under', 'until', 'up', 'very', 'was', 'we', 'were', 'what', 'when', 'where', 'which',
  'while', 'who', 'whom', 'why', 'will', 'with', 'would', 'you', 'your', 'yours', 'yourself',
  // Common job-posting filler
  'about', 'ability', 'across', 'also', 'always', 'apply', 'around', 'based', 'benefits',
  'best', 'better', 'bonus', 'build', 'building', 'candidate', 'candidates', 'care', 'career',
  'close', 'closely', 'comfortable', 'company', 'competitive', 'compensation', 'contribute',
  'core', 'create', 'creating', 'culture', 'day', 'deep', 'deliver', 'demonstrated', 'depend',
  'description', 'develop', 'developing', 'different', 'direct', 'diverse', 'drive', 'driving',
  'education', 'employer', 'ensure', 'environment', 'equal', 'especially', 'etc', 'even',
  'every', 'excellent', 'exciting', 'existing', 'experience', 'experienced', 'fast', 'field',
  'first', 'focus', 'focused', 'following', 'full', 'get', 'give', 'global', 'goals', 'good',
  'great', 'grow', 'growing', 'growth', 'hands', 'help', 'high', 'highly', 'hiring', 'home',
  'hybrid', 'ideal', 'impact', 'improve', 'include', 'includes', 'including', 'individuals',
  'industry', 'internal', 'job', 'join', 'keep', 'key', 'knowledge', 'large', 'lead', 'leading',
  'learn', 'learning', 'level', 'like', 'location', 'long', 'looking', 'make', 'making', 'many',
  'mission', 'month', 'months', 'motivated', 'multiple', 'need', 'needs', 'new', 'next', 'nice',
  'number', 'offer', 'office', 'one', 'open', 'opportunity', 'opportunities', 'organization',
  'paced', 'paid', 'part', 'partner', 'passionate', 'people', 'per', 'plus', 'position',
  'preferred', 'problem', 'problems', 'proficient', 'proven', 'provide', 'qualifications',
  'quality', 'range', 'real', 'related', 'remote', 'report', 'reports', 'required',
  'requirements', 'responsibilities', 'responsible', 'results', 'role', 'salary', 'scale',
  'seeking', 'self', 'senior', 'set', 'shape', 'share', 'similar', 'skill', 'skills', 'small',
  'solid', 'solution', 'solutions', 'someone', 'strong', 'success', 'successful', 'support',
  'take', 'team', 'teams', 'technical', 'term', 'things', 'think', 'thrive', 'time', 'together',
  'top', 'track', 'translate', 'truly', 'two', 'understanding', 'use', 'using', 'value',
  'values', 'variety', 'vision', 'want', 'way', 'ways', 'well', 'within', 'without', 'work',
  'working', 'world', 'written', 'year', 'years', 'verbal', 'communication', 'detail',
  'oriented', 'collaborate', 'collaborating', 'collaboration', 'cross', 'functional',
]);

export function formatTemplate(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

export function isValidIsoDate(value: string): boolean {
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function isValidEmail(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.length > MAX_SHORT_LENGTH) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function splitReadingTime(seconds: number): { minutes: number; seconds: number } {
  const safe = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(safe / 60);
  return { minutes, seconds: safe - minutes * 60 };
}

export function createEmptyForm(): CoverLetterForm {
  return {
    templateId: 'modern_sans',
    paperSize: 'letter',
    accentId: 'navy',
    fontSizePt: FONT_SIZE_DEFAULT,
    showSubjectLine: true,
    showBullets: true,
    signatureMode: 'typed',
    senderName: '',
    senderHeadline: '',
    senderEmail: '',
    senderPhone: '',
    senderLocation: '',
    senderLink: '',
    letterDate: '2026-10-15',
    recipientName: '',
    recipientTitle: '',
    companyName: '',
    companyAddress: '',
    subjectLine: '',
    salutation: 'Dear Hiring Manager,',
    openingParagraph: '',
    middleParagraph: '',
    bullets: ['', '', ''],
    closingParagraph: '',
    signOff: 'Sincerely,',
    jobDescription: '',
  };
}

export function createSampleForm(sampleId: SampleId): CoverLetterForm {
  switch (sampleId) {
    case 'frontend_engineer':
      return {
        templateId: 'modern_sans',
        paperSize: 'letter',
        accentId: 'navy',
        fontSizePt: 10,
        showSubjectLine: true,
        showBullets: true,
        signatureMode: 'typed',
        senderName: 'Maya Chen',
        senderHeadline: 'Senior Frontend Engineer',
        senderEmail: 'maya.chen@example.com',
        senderPhone: '+1 (415) 555-0194',
        senderLocation: 'Seattle, WA',
        senderLink: 'github.com/mayachen-dev',
        letterDate: '2026-10-15',
        recipientName: 'Daniel Park',
        recipientTitle: 'Director of Engineering',
        companyName: 'Northstar Cloud',
        companyAddress: '410 Terry Ave N, Suite 300, Seattle, WA 98109',
        subjectLine: 'Application for Senior Frontend Engineer (Analytics Workspace)',
        salutation: 'Hi Daniel,',
        openingParagraph:
          'When Northstar published its engineering write-up on replacing polling dashboards with incremental streaming updates, it echoed the exact problem I have spent the past three years solving. Slow, crowded data interfaces quietly burn analyst trust, and making them feel immediate without breaking keyboard accessibility is the kind of craft I enjoy most. Seeing your team prioritize predictable rendering budgets alongside clear design made this opening stand out immediately.',
        middleParagraph:
          'As lead frontend engineer at Brightgrid, I own our TypeScript and React analytics workspace used daily by 18,000 operations teams. Partnering closely with product designers, backend architects, and QA engineers, I turned a sluggish multi-tab reporting tool into our fastest and most reliable surface. A few highlights from the past year:',
        bullets: [
          'Cut p75 Largest Contentful Paint from 3.4s to 1.3s by splitting route bundles, memoizing virtualized tables, and replacing blocking chart libraries with lightweight canvas rendering for dense live time-series views.',
          'Migrated 42 legacy JavaScript views to strict TypeScript and GraphQL codegen while cutting client-side runtime exceptions by 64% across production traffic and reducing onboarding friction for new engineers.',
          'Shipped a WCAG AA keyboard-first filter and CSV export system adopted across four squads, backed by automated Playwright regression tests inside CI/CD.',
        ],
        closingParagraph:
          'Northstar is tackling the next layer of real-time observability, and my background balancing rendering performance, reusable design systems, and pragmatic frontend architecture maps directly to your roadmap. I also mentor mid-level engineers on profiling memory leaks, writing honest design docs, and keeping component APIs simple. I would welcome a 25-minute conversation to walk through how I approached streaming table state and bundle budgets at Brightgrid.',
        signOff: 'Best regards,',
        jobDescription:
          'We are hiring a Senior Frontend Engineer to lead our real-time Analytics Workspace. Required skills: TypeScript, React, GraphQL, performance optimization, web accessibility (WCAG), virtualized tables, automated testing (Playwright or Cypress), CI/CD, and design systems. Experience with streaming data, Next.js, or data visualization is a strong plus.',
      };

    case 'product_designer':
      return {
        templateId: 'executive_split',
        paperSize: 'letter',
        accentId: 'forest',
        fontSizePt: 10,
        showSubjectLine: true,
        showBullets: true,
        signatureMode: 'typed',
        senderName: 'David Okafor',
        senderHeadline: 'Lead Product Designer',
        senderEmail: 'david.okafor@example.com',
        senderPhone: '+1 (646) 555-0138',
        senderLocation: 'Brooklyn, NY',
        senderLink: 'davidokafor.design',
        letterDate: '2026-10-15',
        recipientName: 'Claire Bennett',
        recipientTitle: 'VP of Product',
        companyName: 'Harbor Health',
        companyAddress: '115 Broadway, Floor 12, New York, NY 10006',
        subjectLine: 'Lead Product Designer — Patient Scheduling & Care Team Tools',
        salutation: 'Dear Claire,',
        openingParagraph:
          'Patients rarely abandon medical software because it lacks features; they abandon it because a two-minute scheduling task asks five confusing questions in a row. Harbor Health caught my attention because your recent mobile check-in overhaul stripped away friction instead of adding another dashboard. That restraint is difficult to defend inside regulated healthcare, and it reflects the exact design culture I want to help lead every week.',
        middleParagraph:
          'Over the past six years designing healthcare and B2B workflow software—most recently guiding a squad of three product designers at Meridian Care—I have paired rapid patient research with disciplined systems execution across web and iOS. Three outcomes illustrate how I work:',
        bullets: [
          'Redesigned outpatient intake and rescheduling flows across web and iOS, cutting average completion time by 41% and lowering front-desk rework calls by 27% within two quarters of rollout.',
          'Built a multi-brand Figma design system and token pipeline mapped directly to React components, cutting UI QA defects per sprint in half while speeding up weekly prototyping reviews.',
          'Facilitated 28 moderated usability sessions with nurses, schedulers, and first-time patients to catch WCAG accessibility barriers and copy confusion long before engineering handoff.',
        ],
        closingParagraph:
          'I do my best work in teams where designers sit side by side with clinicians, product managers, and frontend engineers from early discovery through post-launch metrics. I also care deeply about running calm, constructive critiques and helping junior designers build sharper product judgment over time. Thank you for reviewing my application—I look forward to sharing selected case studies and discussing Harbor Health priorities for the year ahead.',
        signOff: 'Warm regards,',
        jobDescription:
          'Harbor Health seeks a Lead Product Designer for Patient Scheduling. Must have strong Figma, design systems, prototyping, user research, usability testing, WCAG accessibility, iOS and web UX, healthcare or regulated B2B SaaS experience, and close partnership with engineering.',
      };

    case 'operations_manager':
      return {
        templateId: 'classic_serif',
        paperSize: 'a4',
        accentId: 'burgundy',
        fontSizePt: 10,
        showSubjectLine: true,
        showBullets: true,
        signatureMode: 'typed',
        senderName: 'Hannah Lindqvist',
        senderHeadline: 'Operations & Supply Chain Manager',
        senderEmail: 'hannah.lindqvist@example.com',
        senderPhone: '+44 20 7946 0821',
        senderLocation: 'London, UK',
        senderLink: 'linkedin.com/in/hannahlindqvist-ops',
        letterDate: '2026-10-15',
        recipientName: 'Martin Gallagher',
        recipientTitle: 'Head of Operations',
        companyName: 'Fieldwork Roasters',
        companyAddress: '18 Redchurch St, Shoreditch, London E2 7DD',
        subjectLine: 'Application for Operations Manager — Fulfillment & Wholesale',
        salutation: 'Dear Mr. Gallagher,',
        openingParagraph:
          'Scaling specialty wholesale from regional cafes to national grocery stockists exposes every quiet bottleneck in roasting schedules, packaging lead times, and regional freight. Fieldwork Roasters has kept remarkably consistent dispatch quality through that expansion without losing sight of roast freshness or customer trust. Helping steer operations through the next phase of UK retail growth is a challenge that closely matches my track record.',
        middleParagraph:
          'At Northbank Provisions, I oversee daily fulfillment, supplier negotiations, and inventory controls for 1,400 active SKUs across two distribution hubs and a team of 22 floor associates. My approach centers on turning informal warehouse habits into calm, repeatable SOPs that protect gross margin while keeping teams energized:',
        bullets: [
          'Reduced wholesale fulfillment lead time from 4.2 business days to 1.8 days by reorganizing pick-pack lanes, balancing shift staffing around peak demand, and aligning carrier collection cutoffs.',
          'Renegotiated six corrugated packaging and 3PL freight contracts, capturing £112,000 in annual savings while maintaining a 98.7% on-time, in-full delivery rate across national accounts.',
          'Raised cycle-count inventory accuracy from 91.4% to 99.2% through weekly ERP exception audits, root-cause floor reviews, and clear supervisor KPI scorecards.',
        ],
        closingParagraph:
          'I enjoy translating messy operational constraints into clear forecasting models, realistic capacity plans, and practical floor routines that shift supervisors actually want to adopt. I am equally comfortable moving between supplier cost spreadsheets in the morning and hands-on packing-line walkthroughs with team leads in the afternoon. I appreciate your consideration and would welcome the chance to meet and review Fieldwork Roasters fulfillment targets and expansion plans for next year.',
        signOff: 'Yours sincerely,',
        jobDescription:
          'Fieldwork Roasters is hiring an Operations Manager to run wholesale fulfillment and supply chain. Key responsibilities: SOP development, 3PL carrier management, inventory accuracy, ERP reporting, vendor contract negotiation, KPI dashboards, SQL or Excel modeling, cost reduction, and team supervision.',
      };
  }
}

export function getActiveBullets(form: CoverLetterForm): string[] {
  if (!form.showBullets) return [];
  return form.bullets.map((b) => b.trim()).filter(Boolean);
}

export function getBodyPlainText(form: CoverLetterForm): string {
  const parts: string[] = [];
  if (form.openingParagraph.trim()) parts.push(form.openingParagraph.trim());
  if (form.middleParagraph.trim()) parts.push(form.middleParagraph.trim());
  const bullets = getActiveBullets(form);
  if (bullets.length > 0) parts.push(bullets.join(' '));
  if (form.closingParagraph.trim()) parts.push(form.closingParagraph.trim());
  return parts.join('\n\n');
}

export function buildSenderContactItems(form: CoverLetterForm): string[] {
  return [
    form.senderLocation.trim(),
    form.senderPhone.trim(),
    form.senderEmail.trim(),
    form.senderLink.trim(),
  ].filter(Boolean);
}

export function detectCliches(text: string): string[] {
  const normalized = text.toLowerCase().replace(/\s+/g, ' ');
  return CLICHE_PHRASES.filter((phrase) => normalized.includes(phrase));
}

function estimateWrappedLines(
  text: string,
  maxWidthPt: number,
  fontSizePt: number,
  avgCharWidthFactor: number,
): number {
  const clean = text.trim();
  if (!clean) return 0;
  const maxChars = Math.max(18, Math.floor(maxWidthPt / (fontSizePt * avgCharWidthFactor)));
  let totalLines = 0;

  for (const para of clean.split(/\r?\n/)) {
    const trimmed = para.trim();
    if (!trimmed) {
      totalLines += 1;
      continue;
    }
    const words = trimmed.split(/\s+/);
    let currentLen = 0;
    let lines = 1;
    for (const word of words) {
      if (currentLen === 0) {
        if (word.length > maxChars) {
          lines += Math.floor((word.length - 1) / maxChars);
          currentLen = ((word.length - 1) % maxChars) + 1;
        } else {
          currentLen = word.length;
        }
      } else if (currentLen + 1 + word.length <= maxChars) {
        currentLen += 1 + word.length;
      } else {
        lines += 1;
        if (word.length > maxChars) {
          lines += Math.floor((word.length - 1) / maxChars);
          currentLen = ((word.length - 1) % maxChars) + 1;
        } else {
          currentLen = word.length;
        }
      }
    }
    totalLines += lines;
  }
  return totalLines;
}

export interface TemplateLayoutMetrics {
  marginX: number;
  marginTop: number;
  marginBottom: number;
  headerHeight: number;
  lineHeightFactor: number;
  paragraphGap: number;
  bulletGap: number;
  avgCharFactor: number;
  useSerif: boolean;
}

export function getTemplateLayoutMetrics(templateId: TemplateId): TemplateLayoutMetrics {
  switch (templateId) {
    case 'modern_sans':
      return {
        marginX: 50,
        marginTop: 42,
        marginBottom: 40,
        headerHeight: 68,
        lineHeightFactor: 1.38,
        paragraphGap: 9,
        bulletGap: 4.5,
        avgCharFactor: 0.48,
        useSerif: false,
      };
    case 'classic_serif':
      return {
        marginX: 52,
        marginTop: 44,
        marginBottom: 42,
        headerHeight: 74,
        lineHeightFactor: 1.36,
        paragraphGap: 9,
        bulletGap: 4.5,
        avgCharFactor: 0.44,
        useSerif: true,
      };
    case 'executive_split':
      return {
        marginX: 50,
        marginTop: 0,
        marginBottom: 40,
        headerHeight: 104,
        lineHeightFactor: 1.38,
        paragraphGap: 9,
        bulletGap: 4.5,
        avgCharFactor: 0.48,
        useSerif: false,
      };
    case 'startup_brief':
      return {
        marginX: 48,
        marginTop: 38,
        marginBottom: 38,
        headerHeight: 64,
        lineHeightFactor: 1.34,
        paragraphGap: 8,
        bulletGap: 4,
        avgCharFactor: 0.475,
        useSerif: false,
      };
  }
}

export function analyzeLetter(
  form: CoverLetterForm,
  hasDrawnSignature = false,
): LetterAnalysis {
  const bodyText = getBodyPlainText(form);
  const wordCount = countWords(bodyText);
  const characterCount = bodyText.length;
  const readingTimeSeconds = wordCount > 0 ? Math.max(1, Math.round((wordCount / READING_WPM) * 60)) : 0;

  const activeBullets = getActiveBullets(form);
  const paragraphBlocks = [
    form.openingParagraph.trim(),
    form.middleParagraph.trim(),
    form.closingParagraph.trim(),
  ].filter(Boolean);
  const paragraphCount = paragraphBlocks.length + (activeBullets.length > 0 ? 1 : 0);

  const sentenceMatches = bodyText
    .replace(/\b\d+\.\d+\b/g, '0')
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => countWords(s) >= 2);
  const sentenceCount = sentenceMatches.length;
  const avgWordsPerSentence =
    sentenceCount > 0 ? Math.round((wordCount / sentenceCount) * 10) / 10 : 0;

  let wordRangeStatus: WordRangeStatus;
  if (wordCount < IDEAL_WORD_MIN) {
    wordRangeStatus = 'too_short';
  } else if (wordCount <= IDEAL_WORD_MAX) {
    wordRangeStatus = 'ideal';
  } else if (wordCount <= SLIGHTLY_LONG_WORD_MAX) {
    wordRangeStatus = 'slightly_long';
  } else {
    wordRangeStatus = 'too_long';
  }

  // Calibrated height estimator matching pdf.ts
  const paper = PAPER_SPECS[form.paperSize];
  const m = getTemplateLayoutMetrics(form.templateId);
  const fontSize = Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, form.fontSizePt));
  const lineH = fontSize * m.lineHeightFactor;
  const contentW = paper.widthPt - m.marginX * 2;
  const availableHeightPt = paper.heightPt - m.marginTop - m.marginBottom;

  let estH = m.headerHeight;

  // Date & Recipient block
  const recipientLines = [
    form.letterDate.trim(),
    form.recipientName.trim(),
    form.recipientTitle.trim(),
    form.companyName.trim(),
    form.companyAddress.trim(),
  ].filter(Boolean).length;
  estH += Math.max(1, recipientLines) * (fontSize * 1.32) + 18;

  // Subject line
  if (form.showSubjectLine && form.subjectLine.trim()) {
    const subjLines = estimateWrappedLines(
      form.subjectLine,
      contentW,
      fontSize,
      m.avgCharFactor,
    );
    estH += subjLines * lineH + 10;
  }

  // Salutation
  if (form.salutation.trim()) {
    estH += lineH + m.paragraphGap;
  }

  // Body paragraphs
  for (const para of paragraphBlocks) {
    const lines = estimateWrappedLines(para, contentW, fontSize, m.avgCharFactor);
    estH += lines * lineH + m.paragraphGap;
  }

  // Optional bullets
  if (activeBullets.length > 0) {
    for (const b of activeBullets) {
      const bLines = estimateWrappedLines(b, contentW - 18, fontSize, m.avgCharFactor);
      estH += bLines * lineH + m.bulletGap;
    }
    estH += 6;
  }

  // Sign-off block
  estH += 10 + lineH;
  if (form.signatureMode === 'drawn' && hasDrawnSignature) {
    estH += 42;
  } else {
    estH += 18;
  }
  estH += lineH; // Printed sender name

  const estimatedFillFraction = availableHeightPt > 0 ? estH / availableHeightPt : 0;
  const fitsOnePage = estH <= availableHeightPt;
  const estimatedPages = fitsOnePage ? 1 : Math.ceil(estH / availableHeightPt);
  const overflowLines = fitsOnePage ? 0 : Math.max(1, Math.ceil((estH - availableHeightPt) / lineH));

  const clicheMatches = detectCliches(`${form.salutation} ${bodyText}`);

  return {
    wordCount,
    characterCount,
    readingTimeSeconds,
    paragraphCount,
    sentenceCount,
    avgWordsPerSentence,
    wordRangeStatus,
    estimatedHeightPt: Math.round(estH),
    availableHeightPt: Math.round(availableHeightPt),
    estimatedFillFraction,
    fitsOnePage,
    estimatedPages,
    overflowLines,
    clicheMatches,
  };
}

export function validateCoverLetter(
  form: CoverLetterForm,
  analysis?: LetterAnalysis,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const stats = analysis ?? analyzeLetter(form);

  if (!form.senderName.trim()) {
    issues.push({ code: 'sender_name_required', severity: 'error' });
  }
  if (form.senderEmail.trim() && !isValidEmail(form.senderEmail)) {
    issues.push({ code: 'sender_email_invalid', severity: 'error' });
  }
  if (form.letterDate.trim() && !isValidIsoDate(form.letterDate)) {
    issues.push({ code: 'letter_date_invalid', severity: 'error' });
  }
  if (!form.companyName.trim()) {
    issues.push({ code: 'company_name_required', severity: 'error' });
  }
  if (stats.wordCount === 0) {
    issues.push({ code: 'body_required', severity: 'error' });
  }
  if (
    !Number.isFinite(form.fontSizePt) ||
    form.fontSizePt < FONT_SIZE_MIN ||
    form.fontSizePt > FONT_SIZE_MAX
  ) {
    issues.push({ code: 'font_size_out_of_range', severity: 'error' });
  }

  // Helpful non-blocking hiring-manager warnings
  if (!form.recipientName.trim()) {
    issues.push({ code: 'recipient_name_recommended', severity: 'warning' });
  }
  if (stats.wordCount > 0 && stats.wordCount < 180) {
    issues.push({ code: 'word_count_short', severity: 'warning' });
  } else if (stats.wordCount > 430) {
    issues.push({ code: 'word_count_long', severity: 'warning' });
  }
  if (!stats.fitsOnePage) {
    issues.push({ code: 'one_page_overflow', severity: 'warning' });
  }
  if (stats.clicheMatches.length > 0) {
    issues.push({ code: 'cliche_opener_detected', severity: 'warning' });
  }

  return issues;
}

function normalizeTokenKey(token: string): string {
  return token
    .toLowerCase()
    .replace(/^[^a-z0-9+#]+|[^a-z0-9+#]+$/g, '');
}

function stemSimple(key: string): string {
  if (key.length > 5 && key.endsWith('ies')) return key.slice(0, -3) + 'y';
  if (key.length > 4 && key.endsWith('es') && !key.endsWith('ses')) return key.slice(0, -1);
  if (key.length > 4 && key.endsWith('s') && !key.endsWith('ss')) return key.slice(0, -1);
  return key;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function countTermInText(lowerText: string, key: string): number {
  const esc = escapeRegex(key);
  const re = new RegExp(`(^|[^a-z0-9])${esc}(?=$|[^a-z0-9])`, 'g');
  let matches = 0;
  while (re.exec(lowerText) !== null) {
    matches += 1;
  }
  if (matches > 0) return matches;

  // Gentle plural/singular fallback for plain alphabetic words >= 4 chars
  if (/^[a-z]{4,}$/.test(key)) {
    const stem = stemSimple(key);
    const stemEsc = escapeRegex(stem);
    const stemRe = new RegExp(`(^|[^a-z0-9])${stemEsc}(s|es|ies)?(?=$|[^a-z0-9])`, 'g');
    while (stemRe.exec(lowerText) !== null) {
      matches += 1;
    }
  }
  return matches;
}

export function extractJobKeywords(jobDescription: string, limit = 24): { term: string; count: number }[] {
  const trimmed = jobDescription.trim().slice(0, MAX_JD_LENGTH);
  if (!trimmed) return [];

  // Preserve technical tokens like CI/CD, Node.js, Next.js, A/B, C++, C#, 3PL, P&L
  const rawTokens = trimmed.match(/[A-Za-z0-9][A-Za-z0-9.+#/&\-]{0,30}[A-Za-z0-9+#]|[A-Za-z0-9+#]{2,}/g) ?? [];
  const stats = new Map<string, { term: string; count: number; bonus: number }>();

  for (const raw of rawTokens) {
    const cleanedDisplay = raw.replace(/^[-./&]+|[-./&]+$/g, '');
    const key = normalizeTokenKey(cleanedDisplay);
    if (!key || key.length < 2) continue;
    if (/^\d+$/.test(key)) continue;
    if (STOP_WORDS.has(key)) continue;
    if (key.length === 2 && !/^[A-Z0-9]{2}$/.test(cleanedDisplay) && !/[+#/]/.test(cleanedDisplay)) {
      continue;
    }

    const isTechSignal =
      /[.+#/&]/.test(cleanedDisplay) ||
      /[0-9]/.test(cleanedDisplay) ||
      /^[A-Z]{2,}$/.test(cleanedDisplay) ||
      /[a-z][A-Z]/.test(cleanedDisplay);

    const existing = stats.get(key);
    if (existing) {
      existing.count += 1;
      if (isTechSignal && !/[A-Z.+#/]/.test(existing.term)) {
        existing.term = cleanedDisplay;
      }
      if (isTechSignal) existing.bonus = Math.max(existing.bonus, 2.2);
    } else {
      stats.set(key, {
        term: cleanedDisplay,
        count: 1,
        bonus: isTechSignal ? 2.2 : 0,
      });
    }
  }

  return [...stats.entries()]
    .map(([key, info]) => ({
      key,
      term: info.term,
      count: info.count,
      score: info.count + info.bonus + (key.length >= 7 ? 0.4 : 0),
    }))
    .sort((a, b) => b.score - a.score || b.count - a.count || a.term.localeCompare(b.term))
    .slice(0, limit)
    .map(({ term, count }) => ({ term, count }));
}

export function matchJobKeywords(
  letterText: string,
  jobDescription: string,
  limit = 24,
): KeywordMatchResult {
  const keywords = extractJobKeywords(jobDescription, limit);
  if (keywords.length === 0) {
    return { totalKeywords: 0, matched: [], missing: [], matchFraction: 0 };
  }

  const lowerLetter = letterText.toLowerCase();
  const matched: KeywordMatchItem[] = [];
  const missing: KeywordMatchItem[] = [];

  for (const kw of keywords) {
    const key = normalizeTokenKey(kw.term);
    const countInLetter = countTermInText(lowerLetter, key);
    const item: KeywordMatchItem = {
      term: kw.term,
      countInJd: kw.count,
      countInLetter,
    };
    if (countInLetter > 0) {
      matched.push(item);
    } else {
      missing.push(item);
    }
  }

  return {
    totalKeywords: keywords.length,
    matched,
    missing,
    matchFraction: matched.length / keywords.length,
  };
}

export function getKeywordMatchCorpus(form: CoverLetterForm): string {
  return [
    form.senderHeadline,
    form.showSubjectLine ? form.subjectLine : '',
    form.openingParagraph,
    form.middleParagraph,
    ...getActiveBullets(form),
    form.closingParagraph,
  ]
    .filter(Boolean)
    .join('\n');
}

export function sanitizeWinAnsi(input: string): string {
  if (!input) return '';
  return input
    .replace(/\r?\n|\t/g, ' ')
    .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '-')
    .replace(/\u00A0/g, ' ')
    .replace(/\u0110/g, 'D')
    .replace(/\u0111/g, 'd')
    .replace(/\u0141/g, 'L')
    .replace(/\u0142/g, 'l')
    .replace(/\u00DF/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E\xA1-\xFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeWinAnsiMultiline(input: string): string {
  if (!input) return '';
  return input
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => sanitizeWinAnsi(line))
    .join('\n')
    .trim();
}

export function sanitizeOutputBasename(form: CoverLetterForm): string {
  const parts = ['cover-letter', form.senderName.trim(), form.companyName.trim()]
    .map((p) =>
      sanitizeWinAnsi(p)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32),
    )
    .filter(Boolean);
  return parts.length > 1 ? parts.join('-') : 'cover-letter';
}

export function buildPlainTextLetter(form: CoverLetterForm): string {
  const lines: string[] = [];

  if (form.senderName.trim()) {
    lines.push(form.senderName.trim().toUpperCase());
  }
  if (form.senderHeadline.trim()) {
    lines.push(form.senderHeadline.trim());
  }
  const contact = buildSenderContactItems(form);
  if (contact.length > 0) {
    lines.push(contact.join(' | '));
  }
  if (lines.length > 0) {
    lines.push('='.repeat(64));
    lines.push('');
  }

  if (form.letterDate.trim()) {
    lines.push(form.letterDate.trim());
    lines.push('');
  }

  const recipientBlock = [
    form.recipientName.trim(),
    form.recipientTitle.trim(),
    form.companyName.trim(),
    form.companyAddress.trim(),
  ].filter(Boolean);
  if (recipientBlock.length > 0) {
    lines.push(...recipientBlock);
    lines.push('');
  }

  if (form.showSubjectLine && form.subjectLine.trim()) {
    lines.push(form.subjectLine.trim());
    lines.push('');
  }

  if (form.salutation.trim()) {
    lines.push(form.salutation.trim());
    lines.push('');
  }

  if (form.openingParagraph.trim()) {
    lines.push(form.openingParagraph.trim());
    lines.push('');
  }

  if (form.middleParagraph.trim()) {
    lines.push(form.middleParagraph.trim());
    lines.push('');
  }

  const bullets = getActiveBullets(form);
  if (bullets.length > 0) {
    for (const b of bullets) {
      lines.push(`- ${b}`);
    }
    lines.push('');
  }

  if (form.closingParagraph.trim()) {
    lines.push(form.closingParagraph.trim());
    lines.push('');
  }

  if (form.signOff.trim()) {
    lines.push(form.signOff.trim());
  }
  if (form.senderName.trim()) {
    lines.push(form.senderName.trim());
  }

  return lines.join('\n').trim();
}

export function buildMarkdownLetter(form: CoverLetterForm): string {
  const lines: string[] = [];

  if (form.senderName.trim()) {
    lines.push(`# ${form.senderName.trim()}`);
  }
  if (form.senderHeadline.trim()) {
    lines.push(`**${form.senderHeadline.trim()}**`);
  }
  const contact = buildSenderContactItems(form);
  if (contact.length > 0) {
    lines.push(contact.join(' · '));
  }
  if (lines.length > 0) {
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  if (form.letterDate.trim()) {
    lines.push(form.letterDate.trim());
    lines.push('');
  }

  const recipientBlock = [
    form.recipientName.trim(),
    form.recipientTitle.trim(),
    form.companyName.trim(),
    form.companyAddress.trim(),
  ].filter(Boolean);
  if (recipientBlock.length > 0) {
    lines.push(recipientBlock.join('  \n'));
    lines.push('');
  }

  if (form.showSubjectLine && form.subjectLine.trim()) {
    lines.push(`**${form.subjectLine.trim()}**`);
    lines.push('');
  }

  if (form.salutation.trim()) {
    lines.push(form.salutation.trim());
    lines.push('');
  }

  if (form.openingParagraph.trim()) {
    lines.push(form.openingParagraph.trim());
    lines.push('');
  }

  if (form.middleParagraph.trim()) {
    lines.push(form.middleParagraph.trim());
    lines.push('');
  }

  const bullets = getActiveBullets(form);
  if (bullets.length > 0) {
    for (const b of bullets) {
      lines.push(`- ${b}`);
    }
    lines.push('');
  }

  if (form.closingParagraph.trim()) {
    lines.push(form.closingParagraph.trim());
    lines.push('');
  }

  if (form.signOff.trim()) {
    lines.push(`${form.signOff.trim()}  `);
  }
  if (form.senderName.trim()) {
    lines.push(`**${form.senderName.trim()}**`);
  }

  return lines.join('\n').trim();
}
