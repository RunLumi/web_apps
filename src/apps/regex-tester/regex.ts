export const MAX_TEXT_LENGTH = 200_000;
export const MAX_PATTERN_LENGTH = 1_000;
export const MAX_MATCHES = 500;

export const ALLOWED_FLAGS = ['g', 'i', 'm', 's', 'u'] as const;
export type RegexFlag = (typeof ALLOWED_FLAGS)[number];

export type RegexMatch = {
  index: number;
  end: number;
  match: string;
  groups: string[];
  namedGroups: Record<string, string>;
};

export type RegexRunResult = {
  matches: RegexMatch[];
  truncated: boolean;
  error: string | null;
  replaced?: string;
};

export type RegexPresetId = 'email' | 'url' | 'iso-date' | 'hex-color' | 'ipv4' | 'integer';

export type RegexPreset = {
  id: RegexPresetId;
  pattern: string;
  flags: string;
  sampleText: string;
};

export const COMMON_PRESETS: readonly RegexPreset[] = [
  {
    id: 'email',
    pattern: '([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})',
    flags: 'g',
    sampleText: 'Support: hello@runlumi.app, Admin: admin@example.org',
  },
  {
    id: 'url',
    pattern: 'https?://([\\w.-]+)(?:/[^\\s]*)?',
    flags: 'g',
    sampleText: 'Docs: https://runlumi.app/webapps/ and http://example.org/test?q=1',
  },
  {
    id: 'iso-date',
    pattern: '(\\d{4})-(\\d{2})-(\\d{2})',
    flags: 'g',
    sampleText: 'Launch: 2026-12-19, Review: 2027-01-15',
  },
  {
    id: 'hex-color',
    pattern: '#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\\b',
    flags: 'g',
    sampleText: 'Palette: #2563eb, #0f172a, and accent #f90',
  },
  {
    id: 'ipv4',
    pattern:
      '\\b(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)(?:\\.(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)){3}\\b',
    flags: 'g',
    sampleText: 'Servers: 192.168.1.1, 10.0.0.254, skip 999.0.0.1',
  },
  {
    id: 'integer',
    pattern: '(?<![\\d.])-?\\d+(?![\\d.])',
    flags: 'g',
    sampleText: 'Values: -42, 0, 1280, ignore 3.14',
  },
];

/**
 * Normalizes flag string to deduplicated allowlisted flags in canonical order.
 */
export function sanitizeFlags(flags: string): string {
  const seen = new Set<string>();
  for (const ch of flags) {
    if ((ALLOWED_FLAGS as readonly string[]).includes(ch)) {
      seen.add(ch);
    }
  }
  return ALLOWED_FLAGS.filter((flag) => seen.has(flag)).join('');
}

function toRegexMatch(matchArray: RegExpExecArray): RegexMatch {
  const groups = matchArray.slice(1).map((value) => value ?? '');
  const namedGroups: Record<string, string> = {};
  if (matchArray.groups) {
    for (const [key, value] of Object.entries(matchArray.groups)) {
      namedGroups[key] = value ?? '';
    }
  }
  return {
    index: matchArray.index,
    end: matchArray.index + matchArray[0].length,
    match: matchArray[0],
    groups,
    namedGroups,
  };
}

/**
 * Returns the index to resume from after an empty match at `index`. With the u flag it steps
 * over a whole surrogate pair, so lastIndex never lands inside an astral character. This is the
 * same AdvanceStringIndex rule that String.prototype.matchAll and replace apply.
 */
function advanceAfterEmptyMatch(text: string, index: number, unicode: boolean): number {
  if (unicode && (text.codePointAt(index) ?? 0) > 0xffff) {
    return index + 2;
  }
  return index + 1;
}

export type HighlightSegment = { text: string; marked: boolean };

function splitsSurrogatePair(text: string, index: number): boolean {
  return (text.codePointAt(index - 1) ?? 0) > 0xffff;
}

/**
 * Cuts the text into plain and marked segments for the preview. A marked segment with empty
 * text is a zero-length match. Without the u flag a match can start or end inside a surrogate
 * pair; segments are widened to whole characters so the preview never shows broken halves.
 */
export function highlightSegments(text: string, matches: RegexMatch[]): HighlightSegment[] {
  const segments: HighlightSegment[] = [];
  let cursor = 0;

  for (const { index, end } of matches) {
    const empty = end === index;
    let from = index;
    if (splitsSurrogatePair(text, from)) from += empty ? 1 : -1;
    from = Math.max(from, cursor);
    const to = empty ? from : splitsSurrogatePair(text, end) ? end + 1 : end;
    // The second half of a pair is already marked together with the first.
    if (!empty && to <= from) continue;
    if (from > cursor) segments.push({ text: text.slice(cursor, from), marked: false });
    segments.push({ text: text.slice(from, to), marked: true });
    cursor = to;
  }

  if (cursor < text.length) segments.push({ text: text.slice(cursor), marked: false });
  return segments;
}

/**
 * Compiles and executes a regular expression with length limits,
 * zero-length match loop protection, and a bounded match cap.
 */
export function runRegex(
  pattern: string,
  flags: string,
  text: string,
  replacement?: string,
): RegexRunResult {
  if (pattern.length > MAX_PATTERN_LENGTH || text.length > MAX_TEXT_LENGTH) {
    return {
      matches: [],
      truncated: false,
      error: 'limit',
    };
  }

  const cleanFlags = sanitizeFlags(flags);

  try {
    const re = new RegExp(pattern, cleanFlags);
    const matches: RegexMatch[] = [];
    let truncated = false;

    if (!cleanFlags.includes('g')) {
      const m = re.exec(text);
      if (m) {
        matches.push(toRegexMatch(m));
      }
    } else {
      let m: RegExpExecArray | null;
      const unicode = cleanFlags.includes('u');
      while ((m = re.exec(text)) !== null) {
        if (matches.length >= MAX_MATCHES) {
          truncated = true;
          break;
        }
        matches.push(toRegexMatch(m));
        if (m[0].length === 0) {
          re.lastIndex = advanceAfterEmptyMatch(text, m.index, unicode);
        }
      }
    }

    const result: RegexRunResult = {
      matches,
      truncated,
      error: null,
    };

    if (replacement !== undefined) {
      const replaceRe = new RegExp(pattern, cleanFlags);
      result.replaced = text.replace(replaceRe, replacement);
    }

    return result;
  } catch (err) {
    return {
      matches: [],
      truncated: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
