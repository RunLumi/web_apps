export const MAX_TEXT_LENGTH = 50_000;

export const X_URL_WEIGHT = 23;
export const MASTODON_URL_WEIGHT = 23;
export const INSTAGRAM_MAX_HASHTAGS = 30;
export const LINKEDIN_TRUNCATE_AT = 210;
export const INSTAGRAM_TRUNCATE_AT = 125;
export const X_LONG_LIMIT = 25_000;

export type PlatformId =
  | 'x'
  | 'bluesky'
  | 'threads'
  | 'mastodon'
  | 'linkedin'
  | 'instagram'
  | 'youtubeTitle'
  | 'youtubeDescription'
  | 'sms';

export type ThreadPlatformId = 'x' | 'bluesky' | 'threads';

export type PlatformStatus = 'fit' | 'near' | 'over';

export type SmsEncoding = 'GSM-7' | 'UCS-2';

export type PlatformResult = {
  id: PlatformId;
  used: number;
  limit: number;
  remaining: number;
  ratio: number;
  status: PlatformStatus;
  truncateAt?: number;
  truncated?: boolean;
  truncateOver?: number;
  smsEncoding?: SmsEncoding;
  smsSegments?: number;
  smsPerSegment?: number;
  hashtagOverLimit?: boolean;
};

export type PostEntities = {
  urls: string[];
  hashtags: string[];
  mentions: string[];
};

export type PostStats = {
  words: number;
  rawChars: number;
  graphemes: number;
  utf16Length: number;
  xWeighted: number;
  urlCount: number;
  hashtagCount: number;
  mentionCount: number;
  urlCharsSavedOnX: number;
  smsEncoding: SmsEncoding;
  smsSegments: number;
  smsUsed: number;
  smsSingleLimit: number;
  smsPerSegment: number;
};

export type AnalysisError = 'too_long';

export type AnalysisResult =
  | {
      ok: true;
      stats: PostStats;
      entities: PostEntities;
      platforms: PlatformResult[];
    }
  | {
      ok: false;
      error: AnalysisError;
    };

export type ThreadPart = {
  index: number;
  total: number;
  text: string;
  bodyText: string;
  used: number;
  limit: number;
  remaining: number;
  status: PlatformStatus;
};

export type ThreadResult =
  | {
      ok: true;
      platform: ThreadPlatformId;
      limit: number;
      includeNumbering: boolean;
      parts: ThreadPart[];
    }
  | {
      ok: false;
      error: AnalysisError;
    };

export const DEFAULT_SAMPLE_POST =
  'Just shipped a fast browser-based social character counter! 🚀 Check X t.co links, Bluesky graphemes, and SMS segments live: https://runlumi.app/webapps/social-char-counter?utm_source=launch&utm_medium=social — feedback welcome @runlumi #LaunchDay #SocialMedia #CreatorTools';

export const WORKED_EXAMPLE_POST =
  'Launching our new guide today! 🚀 Read it at https://example.com/blog/2026/complete-social-media-character-limit-guide #Launch #SEO';

export const THREAD_PLATFORM_LIMITS: Record<ThreadPlatformId, number> = {
  x: 280,
  bluesky: 300,
  threads: 500,
};

// Official twitter-text v3 single-weight Unicode code point ranges.
const X_SINGLE_WEIGHT_RANGES: readonly (readonly [number, number])[] = [
  [0x0000, 0x10ff],
  [0x2000, 0x200d],
  [0x2010, 0x201f],
  [0x2032, 0x2037],
];

// GSM 03.38 basic character set (1 septet each).
const GSM7_BASIC_CHARS = new Set<string>([
  '@', '£', '$', '¥', 'è', 'é', 'ù', 'ì', 'ò', 'Ç', '\n', 'Ø', 'ø', '\r', 'Å', 'å',
  'Δ', '_', 'Φ', 'Γ', 'Λ', 'Ω', 'Π', 'Ψ', 'Σ', 'Θ', 'Ξ', 'Æ', 'æ', 'ß', 'É',
  ' ', '!', '"', '#', '¤', '%', '&', "'", '(', ')', '*', '+', ',', '-', '.', '/',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', ':', ';', '<', '=', '>', '?',
  '¡', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O',
  'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'Ä', 'Ö', 'Ñ', 'Ü', '§',
  '¿', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o',
  'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z', 'ä', 'ö', 'ñ', 'ü', 'à',
]);

// GSM 03.38 extension table characters (2 septets each: ESC + char).
const GSM7_EXT_CHARS = new Set<string>(['\f', '^', '{', '}', '\\', '[', '~', ']', '|', '€']);

const URL_PATTERN = /\b(?:https?:\/\/[^\s<>()]+|www\.[^\s<>()]+)/gi;
const TRAILING_PUNCT_PATTERN = /[.,!?;:'")\]}>]+$/;
const HASHTAG_PATTERN = /(^|[^\p{L}\p{N}_#])(#[\p{L}\p{N}_]+)/gu;
const MENTION_PATTERN = /(^|[^\p{L}\p{N}_.@])(@[\p{L}\p{N}_.-]+(?:@[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)+)?)/gu;
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;
const WORD_PATTERN = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;
const SENTENCE_BREAK_PATTERN = /([.!?…]+["')\]}]*\s+)/u;

let cachedSegmenter: Intl.Segmenter | null | undefined;

function getGraphemeSegmenter(): Intl.Segmenter | null {
  if (cachedSegmenter !== undefined) return cachedSegmenter;
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    cachedSegmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  } else {
    cachedSegmenter = null;
  }
  return cachedSegmenter;
}

export function splitGraphemes(text: string): string[] {
  if (!text) return [];
  const seg = getGraphemeSegmenter();
  if (seg) {
    const out: string[] = [];
    for (const part of seg.segment(text)) {
      out.push(part.segment);
    }
    return out;
  }
  return Array.from(text);
}

export function countGraphemes(text: string): number {
  if (!text) return 0;
  const seg = getGraphemeSegmenter();
  if (seg) {
    let count = 0;
    for (const _part of seg.segment(text)) {
      count += 1;
    }
    return count;
  }
  return Array.from(text).length;
}

function isSingleWeightCodePoint(codePoint: number): boolean {
  for (const [start, end] of X_SINGLE_WEIGHT_RANGES) {
    if (codePoint >= start && codePoint <= end) return true;
  }
  return false;
}

function stripTrailingPunctuation(rawUrl: string): string {
  return rawUrl.replace(TRAILING_PUNCT_PATTERN, '');
}

type UrlMatchSpan = {
  start: number;
  end: number;
  url: string;
};

function findUrlSpans(text: string): UrlMatchSpan[] {
  const spans: UrlMatchSpan[] = [];
  if (!text) return spans;
  URL_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = URL_PATTERN.exec(text);
  while (match !== null) {
    const cleaned = stripTrailingPunctuation(match[0]);
    if (cleaned.length > 0 && cleaned.includes('.')) {
      spans.push({
        start: match.index,
        end: match.index + cleaned.length,
        url: cleaned,
      });
    }
    match = URL_PATTERN.exec(text);
  }
  return spans;
}

export function extractEntities(text: string): PostEntities {
  if (!text) {
    return { urls: [], hashtags: [], mentions: [] };
  }
  const urlSpans = findUrlSpans(text);
  const urls = urlSpans.map((span) => span.url);

  // Replace URLs with spaces so fragments (#top) or userinfo (@host) are ignored.
  let withoutUrls = '';
  let cursor = 0;
  for (const span of urlSpans) {
    withoutUrls += text.slice(cursor, span.start) + ' ';
    cursor = span.end;
  }
  withoutUrls += text.slice(cursor);

  const hashtags: string[] = [];
  HASHTAG_PATTERN.lastIndex = 0;
  let hMatch: RegExpExecArray | null = HASHTAG_PATTERN.exec(withoutUrls);
  while (hMatch !== null) {
    hashtags.push(hMatch[2]);
    hMatch = HASHTAG_PATTERN.exec(withoutUrls);
  }

  const mentions: string[] = [];
  MENTION_PATTERN.lastIndex = 0;
  let mMatch: RegExpExecArray | null = MENTION_PATTERN.exec(withoutUrls);
  while (mMatch !== null) {
    mentions.push(mMatch[2]);
    mMatch = MENTION_PATTERN.exec(withoutUrls);
  }

  return { urls, hashtags, mentions };
}

function weightNonUrlSegmentForX(segment: string): number {
  if (!segment) return 0;
  const normalized = segment.normalize('NFC');
  const graphemes = splitGraphemes(normalized);
  let total = 0;
  for (const g of graphemes) {
    if (EMOJI_PATTERN.test(g)) {
      total += 2;
      continue;
    }
    for (const ch of g) {
      const cp = ch.codePointAt(0) ?? 0;
      total += isSingleWeightCodePoint(cp) ? 1 : 2;
    }
  }
  return total;
}

export function countXWeighted(text: string): { weighted: number; urlCharsSaved: number } {
  if (!text) return { weighted: 0, urlCharsSaved: 0 };
  const spans = findUrlSpans(text);
  let weighted = 0;
  let urlCharsSaved = 0;
  let cursor = 0;

  for (const span of spans) {
    if (span.start > cursor) {
      weighted += weightNonUrlSegmentForX(text.slice(cursor, span.start));
    }
    weighted += X_URL_WEIGHT;
    const rawUrlLen = countGraphemes(span.url);
    urlCharsSaved += rawUrlLen - X_URL_WEIGHT;
    cursor = span.end;
  }

  if (cursor < text.length) {
    weighted += weightNonUrlSegmentForX(text.slice(cursor));
  }

  return { weighted, urlCharsSaved };
}

export function countMastodonWeighted(text: string): number {
  if (!text) return 0;
  const spans = findUrlSpans(text);
  let total = 0;
  let cursor = 0;

  for (const span of spans) {
    if (span.start > cursor) {
      total += countGraphemes(text.slice(cursor, span.start));
    }
    total += MASTODON_URL_WEIGHT;
    cursor = span.end;
  }

  if (cursor < text.length) {
    total += countGraphemes(text.slice(cursor));
  }

  return total;
}

export function measureSms(text: string): {
  encoding: SmsEncoding;
  used: number;
  singleLimit: number;
  perSegment: number;
  segments: number;
} {
  if (!text) {
    return {
      encoding: 'GSM-7',
      used: 0,
      singleLimit: 160,
      perSegment: 153,
      segments: 0,
    };
  }

  let isGsm7 = true;
  let gsmSeptets = 0;

  for (const ch of text) {
    if (GSM7_BASIC_CHARS.has(ch)) {
      gsmSeptets += 1;
    } else if (GSM7_EXT_CHARS.has(ch)) {
      gsmSeptets += 2;
    } else {
      isGsm7 = false;
      break;
    }
  }

  if (isGsm7) {
    const singleLimit = 160;
    const perSegment = 153;
    const segments = gsmSeptets <= singleLimit ? 1 : Math.ceil(gsmSeptets / perSegment);
    return {
      encoding: 'GSM-7',
      used: gsmSeptets,
      singleLimit,
      perSegment,
      segments,
    };
  }

  const ucs2Units = text.length;
  const singleLimit = 70;
  const perSegment = 67;
  const segments = ucs2Units <= singleLimit ? 1 : Math.ceil(ucs2Units / perSegment);
  return {
    encoding: 'UCS-2',
    used: ucs2Units,
    singleLimit,
    perSegment,
    segments,
  };
}

export function countWords(text: string): number {
  if (!text.trim()) return 0;
  const matches = text.match(WORD_PATTERN);
  return matches ? matches.length : 0;
}

export function getStatus(used: number, limit: number): PlatformStatus {
  if (used > limit) return 'over';
  if (used >= limit * 0.9) return 'near';
  return 'fit';
}

function buildPlatformResult(
  id: PlatformId,
  used: number,
  limit: number,
  extra: Partial<Omit<PlatformResult, 'id' | 'used' | 'limit' | 'remaining' | 'ratio' | 'status'>> = {},
): PlatformResult {
  const remaining = limit - used;
  const ratio = limit > 0 ? used / limit : 0;
  return {
    id,
    used,
    limit,
    remaining,
    ratio,
    status: getStatus(used, limit),
    ...extra,
  };
}

export function countForThreadPlatform(text: string, platform: ThreadPlatformId): number {
  switch (platform) {
    case 'x':
      return countXWeighted(text).weighted;
    case 'bluesky':
    case 'threads':
      return countGraphemes(text);
  }
}

export function analyzeSocialPost(text: string): AnalysisResult {
  if (text.length > MAX_TEXT_LENGTH) {
    return { ok: false, error: 'too_long' };
  }

  const graphemes = countGraphemes(text);
  const entities = extractEntities(text);
  const xCount = countXWeighted(text);
  const mastodonUsed = countMastodonWeighted(text);
  const sms = measureSms(text);
  const words = countWords(text);

  const platforms: PlatformResult[] = [
    buildPlatformResult('x', xCount.weighted, 280),
    buildPlatformResult('bluesky', graphemes, 300),
    buildPlatformResult('threads', graphemes, 500),
    buildPlatformResult('mastodon', mastodonUsed, 500),
    buildPlatformResult('linkedin', graphemes, 3000, {
      truncateAt: LINKEDIN_TRUNCATE_AT,
      truncated: graphemes > LINKEDIN_TRUNCATE_AT,
      truncateOver: Math.max(0, graphemes - LINKEDIN_TRUNCATE_AT),
    }),
    buildPlatformResult('instagram', graphemes, 2200, {
      truncateAt: INSTAGRAM_TRUNCATE_AT,
      truncated: graphemes > INSTAGRAM_TRUNCATE_AT,
      truncateOver: Math.max(0, graphemes - INSTAGRAM_TRUNCATE_AT),
      hashtagOverLimit: entities.hashtags.length > INSTAGRAM_MAX_HASHTAGS,
    }),
    buildPlatformResult('youtubeTitle', graphemes, 100),
    buildPlatformResult('youtubeDescription', graphemes, 5000),
    buildPlatformResult('sms', sms.used, sms.singleLimit, {
      smsEncoding: sms.encoding,
      smsSegments: sms.segments,
      smsPerSegment: sms.perSegment,
    }),
  ];

  const stats: PostStats = {
    words,
    rawChars: graphemes,
    graphemes,
    utf16Length: text.length,
    xWeighted: xCount.weighted,
    urlCount: entities.urls.length,
    hashtagCount: entities.hashtags.length,
    mentionCount: entities.mentions.length,
    urlCharsSavedOnX: xCount.urlCharsSaved,
    smsEncoding: sms.encoding,
    smsSegments: sms.segments,
    smsUsed: sms.used,
    smsSingleLimit: sms.singleLimit,
    smsPerSegment: sms.perSegment,
  };

  return {
    ok: true,
    stats,
    entities,
    platforms,
  };
}

function splitLongToken(token: string, maxBudget: number, platform: ThreadPlatformId): string[] {
  const graphemes = splitGraphemes(token);
  const chunks: string[] = [];
  let current = '';

  for (const g of graphemes) {
    const candidate = current + g;
    if (current.length > 0 && countForThreadPlatform(candidate, platform) > maxBudget) {
      chunks.push(current);
      current = g;
    } else {
      current = candidate;
    }
  }
  if (current) {
    chunks.push(current);
  }
  return chunks;
}

function splitIntoUnits(text: string): string[] {
  const units: string[] = [];
  const paragraphs = text.replace(/\r\n/g, '\n').split(/\n{2,}/);

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx += 1) {
    const paragraph = paragraphs[pIdx].trim();
    if (!paragraph) continue;

    const lines = paragraph.split('\n');
    for (let lIdx = 0; lIdx < lines.length; lIdx += 1) {
      const line = lines[lIdx].trim();
      if (!line) continue;

      const sentenceParts = line.split(SENTENCE_BREAK_PATTERN);
      let buffer = '';
      for (const part of sentenceParts) {
        if (!part) continue;
        buffer += part;
        if (SENTENCE_BREAK_PATTERN.test(part)) {
          units.push(buffer.trim());
          buffer = '';
        }
      }
      if (buffer.trim()) {
        units.push(buffer.trim());
      }
      if (lIdx < lines.length - 1) {
        units.push('\n');
      }
    }
    if (pIdx < paragraphs.length - 1) {
      units.push('\n\n');
    }
  }

  return units;
}

function packBodies(text: string, maxBudget: number, platform: ThreadPlatformId): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (maxBudget <= 0) return [trimmed];

  if (countForThreadPlatform(trimmed, platform) <= maxBudget) {
    return [trimmed];
  }

  const units = splitIntoUnits(trimmed);
  const chunks: string[] = [];
  let current = '';
  let pendingSep = '';

  const flushCurrent = () => {
    const clean = current.trim();
    if (clean) chunks.push(clean);
    current = '';
    pendingSep = '';
  };

  const appendPiece = (piece: string, separator: string) => {
    const next = current ? current + separator + piece : piece;
    if (countForThreadPlatform(next, platform) <= maxBudget) {
      current = next;
      pendingSep = ' ';
      return;
    }

    if (current) {
      flushCurrent();
    }

    if (countForThreadPlatform(piece, platform) <= maxBudget) {
      current = piece;
      pendingSep = ' ';
      return;
    }

    // Split oversized sentence on word boundaries.
    const words = piece.split(/\s+/).filter(Boolean);
    for (const word of words) {
      const wordCandidate = current ? current + ' ' + word : word;
      if (countForThreadPlatform(wordCandidate, platform) <= maxBudget) {
        current = wordCandidate;
        pendingSep = ' ';
        continue;
      }

      if (current) {
        flushCurrent();
      }

      if (countForThreadPlatform(word, platform) <= maxBudget) {
        current = word;
        pendingSep = ' ';
      } else {
        const subChunks = splitLongToken(word, maxBudget, platform);
        for (let i = 0; i < subChunks.length - 1; i += 1) {
          chunks.push(subChunks[i]);
        }
        current = subChunks[subChunks.length - 1] ?? '';
        pendingSep = ' ';
      }
    }
  };

  for (const unit of units) {
    if (unit === '\n' || unit === '\n\n') {
      if (current) {
        pendingSep = unit;
      }
      continue;
    }
    appendPiece(unit, pendingSep || ' ');
  }

  flushCurrent();
  return chunks;
}

export function splitIntoThread(
  text: string,
  platform: ThreadPlatformId,
  includeNumbering = true,
): ThreadResult {
  if (text.length > MAX_TEXT_LENGTH) {
    return { ok: false, error: 'too_long' };
  }

  const limit = THREAD_PLATFORM_LIMITS[platform];
  const trimmed = text.trim();

  if (!trimmed) {
    return {
      ok: true,
      platform,
      limit,
      includeNumbering,
      parts: [],
    };
  }

  // If the entire post fits in one message, never split or append 1/1.
  const singleCount = countForThreadPlatform(trimmed, platform);
  if (singleCount <= limit) {
    return {
      ok: true,
      platform,
      limit,
      includeNumbering,
      parts: [
        {
          index: 1,
          total: 1,
          text: trimmed,
          bodyText: trimmed,
          used: singleCount,
          limit,
          remaining: limit - singleCount,
          status: getStatus(singleCount, limit),
        },
      ],
    };
  }

  let bodies: string[] = [];
  if (!includeNumbering) {
    bodies = packBodies(trimmed, limit, platform);
  } else {
    // Fixed-point convergence so the reserved suffix space matches the actual N.
    let estimatedTotal = Math.max(2, Math.ceil(singleCount / (limit - 6)));
    for (let iter = 0; iter < 8; iter += 1) {
      const worstSuffix = ` ${estimatedTotal}/${estimatedTotal}`;
      const suffixWeight = countForThreadPlatform(worstSuffix, platform);
      const budget = Math.max(10, limit - suffixWeight);
      bodies = packBodies(trimmed, budget, platform);
      if (bodies.length === estimatedTotal) break;
      estimatedTotal = bodies.length;
    }
  }

  const total = bodies.length;
  const parts: ThreadPart[] = bodies.map((bodyText, idx) => {
    const index = idx + 1;
    const fullText = includeNumbering && total > 1 ? `${bodyText} ${index}/${total}` : bodyText;
    const used = countForThreadPlatform(fullText, platform);
    return {
      index,
      total,
      text: fullText,
      bodyText,
      used,
      limit,
      remaining: limit - used,
      status: getStatus(used, limit),
    };
  });

  return {
    ok: true,
    platform,
    limit,
    includeNumbering,
    parts,
  };
}

export function formatThreadAsText(parts: readonly ThreadPart[], separator = '\n\n---\n\n'): string {
  return parts.map((p) => p.text).join(separator);
}
