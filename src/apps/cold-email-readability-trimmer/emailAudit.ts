export const MAX_SUBJECT_CHARS = 200;
export const MAX_BODY_CHARS = 8000;
export const WORDS_SWEET_MIN = 50;
export const WORDS_SWEET_MAX = 125;
export const READING_GRADE_IDEAL = 6.5;
export const READING_GRADE_TARGET = 7;
export const YOU_TO_I_TARGET = 2;
export const AVG_READING_WPM = 225;
export const SUBJECT_MOBILE_MAX = 40;
export const SUBJECT_IDEAL_MIN = 18;
export const SUBJECT_IDEAL_MAX = 45;
export const SNIPPET_PREVIEW_MAX = 85;

export type PresetId = 'bloatedPitch' | 'crispFounder' | 'followUpBump';
export type ScoreBand = 'ready' | 'solid' | 'needsWork' | 'bloated';
export type CheckStatus = 'pass' | 'warn' | 'fail';
export type SpanKind = 'spam' | 'jargon' | 'hedge' | 'pronoun';
export type JargonKind = 'jargon' | 'hedge';

export type JargonRule = {
  readonly id: string;
  readonly phrase: string;
  readonly replacement: string;
  readonly kind: JargonKind;
};

export type EmailPreset = {
  readonly id: PresetId;
  readonly sender: string;
  readonly subject: string;
  readonly body: string;
};

export type JargonMatch = {
  readonly ruleId: string;
  readonly kind: JargonKind;
  readonly phrase: string;
  readonly matchedText: string;
  readonly replacement: string;
  readonly start: number;
  readonly end: number;
};

export type SpamMatch = {
  readonly phrase: string;
  readonly matchedText: string;
  readonly start: number;
  readonly end: number;
  readonly reason: 'phrase' | 'caps' | 'dollar';
};

export type HighlightSegment = {
  readonly text: string;
  readonly start: number;
  readonly end: number;
  readonly kind?: SpanKind;
  readonly replacement?: string;
  readonly ruleId?: string;
};

export type DimensionKey =
  | 'wordCount'
  | 'readingGrade'
  | 'pronounRatio'
  | 'jargon'
  | 'spamRisk'
  | 'ctaFocus';

export type DimensionScore = {
  readonly key: DimensionKey;
  readonly score: number;
  readonly max: number;
  readonly status: CheckStatus;
};

export type MobilePreview = {
  readonly sender: string;
  readonly initials: string;
  readonly visibleSubject: string;
  readonly hiddenSubject: string;
  readonly isSubjectTruncated: boolean;
  readonly subjectChars: number;
  readonly subjectStatus: CheckStatus;
  readonly snippet: string;
  readonly isSnippetTruncated: boolean;
};

export type SpamSignals = {
  readonly phraseHits: readonly SpamMatch[];
  readonly allCapsWords: readonly string[];
  readonly exclamationCount: number;
  readonly linkCount: number;
  readonly hasDollarStack: boolean;
  readonly totalFlags: number;
};

export type EmailAudit = {
  readonly isEmpty: boolean;
  readonly subject: string;
  readonly body: string;
  readonly wordCount: number;
  readonly readTimeSeconds: number;
  readonly sentenceCount: number;
  readonly syllableCount: number;
  readonly readingGrade: number;
  readonly youCount: number;
  readonly iWeCount: number;
  readonly youToIRatio: number | null;
  readonly youShare: number;
  readonly questionCount: number;
  readonly ctaCount: number;
  readonly jargonMatches: readonly JargonMatch[];
  readonly jargonCount: number;
  readonly hedgeCount: number;
  readonly spam: SpamSignals;
  readonly score: number;
  readonly band: ScoreBand;
  readonly dimensions: readonly DimensionScore[];
  readonly mobilePreview: MobilePreview;
  readonly segments: readonly HighlightSegment[];
};

export type AutoTrimPreview = {
  readonly trimmedSubject: string;
  readonly trimmedBody: string;
  readonly replacementsApplied: number;
  readonly hasChanges: boolean;
  readonly before: EmailAudit;
  readonly after: EmailAudit;
  readonly wordDelta: number;
  readonly gradeDelta: number;
  readonly scoreDelta: number;
};

export const JARGON_RULES: readonly JargonRule[] = [
  // Filler openers & closers
  { id: 'hope-finds-well', phrase: 'i hope this email finds you well', replacement: '', kind: 'jargon' },
  { id: 'hope-finds-short', phrase: 'hope this email finds you well', replacement: '', kind: 'jargon' },
  { id: 'hope-great-week', phrase: "hope you're having a great week", replacement: '', kind: 'jargon' },
  { id: 'hope-week-well', phrase: 'hope your week is going well', replacement: '', kind: 'jargon' },
  { id: 'hope-doing-well', phrase: 'i hope you are doing well', replacement: '', kind: 'jargon' },
  { id: 'sorry-bother', phrase: 'sorry to bother you', replacement: '', kind: 'hedge' },
  { id: 'apologies-cold', phrase: 'apologies for the cold email', replacement: '', kind: 'hedge' },
  { id: 'looking-forward', phrase: 'looking forward to hearing from you', replacement: '', kind: 'jargon' },
  { id: 'my-name-is', phrase: 'my name is', replacement: "I'm", kind: 'jargon' },
  { id: 'i-am-reaching-out', phrase: 'i am reaching out to', replacement: "I'm writing to", kind: 'jargon' },
  { id: 'im-reaching-out', phrase: "i'm reaching out to", replacement: "I'm writing to", kind: 'jargon' },
  { id: 'reaching-out-because', phrase: 'reaching out because', replacement: 'writing because', kind: 'jargon' },
  { id: 'just-wanted-reach', phrase: 'just wanted to reach out', replacement: 'wanted to share', kind: 'jargon' },
  { id: 'wanted-touch-base', phrase: 'i wanted to touch base', replacement: "I'm checking in", kind: 'jargon' },
  { id: 'touch-base', phrase: 'touch base', replacement: 'talk', kind: 'jargon' },
  { id: 'circle-back', phrase: 'circle back', replacement: 'follow up', kind: 'jargon' },
  { id: 'ping-you', phrase: 'ping you', replacement: 'message you', kind: 'jargon' },
  { id: 'keep-in-loop', phrase: 'keep you in the loop', replacement: 'update you', kind: 'jargon' },
  { id: 'loop-you-in', phrase: 'loop you in', replacement: 'include you', kind: 'jargon' },
  { id: 'please-dont-hesitate', phrase: 'please do not hesitate to', replacement: 'feel free to', kind: 'jargon' },
  { id: 'dont-hesitate', phrase: "don't hesitate to", replacement: 'feel free to', kind: 'jargon' },
  { id: 'earliest-convenience', phrase: 'at your earliest convenience', replacement: 'when you can', kind: 'jargon' },
  { id: 'thank-in-advance', phrase: 'thank you in advance', replacement: 'thanks', kind: 'jargon' },
  { id: 'thanks-in-advance', phrase: 'thanks in advance', replacement: 'thanks', kind: 'jargon' },
  { id: 'per-last-email', phrase: 'per my last email', replacement: 'as noted', kind: 'jargon' },

  // Corporate buzzwords & wordy phrases
  { id: 'synergistic', phrase: 'synergistic', replacement: 'combined', kind: 'jargon' },
  { id: 'synergies', phrase: 'synergies', replacement: 'gains', kind: 'jargon' },
  { id: 'synergy', phrase: 'synergy', replacement: 'fit', kind: 'jargon' },
  { id: 'leveraging', phrase: 'leveraging', replacement: 'using', kind: 'jargon' },
  { id: 'leverage', phrase: 'leverage', replacement: 'use', kind: 'jargon' },
  { id: 'utilization', phrase: 'utilization', replacement: 'usage', kind: 'jargon' },
  { id: 'utilizing', phrase: 'utilizing', replacement: 'using', kind: 'jargon' },
  { id: 'utilize', phrase: 'utilize', replacement: 'use', kind: 'jargon' },
  { id: 'bandwidth', phrase: 'bandwidth', replacement: 'time', kind: 'jargon' },
  { id: 'low-hanging-hyphen', phrase: 'low-hanging fruit', replacement: 'quick wins', kind: 'jargon' },
  { id: 'low-hanging-space', phrase: 'low hanging fruit', replacement: 'quick wins', kind: 'jargon' },
  { id: 'move-the-needle', phrase: 'move the needle', replacement: 'drive results', kind: 'jargon' },
  { id: 'boil-the-ocean', phrase: 'boil the ocean', replacement: 'overdo it', kind: 'jargon' },
  { id: 'paradigm-shift', phrase: 'paradigm shift', replacement: 'big change', kind: 'jargon' },
  { id: 'game-changer-hyphen', phrase: 'game-changer', replacement: 'big win', kind: 'jargon' },
  { id: 'game-changer-space', phrase: 'game changer', replacement: 'big win', kind: 'jargon' },
  { id: 'value-prop', phrase: 'value proposition', replacement: 'offer', kind: 'jargon' },
  { id: 'value-add-hyphen', phrase: 'value-add', replacement: 'benefit', kind: 'jargon' },
  { id: 'value-add-space', phrase: 'value add', replacement: 'benefit', kind: 'jargon' },
  { id: 'thought-leadership', phrase: 'thought leadership', replacement: 'expertise', kind: 'jargon' },
  { id: 'thought-leader', phrase: 'thought leader', replacement: 'expert', kind: 'jargon' },
  { id: 'best-in-class', phrase: 'best-in-class', replacement: 'top', kind: 'jargon' },
  { id: 'world-class', phrase: 'world-class', replacement: 'top', kind: 'jargon' },
  { id: 'cutting-edge', phrase: 'cutting-edge', replacement: 'modern', kind: 'jargon' },
  { id: 'state-of-the-art', phrase: 'state-of-the-art', replacement: 'modern', kind: 'jargon' },
  { id: 'next-generation', phrase: 'next-generation', replacement: 'newer', kind: 'jargon' },
  { id: 'end-to-end', phrase: 'end-to-end', replacement: 'full', kind: 'jargon' },
  { id: 'holistic', phrase: 'holistic', replacement: 'full', kind: 'jargon' },
  { id: 'turnkey', phrase: 'turnkey', replacement: 'ready', kind: 'jargon' },
  { id: 'streamlining', phrase: 'streamlining', replacement: 'speeding up', kind: 'jargon' },
  { id: 'streamline', phrase: 'streamline', replacement: 'speed up', kind: 'jargon' },
  { id: 'optimizing', phrase: 'optimizing', replacement: 'improving', kind: 'jargon' },
  { id: 'optimize', phrase: 'optimize', replacement: 'improve', kind: 'jargon' },
  { id: 'facilitate', phrase: 'facilitate', replacement: 'help', kind: 'jargon' },
  { id: 'empowering', phrase: 'empowering', replacement: 'helping', kind: 'jargon' },
  { id: 'empower', phrase: 'empower', replacement: 'help', kind: 'jargon' },
  { id: 'actionable-insights', phrase: 'actionable insights', replacement: 'clear steps', kind: 'jargon' },
  { id: 'core-competency', phrase: 'core competency', replacement: 'strength', kind: 'jargon' },
  { id: 'deep-dive', phrase: 'deep dive', replacement: 'close look', kind: 'jargon' },
  { id: 'pain-points', phrase: 'pain points', replacement: 'problems', kind: 'jargon' },
  { id: 'pain-point', phrase: 'pain point', replacement: 'problem', kind: 'jargon' },
  { id: 'robust', phrase: 'robust', replacement: 'strong', kind: 'jargon' },
  { id: 'seamlessly', phrase: 'seamlessly', replacement: 'smoothly', kind: 'jargon' },
  { id: 'seamless', phrase: 'seamless', replacement: 'smooth', kind: 'jargon' },
  { id: 'scalable', phrase: 'scalable', replacement: 'flexible', kind: 'jargon' },
  { id: 'stakeholders', phrase: 'stakeholders', replacement: 'leaders', kind: 'jargon' },
  { id: 'deliverables', phrase: 'deliverables', replacement: 'outputs', kind: 'jargon' },
  { id: 'ideate', phrase: 'ideate', replacement: 'plan', kind: 'jargon' },
  { id: 'going-forward', phrase: 'going forward', replacement: 'next', kind: 'jargon' },
  { id: 'in-order-to', phrase: 'in order to', replacement: 'to', kind: 'jargon' },
  { id: 'due-to-fact', phrase: 'due to the fact that', replacement: 'because', kind: 'jargon' },
  { id: 'wide-variety', phrase: 'a wide variety of', replacement: 'many', kind: 'jargon' },
  { id: 'end-of-day', phrase: 'at the end of the day', replacement: 'in short', kind: 'jargon' },
  { id: 'same-page', phrase: 'on the same page', replacement: 'aligned', kind: 'jargon' },
  { id: 'take-offline', phrase: 'take this offline', replacement: 'talk live', kind: 'jargon' },
  { id: 'win-win', phrase: 'win-win', replacement: 'fair', kind: 'jargon' },
  { id: 'drill-down', phrase: 'drill down', replacement: 'look closely', kind: 'jargon' },
  { id: 'enterprise-grade', phrase: 'enterprise-grade', replacement: 'reliable', kind: 'jargon' },
  { id: 'mission-critical', phrase: 'mission-critical', replacement: 'key', kind: 'jargon' },
  { id: 'ecosystem', phrase: 'ecosystem', replacement: 'stack', kind: 'jargon' },
  { id: 'revolutionize', phrase: 'revolutionize', replacement: 'reshape', kind: 'jargon' },

  // Hedges & soft qualifiers
  { id: 'just-checking-in', phrase: 'just checking in', replacement: 'checking in', kind: 'hedge' },
  { id: 'i-just-wanted', phrase: 'i just wanted to', replacement: 'I want to', kind: 'hedge' },
  { id: 'just-wanted-to', phrase: 'just wanted to', replacement: 'want to', kind: 'hedge' },
  { id: 'was-wondering-if', phrase: 'was wondering if', replacement: 'wonder if', kind: 'hedge' },
  { id: 'if-makes-sense', phrase: 'if it makes sense', replacement: '', kind: 'hedge' },
  { id: 'no-pressure', phrase: 'no pressure at all', replacement: '', kind: 'hedge' },
  { id: 'needless-to-say', phrase: 'needless to say', replacement: '', kind: 'hedge' },
  { id: 'as-matter-of-fact', phrase: 'as a matter of fact', replacement: 'in fact', kind: 'hedge' },
  { id: 'kind-of', phrase: 'kind of', replacement: '', kind: 'hedge' },
  { id: 'sort-of', phrase: 'sort of', replacement: '', kind: 'hedge' },
  { id: 'basically', phrase: 'basically', replacement: '', kind: 'hedge' },
  { id: 'actually', phrase: 'actually', replacement: '', kind: 'hedge' },
  { id: 'literally', phrase: 'literally', replacement: '', kind: 'hedge' },
  { id: 'arguably', phrase: 'arguably', replacement: '', kind: 'hedge' },
  { id: 'somewhat', phrase: 'somewhat', replacement: '', kind: 'hedge' },
  { id: 'perhaps', phrase: 'perhaps', replacement: 'maybe', kind: 'hedge' },
  { id: 'very-unique', phrase: 'very unique', replacement: 'unique', kind: 'hedge' },
  { id: 'very-important', phrase: 'very important', replacement: 'key', kind: 'hedge' },
  { id: 'extremely', phrase: 'extremely', replacement: 'very', kind: 'hedge' },
  { id: 'definitely', phrase: 'definitely', replacement: '', kind: 'hedge' },
];

export const JARGON_DICTIONARY_COUNT = JARGON_RULES.length;

export const SPAM_PHRASES: readonly string[] = [
  '100% free',
  'risk-free',
  'risk free',
  'no obligation',
  'no hidden fees',
  'once in a lifetime',
  'limited time',
  'limited offer',
  'limited spots',
  'act now',
  'buy now',
  'order now',
  'claim now',
  'click here',
  'click below',
  'instant access',
  'exclusive deal',
  'special promotion',
  'amazing offer',
  'incredible offer',
  'earn money',
  'make money',
  'double your',
  'save big',
  'guaranteed',
  'guarantee',
  'congratulations',
  'dear friend',
  "don't miss out",
  'last chance',
  'urgent',
  'hurry',
  'winner',
  'miracle',
  'free',
];

const ALLOWED_ACRONYMS: ReadonlySet<string> = new Set([
  'API', 'ARR', 'B2B', 'B2C', 'CEO', 'CFO', 'CMO', 'COO', 'CRM', 'CSV',
  'CTO', 'DNS', 'ERP', 'FAQ', 'GCP', 'GDPR', 'HTML', 'HTTP', 'HTTPS',
  'KPI', 'MRR', 'NPS', 'PDF', 'PRQ', 'ROI', 'SAAS', 'SDK', 'SEO', 'SLA',
  'SMB', 'SOC', 'SQL', 'SSO', 'TLS', 'URL', 'USA', 'USD', 'AWS', 'GTM',
  'ICP', 'SDR', 'BDR', 'AEs', 'Q1', 'Q2', 'Q3', 'Q4',
]);

const SELF_PRONOUNS: ReadonlySet<string> = new Set([
  'i', "i'm", "i've", "i'd", "i'll", 'me', 'my', 'mine', 'myself',
  'we', "we're", "we've", "we'd", "we'll", 'us', 'our', 'ours', 'ourselves',
]);

const READER_PRONOUNS: ReadonlySet<string> = new Set([
  'you', "you're", "you've", "you'd", "you'll", 'your', 'yours', 'yourself', 'yourselves',
]);

const CTA_PATTERNS: readonly RegExp[] = [
  /\b(?:book|schedule|grab|pick)\s+(?:a\s+)?(?:quick\s+)?(?:call|chat|demo|time|slot|meeting)\b/gi,
  /\blet['’]s\s+(?:chat|talk|connect|meet)\b/gi,
  /\breply\s+(?:with|back|to\s+this)\b/gi,
  /\bclick\s+(?:here|below)\b/gi,
  /\bsign\s+up\b/gi,
  /\bcalendly\.com\b/gi,
  /\bsend\s+me\s+(?:a\s+)?(?:quick\s+)?(?:note|reply|yes|time)\b/gi,
];

const SYLLABLE_EXCEPTIONS: Readonly<Record<string, number>> = {
  area: 3,
  business: 2,
  create: 2,
  created: 3,
  creates: 2,
  different: 3,
  email: 2,
  emails: 2,
  every: 2,
  experience: 4,
  idea: 3,
  ideas: 3,
  interesting: 3,
  leverage: 3,
  leveraging: 4,
  maybe: 2,
  people: 2,
  platform: 2,
  queue: 1,
  quiet: 2,
  really: 2,
  recipe: 3,
  revenue: 3,
  schedule: 2,
  simple: 2,
  synergy: 3,
  team: 1,
  time: 1,
  unique: 2,
  useful: 2,
  value: 2,
  valuable: 4,
  website: 2,
  write: 1,
};

const ABBREVIATIONS = /\b(?:mr|mrs|ms|dr|prof|jr|sr|vs|etc|inc|ltd|co|e\.g|i\.e)\./gi;
const URL_REGEX = /(?:https?:\/\/|www\.)[^\s<>)"']+/gi;

export const EMAIL_PRESETS: readonly EmailPreset[] = [
  {
    id: 'bloatedPitch',
    sender: 'Jordan @ RevBoost',
    subject: 'URGENT: Revolutionary synergy to leverage your Q4 pipeline!!!',
    body: `Hi Alex,

I hope this email finds you well! My name is Jordan and I am reaching out to introduce our cutting-edge, enterprise-grade, end-to-end platform. We help stakeholders optimize utilization, streamline onboarding, and leverage holistic synergies to maximize low-hanging fruit across their entire ecosystem while empowering cross-functional alignment for faster execution.

Actually, we are offering a FREE, risk-free, guaranteed audit for your team! Basically, our scalable, robust, world-class solution will revolutionize how we empower your pipeline and deliver actionable insights that move the needle. In order to share our value proposition, I just wanted to touch base and circle back when you have bandwidth.

See our deck at https://revboost.example/deck or book at https://revboost.example/call.

Should we schedule a quick call? Do you want our case study? Are you open to a FREE demo?

Looking forward to hearing from you,
Jordan`,
  },
  {
    id: 'crispFounder',
    sender: 'Maya Chen',
    subject: 'Quick idea for Northwind onboarding',
    body: `Hi Sam,

Your signup page asks teams to link CRM fields on step one. Most new users drop off right there.

Skip that step and pull those fields after launch. Two teams your size tried it and saw 22% more finished setups in week one.

Want the short checklist for your team?

Best,
Maya`,
  },
  {
    id: 'followUpBump',
    sender: 'Maya Chen',
    subject: 'Re: Northwind signup drop-off',
    body: `Hi Sam,

Floating this back up from Tuesday in case the setup checklist got buried in your inbox.

If your team already fixed that step-one drop-off, no worries at all. Otherwise, I can send over the two-minute walkthrough you can try right away.

Worth sending your way?

Best,
Maya`,
  },
];

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildPhraseRegex(phrase: string): RegExp {
  const flexible = escapeRegExp(phrase).replace(/'/g, "['’]");
  const leftBoundary = /^[a-z0-9]/i.test(phrase) ? '\\b' : '';
  const rightBoundary = /[a-z0-9]$/i.test(phrase) ? '\\b' : '';
  return new RegExp(`${leftBoundary}${flexible}${rightBoundary}`, 'gi');
}

const SORTED_JARGON_RULES: readonly { rule: JargonRule; regex: RegExp }[] = [...JARGON_RULES]
  .sort((a, b) => b.phrase.length - a.phrase.length)
  .map((rule) => ({ rule, regex: buildPhraseRegex(rule.phrase) }));

const SORTED_SPAM_PHRASES: readonly { phrase: string; regex: RegExp }[] = [...SPAM_PHRASES]
  .sort((a, b) => b.length - a.length)
  .map((phrase) => ({ phrase, regex: buildPhraseRegex(phrase) }));

export function countSyllables(rawWord: string): number {
  const word = rawWord.toLowerCase().replace(/[^a-z]/g, '');
  if (!word) return 0;
  const exception = SYLLABLE_EXCEPTIONS[word];
  if (exception !== undefined) return exception;
  if (word.length <= 3) return 1;

  let normalized = word;
  // Strip silent endings conservatively
  if (normalized.endsWith('es') && !/[sxz]es$|[^aeiou]hes$|ies$/.test(normalized)) {
    normalized = normalized.slice(0, -2);
  } else if (normalized.endsWith('ed') && !/[td]ed$/.test(normalized)) {
    normalized = normalized.slice(0, -2);
  } else if (normalized.endsWith('e') && !normalized.endsWith('le') && !normalized.endsWith('ee') && !normalized.endsWith('ie')) {
    normalized = normalized.slice(0, -1);
  }

  const groups = normalized.match(/[aeiouy]+/g);
  return Math.max(1, groups ? groups.length : 1);
}

function stripUrls(text: string): string {
  return text.replace(URL_REGEX, ' ');
}

function extractWords(text: string): string[] {
  const cleaned = stripUrls(text);
  return cleaned.match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g) ?? [];
}

const GREETING_LINE_REGEX = /^(?:hi|hello|hey|dear|good\s+(?:morning|afternoon|evening))\b[^\n]{0,40},$/i;
const SIGNOFF_BLOCK_REGEX = /^(?:best|thanks|thank you|cheers|regards|warm regards|kind regards|sincerely|warmly|talk soon|all the best|looking forward(?: to hearing from you)?),?(?:\n[^\n]{1,40})?$/i;

function extractProseBody(text: string): string {
  const blocks = text
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);
  const prose = blocks.filter((block, idx) => {
    if (idx === 0 && GREETING_LINE_REGEX.test(block)) return false;
    if (idx === blocks.length - 1 && (SIGNOFF_BLOCK_REGEX.test(block) || extractWords(block).length <= 2)) {
      return false;
    }
    return true;
  });
  return prose.length > 0 ? prose.join('\n\n') : text;
}

function countSentences(text: string): number {
  const cleaned = stripUrls(extractProseBody(text))
    .replace(ABBREVIATIONS, (match) => match.replace(/\./g, ''))
    .replace(/(\d)\.(\d)/g, '$1$2');

  const blocks = cleaned
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  if (blocks.length === 0) return 0;

  let total = 0;
  for (const block of blocks) {
    const lineWords = extractWords(block);
    if (lineWords.length === 0) continue;
    if (!/[.!?]/.test(block)) {
      const lines = block.split(/\n/).filter((l) => l.trim().length > 0);
      total += lines.length;
    } else {
      const parts = block.split(/[.!?]+/).filter((part) => extractWords(part).length > 0);
      total += Math.max(1, parts.length);
    }
  }

  return Math.max(1, total);
}

function rangesOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function findJargonMatches(text: string): JargonMatch[] {
  const matches: JargonMatch[] = [];

  for (const { rule, regex } of SORTED_JARGON_RULES) {
    regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      if (matches.some((existing) => rangesOverlap(start, end, existing.start, existing.end))) {
        continue;
      }
      matches.push({
        ruleId: rule.id,
        kind: rule.kind,
        phrase: rule.phrase,
        matchedText: m[0],
        replacement: rule.replacement,
        start,
        end,
      });
    }
  }

  return matches.sort((a, b) => a.start - b.start);
}

function findSpamMatches(text: string): {
  phraseHits: SpamMatch[];
  allCapsWords: string[];
  hasDollarStack: boolean;
} {
  const phraseHits: SpamMatch[] = [];
  const urls: { start: number; end: number }[] = [];
  URL_REGEX.lastIndex = 0;
  let u: RegExpExecArray | null;
  while ((u = URL_REGEX.exec(text)) !== null) {
    urls.push({ start: u.index, end: u.index + u[0].length });
  }
  const inUrl = (start: number, end: number) =>
    urls.some((r) => rangesOverlap(start, end, r.start, r.end));

  for (const { phrase, regex } of SORTED_SPAM_PHRASES) {
    regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      if (inUrl(start, end)) continue;
      if (phraseHits.some((existing) => rangesOverlap(start, end, existing.start, existing.end))) {
        continue;
      }
      phraseHits.push({ phrase, matchedText: m[0], start, end, reason: 'phrase' });
    }
  }

  const allCapsWords: string[] = [];
  const capsRegex = /\b[A-Z]{3,}\b/g;
  let c: RegExpExecArray | null;
  while ((c = capsRegex.exec(text)) !== null) {
    const word = c[0];
    if (ALLOWED_ACRONYMS.has(word)) continue;
    if (inUrl(c.index, c.index + word.length)) continue;
    allCapsWords.push(word);
  }

  const hasDollarStack = /\${2,}/.test(text);
  phraseHits.sort((a, b) => a.start - b.start);

  return { phraseHits, allCapsWords, hasDollarStack };
}

function findPronounSpans(text: string): {
  youCount: number;
  iWeCount: number;
  selfSpans: { start: number; end: number }[];
} {
  const tokenRegex = /[A-Za-z]+(?:['’][A-Za-z]+)*/g;
  const selfSpans: { start: number; end: number }[] = [];
  const urls: { start: number; end: number }[] = [];
  URL_REGEX.lastIndex = 0;
  let u: RegExpExecArray | null;
  while ((u = URL_REGEX.exec(text)) !== null) {
    urls.push({ start: u.index, end: u.index + u[0].length });
  }

  let youCount = 0;
  let iWeCount = 0;
  let m: RegExpExecArray | null;
  while ((m = tokenRegex.exec(text)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    if (urls.some((r) => rangesOverlap(start, end, r.start, r.end))) continue;
    const lower = m[0].toLowerCase().replace(/’/g, "'");
    if (READER_PRONOUNS.has(lower)) {
      youCount += 1;
    } else if (SELF_PRONOUNS.has(lower)) {
      iWeCount += 1;
      selfSpans.push({ start, end });
    }
  }

  return { youCount, iWeCount, selfSpans };
}

function detectCtas(body: string): { questionCount: number; ctaCount: number } {
  const cleaned = stripUrls(body);
  const questionMatches = cleaned.match(/\?/g);
  const questionCount = questionMatches ? questionMatches.length : 0;

  // Count non-question imperative CTAs (avoid double counting phrases inside a question sentence)
  const nonQuestionText = cleaned
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => !sentence.includes('?'))
    .join(' ');

  const seenImperatives = new Set<string>();
  for (const pattern of CTA_PATTERNS) {
    pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = pattern.exec(nonQuestionText)) !== null) {
      seenImperatives.add(`${m.index}:${m[0].toLowerCase()}`);
    }
  }

  return { questionCount, ctaCount: questionCount + seenImperatives.size };
}

function buildSegments(
  body: string,
  jargonMatches: readonly JargonMatch[],
  spamHits: readonly SpamMatch[],
  selfPronounSpans: readonly { start: number; end: number }[],
): HighlightSegment[] {
  type RawSpan = {
    start: number;
    end: number;
    kind: SpanKind;
    priority: number;
    replacement?: string;
    ruleId?: string;
  };

  const candidates: RawSpan[] = [];
  for (const s of spamHits) {
    candidates.push({ start: s.start, end: s.end, kind: 'spam', priority: 4 });
  }
  for (const j of jargonMatches) {
    candidates.push({
      start: j.start,
      end: j.end,
      kind: j.kind,
      priority: j.kind === 'jargon' ? 3 : 2,
      replacement: j.replacement,
      ruleId: j.ruleId,
    });
  }
  for (const p of selfPronounSpans) {
    candidates.push({ start: p.start, end: p.end, kind: 'pronoun', priority: 1 });
  }

  candidates.sort((a, b) => b.priority - a.priority || b.end - b.start - (a.end - a.start) || a.start - b.start);

  const chosen: RawSpan[] = [];
  for (const cand of candidates) {
    if (chosen.some((existing) => rangesOverlap(cand.start, cand.end, existing.start, existing.end))) {
      continue;
    }
    chosen.push(cand);
  }
  chosen.sort((a, b) => a.start - b.start);

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  for (const span of chosen) {
    if (span.start > cursor) {
      segments.push({
        text: body.slice(cursor, span.start),
        start: cursor,
        end: span.start,
      });
    }
    segments.push({
      text: body.slice(span.start, span.end),
      start: span.start,
      end: span.end,
      kind: span.kind,
      replacement: span.replacement,
      ruleId: span.ruleId,
    });
    cursor = span.end;
  }
  if (cursor < body.length) {
    segments.push({
      text: body.slice(cursor),
      start: cursor,
      end: body.length,
    });
  }

  return segments;
}

function buildMobilePreview(sender: string, subject: string, body: string): MobilePreview {
  const cleanSender = sender.trim() || 'Sender';
  const parts = cleanSender.split(/\s+/).filter(Boolean);
  const initials = parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'S';

  const trimmedSubject = subject.trim();
  const isSubjectTruncated = trimmedSubject.length > SUBJECT_MOBILE_MAX;
  const visibleSubject = isSubjectTruncated
    ? trimmedSubject.slice(0, SUBJECT_MOBILE_MAX)
    : trimmedSubject;
  const hiddenSubject = isSubjectTruncated ? trimmedSubject.slice(SUBJECT_MOBILE_MAX) : '';

  let subjectStatus: CheckStatus = 'pass';
  if (!trimmedSubject) {
    subjectStatus = 'fail';
  } else if (trimmedSubject.length < SUBJECT_IDEAL_MIN || trimmedSubject.length > SUBJECT_IDEAL_MAX) {
    subjectStatus = 'warn';
  }

  const collapsedBody = body.replace(/\s+/g, ' ').trim();
  const isSnippetTruncated = collapsedBody.length > SNIPPET_PREVIEW_MAX;
  const snippet = isSnippetTruncated
    ? collapsedBody.slice(0, SNIPPET_PREVIEW_MAX).trimEnd()
    : collapsedBody;

  return {
    sender: cleanSender,
    initials,
    visibleSubject,
    hiddenSubject,
    isSubjectTruncated,
    subjectChars: trimmedSubject.length,
    subjectStatus,
    snippet,
    isSnippetTruncated,
  };
}

function scoreWordCount(words: number): DimensionScore {
  let score = 0;
  let status: CheckStatus = 'fail';
  if (words >= WORDS_SWEET_MIN && words <= WORDS_SWEET_MAX) {
    score = 20;
    status = 'pass';
  } else if ((words >= 35 && words < WORDS_SWEET_MIN) || (words > WORDS_SWEET_MAX && words <= 150)) {
    score = 14;
    status = 'warn';
  } else if ((words >= 20 && words < 35) || (words > 150 && words <= 200)) {
    score = 8;
    status = 'warn';
  } else if (words > 0) {
    score = 3;
    status = 'fail';
  }
  return { key: 'wordCount', score, max: 20, status };
}

function scoreReadingGrade(grade: number, wordCount: number): DimensionScore {
  if (wordCount === 0) return { key: 'readingGrade', score: 0, max: 20, status: 'fail' };
  let score = 3;
  let status: CheckStatus = 'fail';
  if (grade <= READING_GRADE_IDEAL) {
    score = 20;
    status = 'pass';
  } else if (grade <= READING_GRADE_TARGET + 0.5) {
    score = 17;
    status = 'pass';
  } else if (grade <= 9) {
    score = 12;
    status = 'warn';
  } else if (grade <= 11) {
    score = 7;
    status = 'warn';
  }
  return { key: 'readingGrade', score, max: 20, status };
}

function scorePronounRatio(youCount: number, iWeCount: number, ratio: number | null): DimensionScore {
  if (youCount === 0 && iWeCount === 0) {
    return { key: 'pronounRatio', score: 2, max: 15, status: 'warn' };
  }
  if (youCount >= 2 && (ratio === null || ratio >= YOU_TO_I_TARGET)) {
    return { key: 'pronounRatio', score: 15, max: 15, status: 'pass' };
  }
  if (youCount >= 1 && (ratio === null || ratio >= 1)) {
    return { key: 'pronounRatio', score: 10, max: 15, status: 'warn' };
  }
  if (youCount >= 1 && ratio !== null && ratio >= 0.5) {
    return { key: 'pronounRatio', score: 5, max: 15, status: 'fail' };
  }
  return { key: 'pronounRatio', score: 2, max: 15, status: 'fail' };
}

function scoreJargon(jargonCount: number, hedgeCount: number): DimensionScore {
  const penalty = jargonCount * 3 + hedgeCount * 1.5;
  const score = Math.max(0, Math.round(20 - penalty));
  const status: CheckStatus =
    jargonCount === 0 && hedgeCount <= 1 ? 'pass' : score >= 12 ? 'warn' : 'fail';
  return { key: 'jargon', score, max: 20, status };
}

function scoreSpamRisk(spam: SpamSignals): DimensionScore {
  const phrasePenalty = spam.phraseHits.length * 4;
  const capsPenalty = Math.min(9, spam.allCapsWords.length * 3);
  const exclPenalty = spam.exclamationCount > 1 ? Math.min(6, (spam.exclamationCount - 1) * 2) : 0;
  const linkPenalty = spam.linkCount > 1 ? Math.min(6, (spam.linkCount - 1) * 3) : 0;
  const dollarPenalty = spam.hasDollarStack ? 4 : 0;
  const score = Math.max(0, 15 - phrasePenalty - capsPenalty - exclPenalty - linkPenalty - dollarPenalty);
  const status: CheckStatus = score >= 13 ? 'pass' : score >= 8 ? 'warn' : 'fail';
  return { key: 'spamRisk', score, max: 15, status };
}

function scoreCtaFocus(ctaCount: number): DimensionScore {
  if (ctaCount === 1) return { key: 'ctaFocus', score: 10, max: 10, status: 'pass' };
  if (ctaCount === 2) return { key: 'ctaFocus', score: 6, max: 10, status: 'warn' };
  if (ctaCount === 0) return { key: 'ctaFocus', score: 3, max: 10, status: 'warn' };
  return { key: 'ctaFocus', score: 2, max: 10, status: 'fail' };
}

function bandForScore(score: number): ScoreBand {
  if (score >= 80) return 'ready';
  if (score >= 60) return 'solid';
  if (score >= 40) return 'needsWork';
  return 'bloated';
}

export function auditEmail(subject: string, body: string, sender = 'Sender'): EmailAudit {
  if (subject.length > MAX_SUBJECT_CHARS) {
    throw new Error('subjectTooLong');
  }
  if (body.length > MAX_BODY_CHARS) {
    throw new Error('bodyTooLong');
  }

  const isEmpty = body.trim().length === 0;
  const words = extractWords(body);
  const wordCount = words.length;
  const readTimeSeconds = wordCount === 0 ? 0 : Math.max(1, Math.round((wordCount / AVG_READING_WPM) * 60));
  const proseForGrade = isEmpty ? '' : extractProseBody(body);
  const proseWords = isEmpty ? [] : extractWords(proseForGrade);
  const proseSyllables = proseWords.reduce((sum, word) => sum + countSyllables(word), 0);
  const sentenceCount = isEmpty ? 0 : countSentences(body);
  const syllableCount = words.reduce((sum, word) => sum + countSyllables(word), 0);

  const rawGrade =
    proseWords.length > 0 && sentenceCount > 0
      ? 0.39 * (proseWords.length / sentenceCount) + 11.8 * (proseSyllables / proseWords.length) - 15.59
      : 0;
  const readingGrade = Math.round(Math.min(20, Math.max(0, rawGrade)) * 10) / 10;

  const { youCount, iWeCount, selfSpans } = findPronounSpans(body);
  const youToIRatio = iWeCount === 0 ? null : Math.round((youCount / iWeCount) * 100) / 100;
  const totalPronouns = youCount + iWeCount;
  const youShare = totalPronouns === 0 ? 0 : youCount / totalPronouns;

  const { questionCount, ctaCount } = isEmpty ? { questionCount: 0, ctaCount: 0 } : detectCtas(body);

  const jargonMatches = isEmpty ? [] : findJargonMatches(body);
  const jargonCount = jargonMatches.filter((m) => m.kind === 'jargon').length;
  const hedgeCount = jargonMatches.filter((m) => m.kind === 'hedge').length;

  const bodySpam = findSpamMatches(body);
  const subjectSpam = findSpamMatches(subject);
  const allCapsCombined = [...subjectSpam.allCapsWords, ...bodySpam.allCapsWords];
  const combinedForPunct = `${subject}\n${body}`;
  const exclMatches = combinedForPunct.match(/!/g);
  const exclamationCount = exclMatches ? exclMatches.length : 0;
  const urlMatches = body.match(URL_REGEX);
  const linkCount = urlMatches ? urlMatches.length : 0;
  const hasDollarStack = subjectSpam.hasDollarStack || bodySpam.hasDollarStack;

  const spam: SpamSignals = {
    phraseHits: bodySpam.phraseHits,
    allCapsWords: allCapsCombined,
    exclamationCount,
    linkCount,
    hasDollarStack,
    totalFlags:
      subjectSpam.phraseHits.length +
      bodySpam.phraseHits.length +
      allCapsCombined.length +
      (exclamationCount > 1 ? 1 : 0) +
      (linkCount > 1 ? 1 : 0) +
      (hasDollarStack ? 1 : 0),
  };

  const dimensions: DimensionScore[] = isEmpty
    ? [
        { key: 'wordCount', score: 0, max: 20, status: 'fail' },
        { key: 'readingGrade', score: 0, max: 20, status: 'fail' },
        { key: 'pronounRatio', score: 0, max: 15, status: 'fail' },
        { key: 'jargon', score: 0, max: 20, status: 'fail' },
        { key: 'spamRisk', score: 0, max: 15, status: 'fail' },
        { key: 'ctaFocus', score: 0, max: 10, status: 'fail' },
      ]
    : [
        scoreWordCount(wordCount),
        scoreReadingGrade(readingGrade, wordCount),
        scorePronounRatio(youCount, iWeCount, youToIRatio),
        scoreJargon(jargonCount, hedgeCount),
        scoreSpamRisk(
          subjectSpam.phraseHits.length > 0
            ? { ...spam, phraseHits: [...subjectSpam.phraseHits, ...bodySpam.phraseHits] }
            : spam,
        ),
        scoreCtaFocus(ctaCount),
      ];

  const score = Math.min(100, Math.max(0, dimensions.reduce((sum, d) => sum + d.score, 0)));
  const band = bandForScore(score);
  const mobilePreview = buildMobilePreview(sender, subject, body);
  const segments = isEmpty ? [] : buildSegments(body, jargonMatches, bodySpam.phraseHits, selfSpans);

  return {
    isEmpty,
    subject,
    body,
    wordCount,
    readTimeSeconds,
    sentenceCount,
    syllableCount,
    readingGrade,
    youCount,
    iWeCount,
    youToIRatio,
    youShare,
    questionCount,
    ctaCount,
    jargonMatches,
    jargonCount,
    hedgeCount,
    spam,
    score,
    band,
    dimensions,
    mobilePreview,
    segments,
  };
}

function matchCapitalization(original: string, replacement: string): string {
  if (!replacement) return '';
  if (original[0] && original[0] === original[0].toUpperCase() && original[0] !== original[0].toLowerCase()) {
    return replacement[0]!.toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function cleanupPunctuation(text: string): string {
  const savedUrls: string[] = [];
  const shielded = text.replace(URL_REGEX, (url) => {
    const token = `__LUMI_URL_${savedUrls.length}__`;
    savedUrls.push(url);
    return token;
  });

  const cleaned = shielded
    .replace(/[ \t]+([,.;:!?])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/([.!?])[ \t]*([a-z])/g, (_, punct: string, ch: string) => `${punct} ${ch.toUpperCase()}`)
    .replace(/^[ \t]*[,.;:!?]+[ \t]*/gm, '')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/([.!?]){2,}/g, '$1')
    .replace(/(^|\n\n)[ \t]*([a-z])/g, (_, prefix: string, ch: string) => `${prefix}${ch.toUpperCase()}`)
    .trim();

  return cleaned.replace(/__LUMI_URL_(\d+)__/g, (_, idx: string) => savedUrls[Number(idx)] ?? '');
}

export function applySingleReplacement(body: string, match: JargonMatch): string {
  const before = body.slice(0, match.start);
  const after = body.slice(match.end);
  const replacement = matchCapitalization(match.matchedText, match.replacement);

  // If deleting a filler phrase followed by punctuation like "I hope this email finds you well! "
  if (!replacement) {
    const trimmedAfter = after.replace(/^[ \t]*[,!.?;:]+/, '');
    const needsSpace = before.length > 0 && !/\s$/.test(before) && trimmedAfter.length > 0 && !/^\s/.test(trimmedAfter);
    const merged = before + (needsSpace ? ' ' : '') + trimmedAfter;
    return cleanupPunctuation(merged);
  }

  return cleanupPunctuation(before + replacement + after);
}

function trimString(text: string): { result: string; count: number } {
  const matches = findJargonMatches(text);
  if (matches.length === 0) {
    return { result: text, count: 0 };
  }

  let output = text;
  // Apply from end to start so offsets stay exact
  for (let i = matches.length - 1; i >= 0; i -= 1) {
    const m = matches[i]!;
    const before = output.slice(0, m.start);
    const after = output.slice(m.end);
    const replacement = matchCapitalization(m.matchedText, m.replacement);
    if (!replacement) {
      const cleanedAfter = after.replace(/^[ \t]*[,!.?;:]+/, '');
      const needsSpace =
        before.length > 0 && !/\s$/.test(before) && cleanedAfter.length > 0 && !/^\s/.test(cleanedAfter);
      output = before + (needsSpace ? ' ' : '') + cleanedAfter;
    } else {
      output = before + replacement + after;
    }
  }

  return { result: cleanupPunctuation(output), count: matches.length };
}

export function buildAutoTrimPreview(subject: string, body: string, sender = 'Sender'): AutoTrimPreview {
  const before = auditEmail(subject, body, sender);
  const subjTrim = trimString(subject);
  const bodyTrim = trimString(body);
  const after = auditEmail(subjTrim.result, bodyTrim.result, sender);
  const replacementsApplied = subjTrim.count + bodyTrim.count;

  return {
    trimmedSubject: subjTrim.result,
    trimmedBody: bodyTrim.result,
    replacementsApplied,
    hasChanges: replacementsApplied > 0 && (subjTrim.result !== subject || bodyTrim.result !== body),
    before,
    after,
    wordDelta: after.wordCount - before.wordCount,
    gradeDelta: Math.round((after.readingGrade - before.readingGrade) * 10) / 10,
    scoreDelta: after.score - before.score,
  };
}
