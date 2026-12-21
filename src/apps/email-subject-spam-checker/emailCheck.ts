export type SpamCategory = 'urgency' | 'money' | 'free' | 'hype' | 'suspicious';

export type ClientId = 'gmailDesktop' | 'gmailMobile' | 'appleMailIos' | 'outlookDesktop';

export type FitStatus = 'optimal' | 'tight' | 'truncated';

export type ScoreBand = 'excellent' | 'good' | 'caution' | 'risky';

export type SuggestionSeverity = 'high' | 'medium' | 'low' | 'tip' | 'good';

export type SuggestionKey =
  | 'fakeReply'
  | 'spamTriggersHigh'
  | 'spamTriggersSome'
  | 'excessiveCaps'
  | 'capsWarning'
  | 'punctStack'
  | 'tooManyExclamations'
  | 'dollarStack'
  | 'tooManyEmojis'
  | 'subjectTooShort'
  | 'subjectTruncatedMobile'
  | 'subjectTruncatedDesktop'
  | 'missingPreheader'
  | 'preheaderTooLong'
  | 'addPersonalizationOrNumber'
  | 'greatLength'
  | 'cleanDeliverability';

export type Suggestion = {
  key: SuggestionKey;
  severity: SuggestionSeverity;
  value?: number;
};

export type SpamTriggerDef = {
  phrase: string;
  category: SpamCategory;
  weight: number;
};

export type SpamMatch = {
  phrase: string;
  matchedText: string;
  category: SpamCategory;
  weight: number;
  start: number;
  end: number;
};

export type TextSegment = {
  text: string;
  category?: SpamCategory;
  matchedPhrase?: string;
  isToken?: boolean;
};

export type ClientPreview = {
  id: ClientId;
  maxSubjectChars: number;
  maxSubjectPx: number;
  maxPreheaderChars: number;
  subjectPx: number;
  visibleSubject: string;
  hiddenSubject: string;
  isSubjectTruncated: boolean;
  visiblePreheader: string;
  isPreheaderTruncated: boolean;
  visibleSender: string;
  isSenderTruncated: boolean;
  fitStatus: FitStatus;
};

export type SubjectHeuristics = {
  charCount: number;
  wordCount: number;
  preheaderCharCount: number;
  pixelWidth: number;
  letterCount: number;
  uppercaseCount: number;
  capsRatio: number;
  allCapsWordCount: number;
  exclamationCount: number;
  questionCount: number;
  hasExclamationStack: boolean;
  hasQuestionStack: boolean;
  hasMixedPunctStack: boolean;
  hasDollarStack: boolean;
  emojiCount: number;
  hasFakeReply: boolean;
  personalizationTokens: string[];
  hasNumbers: boolean;
};

export type SubjectAnalysis = {
  subject: string;
  preheader: string;
  sender: string;
  isEmpty: boolean;
  score: number;
  band: ScoreBand;
  matches: SpamMatch[];
  categoryCounts: Record<SpamCategory, number>;
  segments: TextSegment[];
  heuristics: SubjectHeuristics;
  previews: ClientPreview[];
  truncatedClientCount: number;
  suggestions: Suggestion[];
  penaltyBreakdown: {
    triggers: number;
    caps: number;
    punctuation: number;
    fakeReply: number;
    emoji: number;
    length: number;
  };
  bonusBreakdown: {
    length: number;
    clean: number;
    personalization: number;
    numbers: number;
    preheader: number;
  };
};

export type VariantInput = {
  id: string;
  label: string;
  subject: string;
  preheader: string;
};

export type RankedVariant = {
  id: string;
  label: string;
  analysis: SubjectAnalysis;
  rank: number;
  isWinner: boolean;
};

export type PresetId = 'cleanNewsletter' | 'personalizedUpdate' | 'spammyPromo' | 'fakeReplyPhish';

export type SubjectPreset = {
  id: PresetId;
  sender: string;
  subject: string;
  preheader: string;
};

export type AnalysisErrorCode = 'subjectTooLong' | 'preheaderTooLong' | 'senderTooLong';

export const MAX_SUBJECT_LENGTH = 300;
export const MAX_PREHEADER_LENGTH = 400;
export const MAX_SENDER_LENGTH = 120;
export const MAX_VARIANTS = 4;

export const SPAM_CATEGORIES: readonly SpamCategory[] = [
  'urgency',
  'money',
  'free',
  'hype',
  'suspicious',
];

export const CLIENT_IDS: readonly ClientId[] = [
  'gmailDesktop',
  'gmailMobile',
  'appleMailIos',
  'outlookDesktop',
];

const RAW_TRIGGERS: readonly SpamTriggerDef[] = [
  // Urgency & scarcity (30)
  { phrase: 'act now', category: 'urgency', weight: 10 },
  { phrase: 'urgent', category: 'urgency', weight: 8 },
  { phrase: 'limited time', category: 'urgency', weight: 7 },
  { phrase: 'expires today', category: 'urgency', weight: 9 },
  { phrase: 'expiring soon', category: 'urgency', weight: 6 },
  { phrase: 'last chance', category: 'urgency', weight: 8 },
  { phrase: 'final notice', category: 'urgency', weight: 9 },
  { phrase: 'final hours', category: 'urgency', weight: 8 },
  { phrase: 'hurry up', category: 'urgency', weight: 8 },
  { phrase: 'hurry', category: 'urgency', weight: 6 },
  { phrase: 'now or never', category: 'urgency', weight: 8 },
  { phrase: "don't miss out", category: 'urgency', weight: 6 },
  { phrase: 'dont miss out', category: 'urgency', weight: 6 },
  { phrase: 'immediately', category: 'urgency', weight: 6 },
  { phrase: 'instant access', category: 'urgency', weight: 6 },
  { phrase: 'asap', category: 'urgency', weight: 6 },
  { phrase: 'time sensitive', category: 'urgency', weight: 7 },
  { phrase: 'only today', category: 'urgency', weight: 8 },
  { phrase: 'today only', category: 'urgency', weight: 8 },
  { phrase: 'ending soon', category: 'urgency', weight: 6 },
  { phrase: "before it's too late", category: 'urgency', weight: 8 },
  { phrase: "don't delay", category: 'urgency', weight: 7 },
  { phrase: 'order now', category: 'urgency', weight: 8 },
  { phrase: 'apply now', category: 'urgency', weight: 7 },
  { phrase: 'sign up now', category: 'urgency', weight: 6 },
  { phrase: 'limited offer', category: 'urgency', weight: 7 },
  { phrase: 'while supplies last', category: 'urgency', weight: 6 },
  { phrase: 'act immediately', category: 'urgency', weight: 10 },
  { phrase: 'do it today', category: 'urgency', weight: 7 },
  { phrase: 'limited stock', category: 'urgency', weight: 6 },

  // Money & pricing (31)
  { phrase: 'make money', category: 'money', weight: 10 },
  { phrase: 'earn money', category: 'money', weight: 9 },
  { phrase: 'fast cash', category: 'money', weight: 11 },
  { phrase: 'extra cash', category: 'money', weight: 9 },
  { phrase: 'easy money', category: 'money', weight: 10 },
  { phrase: 'cash bonus', category: 'money', weight: 9 },
  { phrase: 'big bucks', category: 'money', weight: 9 },
  { phrase: 'million dollars', category: 'money', weight: 10 },
  { phrase: 'billion dollars', category: 'money', weight: 10 },
  { phrase: 'double your income', category: 'money', weight: 11 },
  { phrase: 'double your money', category: 'money', weight: 11 },
  { phrase: 'financial freedom', category: 'money', weight: 9 },
  { phrase: 'passive income', category: 'money', weight: 8 },
  { phrase: 'get paid', category: 'money', weight: 7 },
  { phrase: 'wire transfer', category: 'money', weight: 12 },
  { phrase: 'western union', category: 'money', weight: 12 },
  { phrase: 'bank account', category: 'money', weight: 9 },
  { phrase: 'credit card', category: 'money', weight: 7 },
  { phrase: 'no credit check', category: 'money', weight: 11 },
  { phrase: 'debt free', category: 'money', weight: 9 },
  { phrase: 'eliminate debt', category: 'money', weight: 10 },
  { phrase: 'consolidate debt', category: 'money', weight: 10 },
  { phrase: 'lowest price', category: 'money', weight: 7 },
  { phrase: 'best price', category: 'money', weight: 6 },
  { phrase: 'cheap', category: 'money', weight: 6 },
  { phrase: 'bargain', category: 'money', weight: 5 },
  { phrase: 'pure profit', category: 'money', weight: 10 },
  { phrase: 'no hidden fees', category: 'money', weight: 7 },
  { phrase: 'full refund', category: 'money', weight: 7 },
  { phrase: 'invoice overdue', category: 'money', weight: 8 },
  { phrase: 'wire funds', category: 'money', weight: 12 },

  // Free & promo (30)
  { phrase: '100% free', category: 'free', weight: 10 },
  { phrase: 'free money', category: 'free', weight: 11 },
  { phrase: 'free gift', category: 'free', weight: 9 },
  { phrase: 'free trial', category: 'free', weight: 6 },
  { phrase: 'free sample', category: 'free', weight: 6 },
  { phrase: 'free access', category: 'free', weight: 7 },
  { phrase: 'free consultation', category: 'free', weight: 6 },
  { phrase: 'free membership', category: 'free', weight: 8 },
  { phrase: 'free shipping', category: 'free', weight: 5 },
  { phrase: 'free offer', category: 'free', weight: 8 },
  { phrase: 'free', category: 'free', weight: 5 },
  { phrase: 'no cost', category: 'free', weight: 7 },
  { phrase: 'no catch', category: 'free', weight: 9 },
  { phrase: 'no obligation', category: 'free', weight: 7 },
  { phrase: 'risk free', category: 'free', weight: 8 },
  { phrase: 'risk-free', category: 'free', weight: 8 },
  { phrase: 'zero cost', category: 'free', weight: 8 },
  { phrase: 'giveaway', category: 'free', weight: 7 },
  { phrase: 'prize', category: 'free', weight: 8 },
  { phrase: 'winner', category: 'free', weight: 9 },
  { phrase: 'you won', category: 'free', weight: 11 },
  { phrase: "you've won", category: 'free', weight: 11 },
  { phrase: 'congratulations', category: 'free', weight: 8 },
  { phrase: 'sweepstakes', category: 'free', weight: 10 },
  { phrase: 'lottery', category: 'free', weight: 11 },
  { phrase: 'jackpot', category: 'free', weight: 10 },
  { phrase: 'bonus', category: 'free', weight: 5 },
  { phrase: 'save big', category: 'free', weight: 7 },
  { phrase: 'special promotion', category: 'free', weight: 6 },
  { phrase: 'clearance', category: 'free', weight: 5 },

  // Overpromise & hype (27)
  { phrase: '100% guaranteed', category: 'hype', weight: 10 },
  { phrase: 'guaranteed', category: 'hype', weight: 8 },
  { phrase: 'money back', category: 'hype', weight: 7 },
  { phrase: 'miracle', category: 'hype', weight: 10 },
  { phrase: 'amazing', category: 'hype', weight: 4 },
  { phrase: 'incredible', category: 'hype', weight: 5 },
  { phrase: 'unbelievable', category: 'hype', weight: 7 },
  { phrase: 'revolutionary', category: 'hype', weight: 6 },
  { phrase: 'hidden secret', category: 'hype', weight: 9 },
  { phrase: 'insider secret', category: 'hype', weight: 9 },
  { phrase: 'secret', category: 'hype', weight: 5 },
  { phrase: 'no risk', category: 'hype', weight: 7 },
  { phrase: 'breakthrough', category: 'hype', weight: 6 },
  { phrase: 'magic', category: 'hype', weight: 6 },
  { phrase: 'overnight', category: 'hype', weight: 7 },
  { phrase: 'life changing', category: 'hype', weight: 7 },
  { phrase: 'life-changing', category: 'hype', weight: 7 },
  { phrase: 'dream come true', category: 'hype', weight: 8 },
  { phrase: 'unbeatable', category: 'hype', weight: 7 },
  { phrase: 'once in a lifetime', category: 'hype', weight: 9 },
  { phrase: 'exclusive deal', category: 'hype', weight: 7 },
  { phrase: 'instant results', category: 'hype', weight: 8 },
  { phrase: 'lose weight', category: 'hype', weight: 9 },
  { phrase: 'cure', category: 'hype', weight: 9 },
  { phrase: '100% satisfied', category: 'hype', weight: 7 },
  { phrase: 'as seen on', category: 'hype', weight: 8 },
  { phrase: 'all natural', category: 'hype', weight: 5 },

  // Suspicious & shady actions (30)
  { phrase: 'click here', category: 'suspicious', weight: 10 },
  { phrase: 'click below', category: 'suspicious', weight: 9 },
  { phrase: 'open immediately', category: 'suspicious', weight: 11 },
  { phrase: 'verify your account', category: 'suspicious', weight: 12 },
  { phrase: 'confirm your account', category: 'suspicious', weight: 11 },
  { phrase: 'account suspended', category: 'suspicious', weight: 12 },
  { phrase: 'action required', category: 'suspicious', weight: 8 },
  { phrase: 'unusual activity', category: 'suspicious', weight: 10 },
  { phrase: 'security alert', category: 'suspicious', weight: 9 },
  { phrase: 'claim your', category: 'suspicious', weight: 9 },
  { phrase: 'claim now', category: 'suspicious', weight: 9 },
  { phrase: 'dear friend', category: 'suspicious', weight: 10 },
  { phrase: "this isn't spam", category: 'suspicious', weight: 12 },
  { phrase: 'not spam', category: 'suspicious', weight: 12 },
  { phrase: 'buy direct', category: 'suspicious', weight: 8 },
  { phrase: 'order today', category: 'suspicious', weight: 7 },
  { phrase: 'no strings attached', category: 'suspicious', weight: 9 },
  { phrase: 'multi-level', category: 'suspicious', weight: 11 },
  { phrase: 'mlm', category: 'suspicious', weight: 10 },
  { phrase: 'work from home', category: 'suspicious', weight: 8 },
  { phrase: 'be your own boss', category: 'suspicious', weight: 9 },
  { phrase: 'casino', category: 'suspicious', weight: 11 },
  { phrase: 'crypto giveaway', category: 'suspicious', weight: 12 },
  { phrase: 'viagra', category: 'suspicious', weight: 14 },
  { phrase: 'prescription', category: 'suspicious', weight: 8 },
  { phrase: 'winner selected', category: 'suspicious', weight: 11 },
  { phrase: 'password expired', category: 'suspicious', weight: 11 },
  { phrase: 'urgent response', category: 'suspicious', weight: 9 },
  { phrase: 'undisclosed recipient', category: 'suspicious', weight: 11 },
  { phrase: 'remove me', category: 'suspicious', weight: 8 },
];

// Deduplicate and sort longest-first so multi-word phrases win over substrings.
const DEDUPED_TRIGGERS: SpamTriggerDef[] = (() => {
  const seen = new Set<string>();
  const out: SpamTriggerDef[] = [];
  for (const item of RAW_TRIGGERS) {
    const key = item.phrase.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...item, phrase: key });
  }
  out.sort((a, b) => b.phrase.length - a.phrase.length);
  return out;
})();

export const SPAM_TRIGGERS: readonly SpamTriggerDef[] = DEDUPED_TRIGGERS;
export const SPAM_TRIGGER_COUNT: number = DEDUPED_TRIGGERS.length;

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const COMPILED_TRIGGERS: { def: SpamTriggerDef; regex: RegExp }[] = DEDUPED_TRIGGERS.map((def) => ({
  def,
  regex: new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(def.phrase)}(?![\\p{L}\\p{N}])`, 'giu'),
}));

export const SUBJECT_PRESETS: readonly SubjectPreset[] = [
  {
    id: 'cleanNewsletter',
    sender: 'Lumi Product Team',
    subject: 'Your Q3 roadmap summary (3 updates)',
    preheader: 'Faster exports, offline presets, and keyboard shortcuts are now live.',
  },
  {
    id: 'personalizedUpdate',
    sender: 'Maya at Lumi',
    subject: '{{first_name}}, your 2026 audit is ready',
    preheader: 'Open your 2-minute summary with 4 quick wins for your team.',
  },
  {
    id: 'spammyPromo',
    sender: 'MEGA DEALS VIP',
    subject: 'URGENT!!! 100% FREE CASH — ACT NOW$$$',
    preheader: 'Last chance! Click here for your guaranteed risk-free bonus gift.',
  },
  {
    id: 'fakeReplyPhish',
    sender: 'Billing Support',
    subject: 'Re: Action required — verify your account',
    preheader: 'Your account suspended notice expires today. Open immediately.',
  },
];

type ClientSpec = {
  id: ClientId;
  fontSizePx: number;
  boldFactor: number;
  maxSubjectChars: number;
  maxSubjectPx: number;
  combinedBudgetPx?: number;
  maxPreheaderChars: number;
  maxSenderChars: number;
};

const CLIENT_SPECS: readonly ClientSpec[] = [
  {
    id: 'gmailDesktop',
    fontSizePx: 14,
    boldFactor: 1.05,
    maxSubjectChars: 60,
    maxSubjectPx: 420,
    combinedBudgetPx: 680,
    maxPreheaderChars: 80,
    maxSenderChars: 22,
  },
  {
    id: 'gmailMobile',
    fontSizePx: 15,
    boldFactor: 1.06,
    maxSubjectChars: 38,
    maxSubjectPx: 245,
    maxPreheaderChars: 55,
    maxSenderChars: 24,
  },
  {
    id: 'appleMailIos',
    fontSizePx: 15,
    boldFactor: 1.04,
    maxSubjectChars: 44,
    maxSubjectPx: 310,
    maxPreheaderChars: 90,
    maxSenderChars: 26,
  },
  {
    id: 'outlookDesktop',
    fontSizePx: 14,
    boldFactor: 1.04,
    maxSubjectChars: 48,
    maxSubjectPx: 315,
    maxPreheaderChars: 68,
    maxSenderChars: 24,
  },
];

const NARROW_CHARS = new Set(Array.from("iljtfI.,:;!|'`’‘()[]{} "));
const MEDIUM_NARROW_CHARS = new Set(Array.from('r-/"“”'));
const WIDE_LOWER_CHARS = new Set(Array.from('mw'));
const WIDE_UPPER_CHARS = new Set(Array.from('MWGOQ@%#&'));
const EMOJI_CHAR_RE = /\p{Extended_Pictographic}/u;
const EMOJI_GLOBAL_RE = /\p{Extended_Pictographic}/gu;
const FULLWIDTH_RE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const LETTER_UPPER_RE = /\p{Lu}/u;
const LETTER_LOWER_RE = /\p{Ll}/u;
const LETTER_ANY_RE = /\p{L}/u;
const DIGIT_RE = /\p{N}/u;
const TOKEN_RE = /\{\{[^}]+\}\}|%[^%\s]+%|\{\|[^|]+\|\}|\[first[\s_-]?name\]/giu;
const FAKE_REPLY_RE = /^\s*(re|fwd?|aw|sv|wg|tr)\s*:/iu;
const EXCLAMATION_STACK_RE = /!{2,}/;
const QUESTION_STACK_RE = /\?{2,}/;
const MIXED_PUNCT_STACK_RE = /[!?]{3,}/;
const DOLLAR_STACK_RE = /\${2,}|\$\s+\$/;

function charWidthPx(ch: string, fontSizePx: number, boldFactor: number): number {
  const scale = fontSizePx / 14;
  if (EMOJI_CHAR_RE.test(ch)) return Math.round(16 * scale * 10) / 10;
  if (FULLWIDTH_RE.test(ch)) return 14 * scale;
  let base = 7.4;
  if (ch === ' ') {
    base = 3.9;
  } else if (NARROW_CHARS.has(ch)) {
    base = 4.2;
  } else if (MEDIUM_NARROW_CHARS.has(ch)) {
    base = 5.4;
  } else if (WIDE_LOWER_CHARS.has(ch)) {
    base = 11.4;
  } else if (WIDE_UPPER_CHARS.has(ch)) {
    base = 11.8;
  } else if (LETTER_UPPER_RE.test(ch)) {
    base = 9.2;
  } else if (DIGIT_RE.test(ch)) {
    base = 7.8;
  }
  return base * scale * boldFactor;
}

export function estimatePixelWidth(text: string, fontSizePx = 14, boldFactor = 1.05): number {
  if (!text) return 0;
  let total = 0;
  for (const ch of Array.from(text)) {
    total += charWidthPx(ch, fontSizePx, boldFactor);
  }
  return Math.round(total);
}

function truncateText(
  text: string,
  maxChars: number,
  maxPx: number,
  fontSizePx: number,
  boldFactor: number,
): { visible: string; hidden: string; truncated: boolean; fullPx: number } {
  const clean = text.trim().replace(/\s+/g, ' ');
  const chars = Array.from(clean);
  const fullPx = estimatePixelWidth(clean, fontSizePx, boldFactor);

  if (chars.length === 0) {
    return { visible: '', hidden: '', truncated: false, fullPx: 0 };
  }

  if (chars.length <= maxChars && fullPx <= maxPx) {
    return { visible: clean, hidden: '', truncated: false, fullPx };
  }

  const ellipsisPx = estimatePixelWidth('…', fontSizePx, boldFactor);
  const targetPx = Math.max(0, maxPx - ellipsisPx);
  const targetChars = Math.max(1, maxChars - 1);

  let width = 0;
  let cutIndex = 0;
  for (let i = 0; i < chars.length; i++) {
    const nextWidth = width + charWidthPx(chars[i]!, fontSizePx, boldFactor);
    if (i >= targetChars || nextWidth > targetPx) {
      break;
    }
    width = nextWidth;
    cutIndex = i + 1;
  }

  if (cutIndex === 0) {
    cutIndex = 1;
  }

  const visible = `${chars.slice(0, cutIndex).join('').trimEnd()}…`;
  const hidden = chars.slice(cutIndex).join('');
  return { visible, hidden, truncated: true, fullPx };
}

function assertWithinBounds(subject: string, preheader: string, sender: string): void {
  if (Array.from(subject).length > MAX_SUBJECT_LENGTH) {
    throw new Error('subjectTooLong');
  }
  if (Array.from(preheader).length > MAX_PREHEADER_LENGTH) {
    throw new Error('preheaderTooLong');
  }
  if (Array.from(sender).length > MAX_SENDER_LENGTH) {
    throw new Error('senderTooLong');
  }
}

export function findSpamMatches(subject: string): SpamMatch[] {
  if (!subject.trim()) return [];

  const candidates: SpamMatch[] = [];
  for (const { def, regex } of COMPILED_TRIGGERS) {
    regex.lastIndex = 0;
    let m: RegExpExecArray | null = regex.exec(subject);
    while (m !== null) {
      candidates.push({
        phrase: def.phrase,
        matchedText: m[0],
        category: def.category,
        weight: def.weight,
        start: m.index,
        end: m.index + m[0].length,
      });
      if (m[0].length === 0) regex.lastIndex += 1;
      m = regex.exec(subject);
    }
  }

  // Prioritize longer phrases first, then earlier position, resolving overlaps greedily.
  candidates.sort((a, b) => {
    const lenDiff = b.end - b.start - (a.end - a.start);
    if (lenDiff !== 0) return lenDiff;
    return a.start - b.start;
  });

  const accepted: SpamMatch[] = [];
  for (const cand of candidates) {
    const overlaps = accepted.some((item) => cand.start < item.end && cand.end > item.start);
    if (!overlaps) {
      accepted.push(cand);
    }
  }

  accepted.sort((a, b) => a.start - b.start);
  return accepted;
}

function buildSegments(subject: string, matches: readonly SpamMatch[]): TextSegment[] {
  if (!subject) return [];

  type Span = {
    start: number;
    end: number;
    category?: SpamCategory;
    matchedPhrase?: string;
    isToken?: boolean;
  };

  const spans: Span[] = matches.map((m) => ({
    start: m.start,
    end: m.end,
    category: m.category,
    matchedPhrase: m.phrase,
  }));

  TOKEN_RE.lastIndex = 0;
  let tokenMatch: RegExpExecArray | null = TOKEN_RE.exec(subject);
  while (tokenMatch !== null) {
    const start = tokenMatch.index;
    const end = start + tokenMatch[0].length;
    const overlaps = spans.some((s) => start < s.end && end > s.start);
    if (!overlaps) {
      spans.push({ start, end, isToken: true });
    }
    tokenMatch = TOKEN_RE.exec(subject);
  }

  spans.sort((a, b) => a.start - b.start);

  const segments: TextSegment[] = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.start > cursor) {
      segments.push({ text: subject.slice(cursor, span.start) });
    }
    segments.push({
      text: subject.slice(span.start, span.end),
      category: span.category,
      matchedPhrase: span.matchedPhrase,
      isToken: span.isToken,
    });
    cursor = span.end;
  }

  if (cursor < subject.length) {
    segments.push({ text: subject.slice(cursor) });
  }

  return segments;
}

function computeHeuristics(
  subject: string,
  preheader: string,
  matches: readonly SpamMatch[],
): SubjectHeuristics {
  const trimmed = subject.trim();
  const trimmedPreheader = preheader.trim();
  const charCount = Array.from(trimmed).length;
  const preheaderCharCount = Array.from(trimmedPreheader).length;
  const wordCount = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  const pixelWidth = estimatePixelWidth(trimmed, 14, 1.05);

  const personalizationTokens: string[] = [];
  const strippedForChecks = trimmed.replace(TOKEN_RE, (tok) => {
    personalizationTokens.push(tok);
    return ' ';
  });

  // Mask out matched spam phrases (e.g., "100% free") so they do not earn a data/number bonus.
  let maskedForNumbers = trimmed;
  for (let i = matches.length - 1; i >= 0; i--) {
    const m = matches[i]!;
    maskedForNumbers = `${maskedForNumbers.slice(0, m.start)}${' '.repeat(m.end - m.start)}${maskedForNumbers.slice(m.end)}`;
  }
  maskedForNumbers = maskedForNumbers.replace(TOKEN_RE, ' ');

  let letterCount = 0;
  let uppercaseCount = 0;
  for (const ch of Array.from(strippedForChecks)) {
    if (LETTER_UPPER_RE.test(ch)) {
      letterCount += 1;
      uppercaseCount += 1;
    } else if (LETTER_LOWER_RE.test(ch)) {
      letterCount += 1;
    }
  }
  const capsRatio = letterCount > 0 ? uppercaseCount / letterCount : 0;

  let allCapsWordCount = 0;
  const words = strippedForChecks.split(/[\s\-—–/|()[\]{}"'“”‘’,.!?:;]+/).filter(Boolean);
  for (const word of words) {
    const letters = Array.from(word).filter((ch) => LETTER_ANY_RE.test(ch));
    if (letters.length >= 3 && letters.every((ch) => LETTER_UPPER_RE.test(ch))) {
      allCapsWordCount += 1;
    }
  }

  const exclamationCount = (trimmed.match(/!/g) ?? []).length;
  const questionCount = (trimmed.match(/\?/g) ?? []).length;
  const emojiMatches = trimmed.match(EMOJI_GLOBAL_RE) ?? [];

  return {
    charCount,
    wordCount,
    preheaderCharCount,
    pixelWidth,
    letterCount,
    uppercaseCount,
    capsRatio,
    allCapsWordCount,
    exclamationCount,
    questionCount,
    hasExclamationStack: EXCLAMATION_STACK_RE.test(trimmed),
    hasQuestionStack: QUESTION_STACK_RE.test(trimmed),
    hasMixedPunctStack: MIXED_PUNCT_STACK_RE.test(trimmed),
    hasDollarStack: DOLLAR_STACK_RE.test(trimmed),
    emojiCount: emojiMatches.length,
    hasFakeReply: FAKE_REPLY_RE.test(trimmed),
    personalizationTokens,
    hasNumbers: DIGIT_RE.test(maskedForNumbers),
  };
}

function buildPreviews(subject: string, preheader: string, sender: string): ClientPreview[] {
  const cleanSender = sender.trim() || 'Sender';
  const cleanPreheader = preheader.trim();

  return CLIENT_SPECS.map((spec) => {
    const senderTrunc = truncateText(
      cleanSender,
      spec.maxSenderChars,
      160,
      spec.fontSizePx,
      spec.boldFactor,
    );
    const subjTrunc = truncateText(
      subject,
      spec.maxSubjectChars,
      spec.maxSubjectPx,
      spec.fontSizePx,
      spec.boldFactor,
    );

    let preheaderMaxPx = 420;
    let preheaderMaxChars = spec.maxPreheaderChars;
    if (spec.combinedBudgetPx !== undefined) {
      const separatorPx = estimatePixelWidth(' — ', spec.fontSizePx, 1);
      preheaderMaxPx = Math.max(0, spec.combinedBudgetPx - subjTrunc.fullPx - separatorPx);
      if (preheaderMaxPx < 28) {
        preheaderMaxChars = 0;
      }
    }

    const preTrunc =
      cleanPreheader && preheaderMaxChars > 0
        ? truncateText(cleanPreheader, preheaderMaxChars, preheaderMaxPx, spec.fontSizePx, 1)
        : { visible: '', hidden: cleanPreheader, truncated: Boolean(cleanPreheader && preheaderMaxChars === 0), fullPx: 0 };

    let fitStatus: FitStatus = 'optimal';
    if (subjTrunc.truncated) {
      fitStatus = 'truncated';
    } else if (
      subjTrunc.fullPx >= spec.maxSubjectPx * 0.85 ||
      Array.from(subject.trim()).length >= Math.floor(spec.maxSubjectChars * 0.88)
    ) {
      fitStatus = 'tight';
    }

    return {
      id: spec.id,
      maxSubjectChars: spec.maxSubjectChars,
      maxSubjectPx: spec.maxSubjectPx,
      maxPreheaderChars: spec.maxPreheaderChars,
      subjectPx: subjTrunc.fullPx,
      visibleSubject: subjTrunc.visible,
      hiddenSubject: subjTrunc.hidden,
      isSubjectTruncated: subjTrunc.truncated,
      visiblePreheader: preTrunc.visible,
      isPreheaderTruncated: preTrunc.truncated,
      visibleSender: senderTrunc.visible,
      isSenderTruncated: senderTrunc.truncated,
      fitStatus,
    };
  });
}

function getScoreBand(score: number): ScoreBand {
  if (score >= 85) return 'excellent';
  if (score >= 70) return 'good';
  if (score >= 45) return 'caution';
  return 'risky';
}

export function analyzeSubject(
  subject: string,
  preheader = '',
  sender = '',
): SubjectAnalysis {
  assertWithinBounds(subject, preheader, sender);

  const trimmed = subject.trim();
  const isEmpty = trimmed.length === 0;
  const matches = findSpamMatches(trimmed);
  const categoryCounts: Record<SpamCategory, number> = {
    urgency: 0,
    money: 0,
    free: 0,
    hype: 0,
    suspicious: 0,
  };
  for (const m of matches) {
    categoryCounts[m.category] += 1;
  }

  const segments = buildSegments(trimmed, matches);
  const heuristics = computeHeuristics(trimmed, preheader, matches);
  const previews = buildPreviews(trimmed, preheader, sender);
  const truncatedClientCount = previews.filter((p) => p.isSubjectTruncated).length;

  if (isEmpty) {
    return {
      subject: trimmed,
      preheader: preheader.trim(),
      sender: sender.trim(),
      isEmpty: true,
      score: 0,
      band: 'risky',
      matches,
      categoryCounts,
      segments,
      heuristics,
      previews,
      truncatedClientCount,
      suggestions: [],
      penaltyBreakdown: {
        triggers: 0,
        caps: 0,
        punctuation: 0,
        fakeReply: 0,
        emoji: 0,
        length: 0,
      },
      bonusBreakdown: {
        length: 0,
        clean: 0,
        personalization: 0,
        numbers: 0,
        preheader: 0,
      },
    };
  }

  // Deterministic 0–100 deliverability & length heuristic scorer.
  const base = 82;

  const rawTriggerPenalty = matches.reduce((sum, m) => sum + m.weight, 0);
  const triggerPenalty = Math.min(48, rawTriggerPenalty);

  let capsPenalty = 0;
  if (heuristics.letterCount >= 6 && heuristics.capsRatio >= 0.65) {
    capsPenalty = 18;
  } else if (heuristics.letterCount >= 6 && heuristics.capsRatio >= 0.45) {
    capsPenalty = 11;
  } else if (heuristics.allCapsWordCount >= 2) {
    capsPenalty = Math.min(12, heuristics.allCapsWordCount * 4);
  } else if (heuristics.allCapsWordCount === 1) {
    capsPenalty = 3;
  }

  let punctPenalty = 0;
  if (heuristics.hasExclamationStack || heuristics.hasMixedPunctStack) {
    punctPenalty += 12;
  } else if (heuristics.hasQuestionStack) {
    punctPenalty += 8;
  }
  if (heuristics.exclamationCount >= 3) {
    punctPenalty += 6;
  } else if (heuristics.exclamationCount === 2) {
    punctPenalty += 3;
  }
  if (heuristics.hasDollarStack) {
    punctPenalty += 10;
  }

  const fakeReplyPenalty = heuristics.hasFakeReply ? 14 : 0;

  let emojiPenalty = 0;
  if (heuristics.emojiCount >= 4) {
    emojiPenalty = 10;
  } else if (heuristics.emojiCount === 3) {
    emojiPenalty = 5;
  } else if (heuristics.emojiCount === 2) {
    emojiPenalty = 2;
  }

  let lengthPenalty = 0;
  let lengthBonus = 0;
  if (heuristics.charCount < 15) {
    lengthPenalty = 10;
  } else if (heuristics.charCount >= 28 && heuristics.charCount <= 50) {
    lengthBonus = 8;
  } else if (heuristics.charCount >= 20 && heuristics.charCount <= 60) {
    lengthBonus = 4;
  } else if (heuristics.charCount > 78) {
    lengthPenalty = 12;
  } else if (heuristics.charCount > 60) {
    lengthPenalty = 6;
  }

  const cleanBonus =
    matches.length === 0 && capsPenalty === 0 && punctPenalty === 0 && fakeReplyPenalty === 0
      ? 5
      : 0;
  const personalizationBonus = heuristics.personalizationTokens.length > 0 ? 4 : 0;
  const numbersBonus = heuristics.hasNumbers ? 3 : 0;
  const preheaderBonus =
    heuristics.preheaderCharCount >= 30 && heuristics.preheaderCharCount <= 95 ? 2 : 0;

  const rawScore =
    base +
    lengthBonus +
    cleanBonus +
    personalizationBonus +
    numbersBonus +
    preheaderBonus -
    triggerPenalty -
    capsPenalty -
    punctPenalty -
    fakeReplyPenalty -
    emojiPenalty -
    lengthPenalty;

  const score = Math.max(0, Math.min(100, Math.round(rawScore)));
  const band = getScoreBand(score);

  const suggestions: Suggestion[] = [];
  if (heuristics.hasFakeReply) {
    suggestions.push({ key: 'fakeReply', severity: 'high' });
  }
  if (matches.length >= 3) {
    suggestions.push({ key: 'spamTriggersHigh', severity: 'high', value: matches.length });
  } else if (matches.length > 0) {
    suggestions.push({ key: 'spamTriggersSome', severity: 'medium', value: matches.length });
  }
  if (heuristics.letterCount >= 6 && heuristics.capsRatio >= 0.65) {
    suggestions.push({
      key: 'excessiveCaps',
      severity: 'high',
      value: Math.round(heuristics.capsRatio * 100),
    });
  } else if (
    (heuristics.letterCount >= 6 && heuristics.capsRatio >= 0.45) ||
    heuristics.allCapsWordCount >= 2
  ) {
    suggestions.push({
      key: 'capsWarning',
      severity: 'medium',
      value: Math.round(heuristics.capsRatio * 100),
    });
  }
  if (
    heuristics.hasExclamationStack ||
    heuristics.hasQuestionStack ||
    heuristics.hasMixedPunctStack
  ) {
    suggestions.push({ key: 'punctStack', severity: 'high' });
  } else if (heuristics.exclamationCount >= 2) {
    suggestions.push({
      key: 'tooManyExclamations',
      severity: 'medium',
      value: heuristics.exclamationCount,
    });
  }
  if (heuristics.hasDollarStack) {
    suggestions.push({ key: 'dollarStack', severity: 'high' });
  }
  if (heuristics.emojiCount >= 3) {
    suggestions.push({ key: 'tooManyEmojis', severity: 'medium', value: heuristics.emojiCount });
  }
  if (heuristics.charCount < 15) {
    suggestions.push({ key: 'subjectTooShort', severity: 'low', value: heuristics.charCount });
  } else if (previews.find((p) => p.id === 'gmailDesktop')?.isSubjectTruncated) {
    suggestions.push({
      key: 'subjectTruncatedDesktop',
      severity: 'medium',
      value: heuristics.charCount,
    });
  } else if (previews.find((p) => p.id === 'gmailMobile')?.isSubjectTruncated) {
    suggestions.push({
      key: 'subjectTruncatedMobile',
      severity: 'low',
      value: heuristics.charCount,
    });
  } else if (heuristics.charCount >= 28 && heuristics.charCount <= 50) {
    suggestions.push({ key: 'greatLength', severity: 'good', value: heuristics.charCount });
  }
  if (heuristics.preheaderCharCount === 0) {
    suggestions.push({ key: 'missingPreheader', severity: 'low' });
  } else if (heuristics.preheaderCharCount > 100) {
    suggestions.push({
      key: 'preheaderTooLong',
      severity: 'low',
      value: heuristics.preheaderCharCount,
    });
  }
  if (heuristics.personalizationTokens.length === 0 && !heuristics.hasNumbers) {
    suggestions.push({ key: 'addPersonalizationOrNumber', severity: 'tip' });
  }
  if (cleanBonus > 0) {
    suggestions.push({ key: 'cleanDeliverability', severity: 'good' });
  }

  return {
    subject: trimmed,
    preheader: preheader.trim(),
    sender: sender.trim(),
    isEmpty: false,
    score,
    band,
    matches,
    categoryCounts,
    segments,
    heuristics,
    previews,
    truncatedClientCount,
    suggestions,
    penaltyBreakdown: {
      triggers: triggerPenalty,
      caps: capsPenalty,
      punctuation: punctPenalty,
      fakeReply: fakeReplyPenalty,
      emoji: emojiPenalty,
      length: lengthPenalty,
    },
    bonusBreakdown: {
      length: lengthBonus,
      clean: cleanBonus,
      personalization: personalizationBonus,
      numbers: numbersBonus,
      preheader: preheaderBonus,
    },
  };
}

export function compareVariants(variants: readonly VariantInput[], sender = ''): RankedVariant[] {
  const limited = variants.slice(0, MAX_VARIANTS);
  const analyzed = limited
    .filter((v) => v.subject.trim().length > 0)
    .map((v) => ({
      id: v.id,
      label: v.label,
      analysis: analyzeSubject(v.subject, v.preheader, sender),
    }));

  analyzed.sort((a, b) => {
    if (b.analysis.score !== a.analysis.score) {
      return b.analysis.score - a.analysis.score;
    }
    if (a.analysis.matches.length !== b.analysis.matches.length) {
      return a.analysis.matches.length - b.analysis.matches.length;
    }
    if (a.analysis.truncatedClientCount !== b.analysis.truncatedClientCount) {
      return a.analysis.truncatedClientCount - b.analysis.truncatedClientCount;
    }
    return (
      Math.abs(a.analysis.heuristics.pixelWidth - 260) -
      Math.abs(b.analysis.heuristics.pixelWidth - 260)
    );
  });

  return analyzed.map((item, idx) => ({
    ...item,
    rank: idx + 1,
    isWinner: idx === 0 && item.analysis.score > 0,
  }));
}
